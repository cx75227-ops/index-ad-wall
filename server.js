'use strict'

const express = require('express')
const path = require('path')
const store = require('./lib/store')
const auth = require('./lib/auth')

const app = express()
const PORT = process.env.PORT || 3000

app.disable('x-powered-by')
app.use(express.json({ limit: '256kb' }))
app.use(express.urlencoded({ extended: false }))

function safeUrl(url) {
  try {
    const u = new URL(String(url || ''))
    return (u.protocol === 'http:' || u.protocol === 'https:') ? u.toString() : null
  } catch (_) {
    return null
  }
}

function requireAuth(req, res, next) {
  if (auth.isAuthed(req)) return next()
  return res.status(401).json({ error: '请先登录' })
}

// ---------- 公开 API ----------

app.get('/api/ads', (_req, res) => {
  res.json({ items: store.listPublic() })
})

app.post('/api/ads/:id/click', (req, res) => {
  const clicks = store.recordClick(req.params.id)
  if (clicks === null) return res.status(404).json({ error: '广告不存在' })
  res.json({ ok: true, clicks })
})

// ---------- 管理 API ----------

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown'
  const wait = auth.loginLimiter(ip)
  if (wait > 0) {
    return res.status(429).json({ error: `尝试过多，请 ${wait} 秒后再试` })
  }
  if (!auth.checkPassword(req.body && req.body.password)) {
    auth.markFailed(ip)
    return res.status(401).json({ error: '密码不对' })
  }
  auth.clearFailed(ip)
  const token = auth.issueToken()
  res.setHeader('Set-Cookie', auth.cookieHeader(token))
  // 同时把 token 返回给前端：iframe 预览里 SameSite=Lax 的 cookie 可能发不出去，
  // 前端改用 Authorization 头携带 token，保证后台在任何嵌入环境都能登录。
  res.json({ ok: true, token })
})

app.post('/api/admin/logout', (_req, res) => {
  res.setHeader('Set-Cookie', auth.clearCookieHeader())
  res.json({ ok: true })
})

app.get('/api/admin/session', (req, res) => {
  res.json({ authed: auth.isAuthed(req) })
})

app.get('/api/admin/ads', requireAuth, (_req, res) => {
  res.json({ items: store.listAll(), stats: store.stats() })
})

app.post('/api/admin/ads', requireAuth, (req, res) => {
  const b = req.body || {}
  if (!b.title || !b.url) return res.status(400).json({ error: '标题和链接不能为空' })
  if (!safeUrl(b.url)) return res.status(400).json({ error: '链接必须是 http/https 开头的合法地址' })
  const item = store.create(b)
  res.status(201).json({ item })
})

app.put('/api/admin/ads/:id', requireAuth, (req, res) => {
  const b = req.body || {}
  if (Object.prototype.hasOwnProperty.call(b, 'url') && !safeUrl(b.url)) {
    return res.status(400).json({ error: '链接必须是 http/https 开头的合法地址' })
  }
  const item = store.update(req.params.id, b)
  if (!item) return res.status(404).json({ error: '广告不存在' })
  res.json({ item })
})

app.delete('/api/admin/ads/:id', requireAuth, (req, res) => {
  const ok = store.remove(req.params.id)
  if (!ok) return res.status(404).json({ error: '广告不存在' })
  res.json({ ok: true })
})

app.get('/api/admin/stats', requireAuth, (_req, res) => {
  res.json(store.stats())
})

// 数据备份 / 恢复
app.get('/api/admin/export', requireAuth, (_req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="ads-backup.json"')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.send(JSON.stringify(store.listAll(), null, 2))
})

app.post('/api/admin/import', requireAuth, (req, res) => {
  const b = req.body || {}
  const items = Array.isArray(b.items) ? b.items : (Array.isArray(b) ? b : null)
  if (!items) return res.status(400).json({ error: '请提供广告数组' })
  for (const it of items) {
    if (!it || !it.title || !safeUrl(it.url)) {
      return res.status(400).json({ error: '存在无效条目：每条都需要 title 和合法 url' })
    }
  }
  const count = store.replaceAll(items)
  res.json({ ok: true, count })
})

// ---------- 静态文件 ----------

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }))
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'))
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`广告墙已启动：http://0.0.0.0:${PORT}`)
  if (auth.isDefaultPassword) {
    console.warn('提示：当前使用默认后台密码，正式使用前请设置环境变量 ADMIN_PASSWORD。')
  }
})
