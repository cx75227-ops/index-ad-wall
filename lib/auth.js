'use strict'

const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

// 密码优先级：环境变量 > 本地密钥文件（不进版本库）> 默认值（仅本地开发）
function readSecretFile() {
  const file = path.join(__dirname, '..', 'data', 'admin-secret.txt')
  try {
    const value = fs.readFileSync(file, 'utf8').trim()
    return value || null
  } catch (_) {
    return null
  }
}

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readSecretFile() || 'change-me-2026'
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

function extractToken(req) {
  const header = req.headers && req.headers.authorization
  if (header && header.indexOf('Bearer ') === 0) {
    return header.slice(7).trim()
  }
  const cookies = parseCookies(req.headers.cookie)
  return cookies[COOKIE_NAME]
}

function isAuthed(req) {
  return verifyToken(extractToken(req))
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
