(function () {
  'use strict'

  var loginView = document.getElementById('loginView')
  var adminView = document.getElementById('adminView')
  var listEl = document.getElementById('list')
  var statsEl = document.getElementById('stats')
  var noticeEl = document.getElementById('notice')
  var drawer = document.getElementById('drawer')
  var mask = document.getElementById('drawerMask')
  var form = document.getElementById('editForm')
  var editingId = null
  var all = []

  // token 存在 localStorage：iframe 预览里 cookie 可能被拦，头字段更稳
  var TOKEN_KEY = 'aw_admin_token'
  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || '' } catch (_) { return '' }
  }
  function setToken(t) {
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch (_) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }

  function pad(n) { return n < 10 ? '0' + n : String(n) }

  function showNotice(msg) {
    noticeEl.textContent = msg
    noticeEl.hidden = false
    setTimeout(function () { noticeEl.hidden = true }, 4000)
  }

  function api(url, opts) {
    opts = opts || {}
    opts.headers = opts.headers || {}
    var token = getToken()
    if (token) opts.headers['Authorization'] = 'Bearer ' + token
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers['Content-Type'] = 'application/json'
      opts.body = JSON.stringify(opts.body)
    }
    return fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return {} }).then(function (data) {
        if (!r.ok) throw new Error(data.error || '请求失败')
        return data
      })
    })
  }

  // ---------- 登录 ----------

  api('/api/admin/session').then(function (d) {
    if (d.authed) enterAdmin()
  }).catch(function () {})

  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault()
    var err = document.getElementById('loginErr')
    err.textContent = ''
    api('/api/admin/login', {
      method: 'POST',
      body: { password: document.getElementById('password').value }
    }).then(function (data) {
      document.getElementById('password').value = ''
      if (data && data.token) setToken(data.token)
      enterAdmin()
    }).catch(function (ex) {
      err.textContent = ex.message
    })
  })

  document.getElementById('logoutBtn').addEventListener('click', function () {
    api('/api/admin/logout', { method: 'POST' }).then(function () {
      setToken('')
      adminView.hidden = true
      loginView.hidden = false
    }).catch(function () { setToken('') })
  })

  function enterAdmin() {
    loginView.hidden = true
    adminView.hidden = false
    load()
  }

  // ---------- 列表 ----------

  function load() {
    api('/api/admin/ads').then(function (data) {
      all = data.items || []
      renderStats(data.stats)
      renderList()
    }).catch(function (ex) { showNotice(ex.message) })
  }

  function renderStats(s) {
    s = s || { total: 0, active: 0, clicks: 0 }
    statsEl.innerHTML =
      '<div class="stat"><span class="stat-label">全部条目</span><span class="stat-value">' + esc(s.total) + '</span></div>' +
      '<div class="stat"><span class="stat-label">前台上架</span><span class="stat-value">' + esc(s.active) + '</span></div>' +
      '<div class="stat"><span class="stat-label">累计点击</span><span class="stat-value">' + esc(s.clicks) + '</span></div>'
  }

  function renderList() {
    if (!all.length) {
      listEl.innerHTML = '<p style="padding:40px 0;color:var(--ink-soft);font-family:var(--serif)">还没有条目，点「新增条目」开始。</p>'
      return
    }
    listEl.innerHTML = all.map(function (it, idx) {
      var status = it.active !== false
      return '<div class="row">' +
        '<span class="row-index">' + pad(idx + 1) + '</span>' +
        '<div class="row-main">' +
          '<div class="row-title">' + esc(it.title) + '</div>' +
          '<a class="row-url" href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.url) + '</a>' +
        '</div>' +
        '<span class="row-cat">' + esc(it.category || '—') + '</span>' +
        '<span class="row-clicks">' + esc(it.clicks || 0) + ' 次</span>' +
        '<span class="row-status ' + (status ? 'on' : 'off') + '">' + (status ? '已上架' : '已下架') + '</span>' +
        '<div class="row-actions">' +
          '<button class="mini-btn" data-act="edit" data-id="' + esc(it.id) + '">编辑</button>' +
          '<button class="mini-btn" data-act="toggle" data-id="' + esc(it.id) + '">' + (status ? '下架' : '上架') + '</button>' +
          '<button class="mini-btn danger" data-act="del" data-id="' + esc(it.id) + '">删除</button>' +
        '</div>' +
      '</div>'
    }).join('')

    listEl.querySelectorAll('.mini-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id')
        var act = btn.getAttribute('data-act')
        var item = all.find(function (x) { return x.id === id })
        if (!item) return
        if (act === 'edit') return openEditor(item)
        if (act === 'toggle') {
          api('/api/admin/ads/' + encodeURIComponent(id), {
            method: 'PUT', body: { active: item.active === false }
          }).then(function () { load() }).catch(function (ex) { showNotice(ex.message) })
        }
        if (act === 'del') {
          if (!window.confirm('确定删除「' + item.title + '」？此操作不可撤销。')) return
          api('/api/admin/ads/' + encodeURIComponent(id), { method: 'DELETE' })
            .then(function () { load() }).catch(function (ex) { showNotice(ex.message) })
        }
      })
    })
  }

  // ---------- 编辑抽屉 ----------

  function openEditor(item) {
    editingId = item ? item.id : null
    document.getElementById('drawerTitle').textContent = item ? '编辑条目' : '新增条目'
    form.reset()
    if (item) {
      form.title.value = item.title || ''
      form.subtitle.value = item.subtitle || ''
      form.url.value = item.url || ''
      form.description.value = item.description || ''
      form.category.value = item.category || ''
      form.accent.value = /^#[0-9a-fA-F]{6}$/.test(item.accent) ? item.accent : '#b5442f'
      form.tags.value = (item.tags || []).join(', ')
      form.order.value = item.order || 0
      form.active.checked = item.active !== false
    } else {
      form.order.value = all.length
    }
    drawer.hidden = false
    mask.hidden = false
  }

  function closeEditor() {
    drawer.hidden = true
    mask.hidden = true
    editingId = null
  }

  document.getElementById('newBtn').addEventListener('click', function () { openEditor(null) })
  document.getElementById('closeDrawer').addEventListener('click', closeEditor)
  document.getElementById('cancelEdit').addEventListener('click', closeEditor)
  mask.addEventListener('click', closeEditor)

  form.addEventListener('submit', function (e) {
    e.preventDefault()
    var payload = {
      title: form.title.value.trim(),
      subtitle: form.subtitle.value.trim(),
      url: form.url.value.trim(),
      description: form.description.value.trim(),
      category: form.category.value.trim() || '其他',
      accent: form.accent.value,
      tags: form.tags.value.split(/[,，]/).map(function (t) { return t.trim() }).filter(Boolean),
      order: Number(form.order.value) || 0,
      active: form.active.checked
    }
    var isEdit = Boolean(editingId)
    var url = isEdit ? '/api/admin/ads/' + encodeURIComponent(editingId) : '/api/admin/ads'
    api(url, { method: isEdit ? 'PUT' : 'POST', body: payload })
      .then(function () {
        closeEditor()
        load()
        showNotice(isEdit ? '已保存修改' : '已新增条目')
      })
      .catch(function (ex) { showNotice(ex.message) })
  })

  // ---------- 备份 / 恢复 ----------

  document.getElementById('exportBtn').addEventListener('click', function () {
    window.location.href = '/api/admin/export'
  })

  document.getElementById('importFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]
    if (!file) return
    var reader = new FileReader()
    reader.onload = function () {
      var parsed
      try { parsed = JSON.parse(reader.result) } catch (_) {
        showNotice('文件不是合法 JSON')
        return
      }
      var items = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : null)
      if (!items) { showNotice('数据格式不对'); return }
      if (!window.confirm('导入会覆盖当前全部条目，确定继续？')) return
      api('/api/admin/import', { method: 'POST', body: { items: items } })
        .then(function (d) { load(); showNotice('已导入 ' + d.count + ' 条') })
        .catch(function (ex) { showNotice(ex.message) })
    }
    reader.readAsText(file)
    e.target.value = ''
  })
})()
