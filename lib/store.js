'use strict'

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const DATA_DIR = path.join(__dirname, '..', 'data')
const DATA_FILE = path.join(DATA_DIR, 'ads.json')

const SEED = [
  {
    id: 'seed-1',
    title: '少数派',
    subtitle: '高效工作，品质生活',
    description: '写给镜子里的自己看。每天更新的数字生活指南，工具、技巧与深度长文。',
    url: 'https://sspai.com',
    category: '阅读',
    tags: ['效率', '工具'],
    accent: '#c8553d',
    clicks: 0,
    active: true,
    createdAt: '2026-01-12T09:00:00.000Z'
  },
  {
    id: 'seed-2',
    title: 'V2EX',
    subtitle: '创意工作者社区',
    description: '一个关于分享和探索的地方。问问题、聊产品、找工作，氛围不错。',
    url: 'https://v2ex.com',
    category: '社区',
    tags: ['技术', '讨论'],
    accent: '#2f6f6b',
    clicks: 0,
    active: true,
    createdAt: '2026-01-14T11:20:00.000Z'
  },
  {
    id: 'seed-3',
    title: '在线工具箱',
    subtitle: '把麻烦的事交给它',
    description: '格式转换、图片压缩、JSON 美化——那些偶尔要用又懒得装软件的小工具。',
    url: 'https://tool.lu',
    category: '工具',
    tags: ['实用', '免安装'],
    accent: '#b0842e',
    clicks: 0,
    active: true,
    createdAt: '2026-01-18T15:40:00.000Z'
  },
  {
    id: 'seed-4',
    title: 'Are.na',
    subtitle: '给灵感一个落脚处',
    description: '不是社交网络，更像一块可以慢慢拼贴的软木板。适合收集视觉与想法。',
    url: 'https://www.are.na',
    category: '灵感',
    tags: ['收藏', '设计'],
    accent: '#4a4e8f',
    clicks: 0,
    active: true,
    createdAt: '2026-01-22T08:10:00.000Z'
  },
  {
    id: 'seed-5',
    title: 'MDN Web Docs',
    subtitle: '写网页的人绕不开它',
    description: '文档、示例和参考，前端开发最靠谱的案头书。查 API 的第一站。',
    url: 'https://developer.mozilla.org/zh-CN/',
    category: '开发',
    tags: ['文档', '免费'],
    accent: '#3a5a8c',
    clicks: 0,
    active: true,
    createdAt: '2026-01-25T13:05:00.000Z'
  },
  {
    id: 'seed-6',
    title: 'Unsplash',
    subtitle: '免费的高质量照片',
    description: '找配图的时候来这里翻一翻，授权简单，质量稳定，不用署名也能用。',
    url: 'https://unsplash.com',
    category: '素材',
    tags: ['图片', '免费'],
    accent: '#6b6b6b',
    clicks: 0,
    active: true,
    createdAt: '2026-02-01T10:30:00.000Z'
  }
]

function ensureFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED, null, 2), 'utf8')
  }
}

function readAll() {
  ensureFile()
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8')
    const data = JSON.parse(raw)
    return Array.isArray(data) ? data : []
  } catch (err) {
    // 文件损坏时不静默清空：保留一份带时间戳的备份再重建
    const bak = `${DATA_FILE}.broken-${Date.now()}`
    try { fs.copyFileSync(DATA_FILE, bak) } catch (_) {}
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED, null, 2), 'utf8')
    return SEED.slice()
  }
}

function writeAll(items) {
  ensureFile()
  const tmp = `${DATA_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8')
  fs.renameSync(tmp, DATA_FILE)
}

function newId() {
  return crypto.randomBytes(8).toString('hex')
}

function listPublic() {
  return readAll()
    .filter(a => a.active !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map(a => ({
      id: a.id,
      title: a.title,
      subtitle: a.subtitle || '',
      description: a.description || '',
      url: a.url,
      category: a.category || '其他',
      tags: Array.isArray(a.tags) ? a.tags : [],
      accent: a.accent || '#c8553d',
      clicks: a.clicks || 0
    }))
}

function listAll() {
  return readAll().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

function getById(id) {
  return readAll().find(a => a.id === id) || null
}

function create(input) {
  const items = readAll()
  const item = {
    id: newId(),
    title: String(input.title || '').trim(),
    subtitle: String(input.subtitle || '').trim(),
    description: String(input.description || '').trim(),
    url: String(input.url || '').trim(),
    category: String(input.category || '其他').trim(),
    tags: Array.isArray(input.tags) ? input.tags.map(t => String(t).trim()).filter(Boolean) : [],
    accent: /^#[0-9a-fA-F]{6}$/.test(input.accent || '') ? input.accent : '#c8553d',
    clicks: 0,
    active: input.active !== false,
    order: Number.isFinite(Number(input.order)) ? Number(input.order) : items.length,
    createdAt: new Date().toISOString()
  }
  items.push(item)
  writeAll(items)
  return item
}

function update(id, input) {
  const items = readAll()
  const idx = items.findIndex(a => a.id === id)
  if (idx < 0) return null
  const cur = items[idx]
  const patch = {}
  const fields = ['title', 'subtitle', 'description', 'url', 'category', 'accent']
  for (const f of fields) {
    if (Object.prototype.hasOwnProperty.call(input, f)) patch[f] = String(input[f]).trim()
  }
  if (Object.prototype.hasOwnProperty.call(input, 'tags')) {
    patch.tags = Array.isArray(input.tags) ? input.tags.map(t => String(t).trim()).filter(Boolean) : []
  }
  if (Object.prototype.hasOwnProperty.call(input, 'active')) patch.active = Boolean(input.active)
  if (Object.prototype.hasOwnProperty.call(input, 'order')) patch.order = Number(input.order) || 0
  if (Object.prototype.hasOwnProperty.call(input, 'clicks')) patch.clicks = Math.max(0, Number(input.clicks) || 0)
  if (patch.accent && !/^#[0-9a-fA-F]{6}$/.test(patch.accent)) patch.accent = cur.accent
  items[idx] = { ...cur, ...patch }
  writeAll(items)
  return items[idx]
}

function remove(id) {
  const items = readAll()
  const next = items.filter(a => a.id !== id)
  if (next.length === items.length) return false
  writeAll(next)
  return true
}

function recordClick(id) {
  const items = readAll()
  const item = items.find(a => a.id === id)
  if (!item) return null
  item.clicks = (item.clicks || 0) + 1
  writeAll(items)
  return item.clicks
}

function stats() {
  const items = readAll()
  return {
    total: items.length,
    active: items.filter(a => a.active !== false).length,
    clicks: items.reduce((sum, a) => sum + (a.clicks || 0), 0),
    top: items.slice().sort((a, b) => (b.clicks || 0) - (a.clicks || 0)).slice(0, 5).map(a => ({
      id: a.id, title: a.title, clicks: a.clicks || 0
    }))
  }
}

function replaceAll(items) {
  if (!Array.isArray(items)) throw new Error('数据格式应为数组')
  writeAll(items)
  return items.length
}

module.exports = {
  listPublic, listAll, getById, create, update, remove, recordClick, stats, replaceAll
}
