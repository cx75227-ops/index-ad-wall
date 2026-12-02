'use strict'

const crypto = require('crypto')

// 密码只从环境变量读取；未设置时使用默认值，但会在启动时提醒修改。
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-2026'
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update(ADMIN_PASSWORD).digest('hex')
const COOKIE_NAME = 'aw_session'
const MAX_AGE = 1000 * 60 * 60 * 12 // 12 小时

const failed = new Map()

function sign(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
}

function issueToken() {
  const body = JSON.stringify({ exp: Date.now() + MAX_AGE })
  return `${body}.${sign(body)}`
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return false
  const dot = token.lastIndexOf('.')
  if (dot < 0) return false
  const body = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expect = sign(body)
  if (sig.length !== expect.length) return false
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return false
  try {
    const data = JSON.parse(body)
    return Number.isFinite(data.exp) && data.exp > Date.now()
  } catch (_) {
    return false
  }
}

function parseCookies(header) {
  const out = {}
  if (!header) return out
  for (const part of String(header).split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    if (k) out[k] = decodeURIComponent(v)
  }
  return out
}

function isAuthed(req) {
  const cookies = parseCookies(req.headers.cookie)
  return verifyToken(cookies[COOKIE_NAME])
}

function cookieHeader(token) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(MAX_AGE / 1000)}`
  ]
  if (process.env.NODE_ENV === 'production') parts.push('Secure')
  return parts.join('; ')
}

function clearCookieHeader() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
}

function checkPassword(pwd) {
  const a = Buffer.from(String(pwd || ''))
  const b = Buffer.from(ADMIN_PASSWORD)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

function loginLimiter(key) {
  const now = Date.now()
  const rec = failed.get(key) || { count: 0, until: 0 }
  if (rec.until > now) return Math.ceil((rec.until - now) / 1000)
  if (rec.count >= 5) {
    rec.until = now + 1000 * 60
    rec.count = 0
    failed.set(key, rec)
    return 60
  }
  return 0
}

function markFailed(key) {
  const rec = failed.get(key) || { count: 0, until: 0 }
  rec.count += 1
  failed.set(key, rec)
}

function clearFailed(key) {
  failed.delete(key)
}

module.exports = {
  isAuthed, issueToken, cookieHeader, clearCookieHeader,
  checkPassword, loginLimiter, markFailed, clearFailed,
  isDefaultPassword: ADMIN_PASSWORD === 'change-me-2026'
}
