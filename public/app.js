(function () {
  'use strict'

  var cardsEl = document.getElementById('cards')
  var filtersEl = document.getElementById('filters')
  var emptyEl = document.getElementById('empty')
  var countEl = document.getElementById('siteCount')
  var items = []
  var current = '全部'

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }

  function pad(n) { return n < 10 ? '0' + n : String(n) }

  function renderFilters() {
    var cats = ['全部']
    items.forEach(function (it) {
      if (cats.indexOf(it.category) < 0) cats.push(it.category)
    })
    filtersEl.innerHTML = cats.map(function (cat) {
      var n = cat === '全部' ? items.length : items.filter(function (i) { return i.category === cat }).length
      var cls = 'filter-btn' + (cat === current ? ' active' : '')
      return '<button class="' + cls + '" data-cat="' + esc(cat) + '">' +
        esc(cat) + '<span class="n">' + pad(n) + '</span></button>'
    }).join('')

    filtersEl.querySelectorAll('.filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        current = btn.getAttribute('data-cat')
        renderFilters()
        renderCards()
      })
    })
  }

  function renderCards() {
    var shown = current === '全部' ? items : items.filter(function (i) { return i.category === current })
    emptyEl.hidden = shown.length !== 0

    cardsEl.innerHTML = shown.map(function (it, idx) {
      var tags = (it.tags || []).map(function (t) {
        return '<span class="tag">' + esc(t) + '</span>'
      }).join('')

      return '<a class="card" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" ' +
        'data-id="' + esc(it.id) + '" style="--card-accent:' + esc(it.accent) + '">' +
        '<div class="card-index">No. ' + pad(idx + 1) + ' / ' + pad(shown.length) + '</div>' +
        '<div class="card-cat">' + esc(it.category) + '</div>' +
        '<h2 class="card-title">' + esc(it.title) + '</h2>' +
        '<p class="card-sub">' + esc(it.subtitle) + '</p>' +
        '<p class="card-desc">' + esc(it.description) + '</p>' +
        '<div class="card-foot">' +
        '<div class="card-tags">' + tags + '</div>' +
        '<span class="card-arrow">↗</span>' +
        '</div>' +
        '</a>'
    }).join('')

    cardsEl.querySelectorAll('.card').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-id')
        fetch('/api/ads/' + encodeURIComponent(id) + '/click', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }).catch(function () {})
      })
    })
  }

  function load() {
    fetch('/api/ads')
      .then(function (r) { return r.json() })
      .then(function (data) {
        items = Array.isArray(data.items) ? data.items : []
        countEl.textContent = String(items.length)
        renderFilters()
        renderCards()
      })
      .catch(function () {
        emptyEl.hidden = false
        emptyEl.textContent = '加载失败，刷新一下试试。'
      })
  }

  load()
})()
