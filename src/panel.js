import * as I18n from './i18n.js'

var app = document.getElementById('app')
var toastEl = document.getElementById('toast')
var isOrca = typeof window !== 'undefined' && window.orca && window.orca.plugin && typeof window.orca.plugin.request === 'function'

function readOrcaLocale() {
  try {
    return window.orca && typeof window.orca.locale === 'string' ? window.orca.locale : null
  } catch (e) {
    return null
  }
}

function runtimeLocale() {
  try {
    return typeof navigator !== 'undefined' ? navigator.language : null
  } catch (e) {
    return null
  }
}

var state = {
  board: null,
  error: null,
  loading: false,
  opening: false,
  timer: null,
  languageSetting: 'auto',
  locale: I18n.resolveLocale('auto', readOrcaLocale(), runtimeLocale()),
  settingsPromise: null
}

function t(key, vars) {
  return I18n.translate(state.locale, key, vars)
}

function refreshLocale() {
  state.locale = I18n.resolveLocale(state.languageSetting, readOrcaLocale(), runtimeLocale())
  try {
    document.documentElement.lang = state.locale === 'zh' ? 'zh-CN' : 'en'
  } catch (e) {
    // 忽略
  }
}

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  })
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function fmtLocalMinute(ms) {
  var d = new Date(ms)
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
}

function localizeError(error) {
  return I18n.errorText(state.locale, error && error.code ? error.code : 'unknown')
}

async function readLanguageSetting() {
  var value
  if (isOrca && window.orca.settings) {
    try {
      value = await window.orca.settings.get('language')
    } catch (e) {
      value = undefined
    }
    if (value && typeof value === 'object' && 'language' in value) value = value.language
    if (value === undefined || value === null) {
      try {
        var all = await window.orca.settings.get()
        if (all && typeof all === 'object') value = all.language
      } catch (e) {
        // 忽略，回退 default
      }
    }
  }
  state.languageSetting = I18n.LANGUAGE_SETTINGS.indexOf(value) >= 0 ? value : 'auto'
  refreshLocale()
}

function ensureSettings() {
  if (!state.settingsPromise) state.settingsPromise = readLanguageSetting()
  return state.settingsPromise
}

var toastTimer = null
function showToast(message) {
  if (!toastEl) return
  toastEl.textContent = message
  toastEl.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(function () {
    toastEl.hidden = true
  }, 2400)
}

function langSelectHtml() {
  var options = [
    ['auto', t('lang.auto')],
    ['zh', '简体中文'],
    ['en', 'English']
  ]
  var html = options
    .map(function (opt) {
      return '<option value="' + opt[0] + '"' + (state.languageSetting === opt[0] ? ' selected' : '') + '>' + esc(opt[1]) + '</option>'
    })
    .join('')
  return (
    '<select class="lang-select" id="langSelect" aria-label="' +
    esc(t('lang.label')) +
    '" title="' +
    esc(t('lang.title')) +
    '">' +
    html +
    '</select>'
  )
}

function renderTopbar(b) {
  var modePill =
    b.mode === 'demo' ? '<span class="pill demo" title="' + esc(t('top.demoTitle')) + '">' + esc(t('top.demo')) + '</span>' : ''
  var stalePill =
    b.stale ? '<span class="pill warn" title="' + esc(t('top.staleTitle')) + '">' + esc(t('top.stale')) + '</span>' : ''
  var button =
    '<button type="button" class="refresh-btn' +
    (state.loading ? ' spinning' : '') +
    '" id="refreshBtn" aria-label="' +
    esc(t('top.refreshAria')) +
    '"' +
    (state.loading ? ' disabled' : '') +
    '><span class="refresh-icon" aria-hidden="true">↻</span><span>' +
    esc(t('top.refresh')) +
    '</span></button>'
  return (
    '<header class="topbar">' +
    '<div class="brand">' +
    '<div class="brand-mark" aria-hidden="true">' +
    esc(t('brand.mark')) +
    '</div>' +
    '<div class="brand-text"><h1>' +
    esc(t('brand.title')) +
    '</h1>' +
    '<span class="brand-meta"><span>' +
    esc(t('top.total', { n: b.totalOpen })) +
    '</span>' +
    modePill +
    stalePill +
    '</span></div></div>' +
    '<div class="top-right">' +
    '<span class="live" title="' +
    esc(t('top.liveTitle', { n: b.refreshSeconds })) +
    '"><i></i>' +
    esc(t('top.live', { n: b.refreshSeconds })) +
    '</span>' +
    '<span class="ts" title="' +
    esc(t('top.generatedAt', { time: b.generatedFull })) +
    '">' +
    esc(b.generatedLabel) +
    '</span>' +
    button +
    langSelectHtml() +
    '</div></header>'
  )
}

function renderKpis(b) {
  var html = b.kpis
    .map(function (k) {
      var cls = 'kpi ' + k.cls + (k.zero ? ' zero' : '')
      var inner =
        '<div class="kpi-head"><i class="dot ' +
        k.cls +
        '"></i><span>' +
        esc(I18n.statusTitle(state.locale, k.key)) +
        '</span></div><div class="kpi-num">' +
        k.count +
        '</div><div class="kpi-sub">' +
        esc(I18n.kpiHint(state.locale, k.key, b.counts)) +
        '</div>'
      return k.count > 0 ? '<a class="' + cls + '" href="#' + k.key + '">' + inner + '</a>' : '<div class="' + cls + '">' + inner + '</div>'
    })
    .join('')
  return '<section class="kpi-grid" aria-label="' + esc(t('kpi.aria')) + '">' + html + '</section>'
}

function renderStaleAlert(error) {
  if (!error) return ''
  var e = localizeError(error)
  var body = e.message + (e.hint ? ' · ' + e.hint : '')
  return (
    '<div class="alert bad"><i class="dot bad"></i><div class="alert-list"><b>' +
    esc(t('alert.staleTitle')) +
    '</b>' +
    (state.locale === 'zh' ? '：' : ': ') +
    esc(body) +
    '</div></div>'
  )
}

function renderAlerts(b) {
  if (!b.alerts) return ''
  var items = b.alerts.items
    .map(function (it) {
      return '<span><b>' + esc(it.title) + '</b> ' + esc(I18n.alertDetail(state.locale, it.kind, it.ageMs)) + '</span>'
    })
    .join('<span class="sep">·</span>')
  return '<div class="alert ' + b.alerts.tone + '"><i class="dot ' + b.alerts.tone + '"></i><div class="alert-list">' + items + '</div></div>'
}

function donutSvg(donut) {
  var r = 46
  var cx = 60
  var cy = 60
  var stroke = 12
  var circ = 2 * Math.PI * r
  var rings
  if (donut.total === 0) {
    rings = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="' + stroke + '"/>'
  } else {
    var nonzero = donut.groups.filter(function (g) {
      return g.count > 0
    }).length
    var gap = nonzero > 1 ? 2.6 : 0
    var offset = 0
    var parts = ['<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--surface-2)" stroke-width="' + stroke + '"/>']
    donut.groups.forEach(function (g) {
      if (g.count <= 0) return
      var seg = (g.count / donut.total) * circ
      var draw = Math.max(0.8, seg - gap)
      parts.push(
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--' + g.cls + ')" stroke-width="' + stroke +
          '" stroke-linecap="butt" stroke-dasharray="' + draw.toFixed(2) + ' ' + (circ - draw).toFixed(2) +
          '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>'
      )
      offset += seg
    })
    rings = parts.join('')
  }
  var legend = donut.groups
    .map(function (g) {
      return (
        '<div class="legend-row' + (g.zero ? ' zero' : '') + '"><span class="legend-name"><i class="dot ' + g.cls + '"></i>' +
        esc(I18n.statusTitle(state.locale, g.key)) + '</span><span class="legend-val"><b>' + g.count + '</b><small>' + g.pct + '%</small></span></div>'
      )
    })
    .join('')
  return (
    '<div class="donut-wrap"><svg class="donut-svg" viewBox="0 0 120 120" role="img" aria-label="' +
    esc(t('chart.donutAria', { total: donut.total })) +
    '">' +
    rings +
    '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" class="donut-num">' + donut.total +
    '</text><text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" class="donut-cap">' + esc(t('chart.openCaption')) + '</text></svg>' +
    '<div class="legend">' + legend + '</div></div>'
  )
}

function renderDwell(d) {
  if (!d || !d.rows || d.rows.length === 0) return '<div class="chart-empty">' + esc(t('chart.dwellEmpty')) + '</div>'
  var rows = d.rows
    .map(function (e) {
      var compact = I18n.formatCompact(state.locale, e.ageMs)
      var ageText = I18n.formatDuration(state.locale, e.ageMs)
      var aria = t('dwell.aria', { title: e.title, dur: ageText })
      var inner =
        '<span class="bar-label">' + esc(e.shortTitle) + '</span>' +
        '<span class="bar-track"><span class="bar-ref" style="left:' + d.refPct.toFixed(1) + '%"></span>' +
        '<span class="bar-fill ' + e.cls + '" style="width:' + e.pct.toFixed(1) + '%"></span></span>' +
        '<span class="bar-val">' + esc(compact.num) + esc(compact.unit) + '</span>'
      if (e.href) {
        return (
          '<button type="button" class="bar-row" data-href="' + esc(e.href) + '" title="' + esc(e.title) + '" aria-label="' + esc(aria) + '">' +
          inner +
          '</button>'
        )
      }
      return '<div class="bar-row" title="' + esc(e.title) + '" aria-label="' + esc(aria) + '">' + inner + '</div>'
    })
    .join('')
  var axis =
    '<div class="bar-axis"><span>0h</span><span>' +
    esc(t('chart.dwellRef', { h: d.refH })) +
    '</span><span>' + Math.round(d.maxH) + 'h</span></div>'
  return '<div class="dwell-chart">' + rows + axis + '</div>'
}

function renderRow(r) {
  var interactive = r.openable && r.href
  var ageText = I18n.formatDuration(state.locale, r.ageMs)
  var more = interactive ? (state.locale === 'zh' ? '，' + t('row.viewDetails') : ', ' + t('row.viewDetails')) : ''
  var aria = t('row.aria', { owner: r.owner, title: r.title, dur: ageText, more: more })
  var attrs = interactive
    ? ' data-href="' + esc(r.href) + '" tabindex="0" role="link" aria-label="' + esc(aria) + '"'
    : ' aria-label="' + esc(aria) + '"'
  var badge = r.badgeKey ? '<span class="pill ' + r.badgeTone + '">' + esc(I18n.badgeLabel(state.locale, r.badgeKey)) + '</span>' : ''
  var tick = r.thresholdPct != null ? '<span class="gauge-tick" style="left:' + r.thresholdPct.toFixed(1) + '%"></span>' : ''
  var chev = interactive
    ? '<svg class="chev" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    : ''
  var compact = I18n.formatCompact(state.locale, r.ageMs)
  var sinceTitle = t('row.since', { time: fmtLocalMinute(r.since), dur: ageText })
  return (
    '<article class="row' + (r.rowCls ? ' ' + r.rowCls : '') + '"' + attrs + '>' +
    '<div class="row-main"><div class="row-title-line"><i class="dot ' + r.gaugeCls + '"></i>' +
    '<h3 class="row-title" title="' + esc(r.title) + '">' + esc(r.title) + '</h3>' + badge + '</div>' +
    '<div class="row-meta"><span>' + esc(r.owner) + '</span><span class="sep">·</span><span class="mono">#' + r.number + '</span></div></div>' +
    '<div class="row-side" title="' + esc(sinceTitle) + '">' +
    '<div class="dwell-inline"><span class="dwell-num">' + esc(compact.num) + '</span><span class="dwell-unit">' + esc(compact.unit) + '</span></div>' +
    '<div class="gauge"><span class="gauge-fill ' + r.gaugeCls + '" style="width:' + r.gaugePct.toFixed(1) + '%"></span>' + tick + '</div>' +
    chev + '</div></article>'
  )
}

function renderGroups(b) {
  return b.groups
    .filter(function (g) {
      return g.items.length > 0
    })
    .map(function (g) {
      return (
        '<section class="group" id="' + g.key + '"><div class="group-head"><i class="dot ' + g.cls + '"></i>' +
        '<h2>' + esc(I18n.statusTitle(state.locale, g.key)) + '</h2><span class="group-count">' + g.items.length + '</span></div>' +
        '<div class="panel">' + g.items.map(renderRow).join('') + '</div></section>'
      )
    })
    .join('')
}

function footerText(b) {
  if (b.mode === 'demo') return t('footer.demo')
  return t('footer.live', { bots: I18n.botCountLabel(state.locale, b.botCount) })
}

function renderBoard(b, error) {
  var staleAlert = b.stale ? renderStaleAlert(b.error || error) : ''
  var partial =
    b.partialFailures > 0
      ? '<div class="alert warn"><i class="dot warn"></i><div class="alert-list">' + esc(t('alert.partialFailures', { n: b.partialFailures })) + '</div></div>'
      : ''
  var charts =
    '<section class="charts" aria-label="' + esc(t('chart.overviewAria')) + '">' +
    '<div class="card"><div class="card-head"><h2 class="card-title">' + esc(t('chart.status')) +
    '</h2><span class="card-note">' + esc(t('chart.statusNote', { n: b.totalOpen })) + '</span></div>' +
    donutSvg(b.donut) + '</div>' +
    '<div class="card"><div class="card-head"><h2 class="card-title">' + esc(t('chart.dwell')) +
    '</h2><span class="card-note">' + esc(t('chart.dwellNote')) + '</span></div>' +
    renderDwell(b.dwell) + '</div></section>'
  var note = I18n.trendNote(state.locale, b.trend.points.length, b.historyMinutes)
  var trendCard =
    '<section class="card card-full" aria-label="' + esc(t('chart.trend')) + '"><div class="card-head"><h2 class="card-title">' + esc(t('chart.trend')) + '</h2>' +
    '<div class="card-note"><span class="key-item"><i class="key-line"></i>' + esc(t('legend.total')) + '</span>' +
    '<span class="key-item"><i class="key-line progress"></i>' + esc(t('legend.progress')) + '</span>' +
    '<span class="key-item"><i class="key-line needs"></i>' + esc(t('legend.needs')) + '</span>' +
    (note ? '<span>· ' + esc(note) + '</span>' : '') +
    '</div></div><div class="trend-wrap" id="trendWrap"></div></section>'
  var sections = b.hasItems
    ? renderGroups(b)
    : '<div class="empty"><div class="empty-icon">✓</div><div class="empty-title">' + esc(t('empty.title')) +
      '</div><div class="empty-sub">' + esc(t('empty.sub')) + '</div></div>'
  return (
    renderTopbar(b) +
    staleAlert +
    renderKpis(b) +
    partial +
    renderAlerts(b) +
    charts +
    trendCard +
    '<main>' + sections + '</main>' +
    '<footer>' + esc(footerText(b)) + '</footer>'
  )
}

function renderFatal(error) {
  var top =
    '<header class="topbar"><div class="brand"><div class="brand-mark" aria-hidden="true">' +
    esc(t('brand.mark')) +
    '</div><div class="brand-text"><h1>' +
    esc(t('brand.title')) +
    '</h1><span class="brand-meta"><span>' +
    esc('· ' + t('top.failed')) +
    '</span></span></div></div><div class="top-right">' +
    langSelectHtml() +
    '</div></header>'
  var e = localizeError(error)
  var hint = e.hint ? '<div class="empty-hint">' + esc(e.hint) + '</div>' : ''
  var code = error && error.code && error.code !== 'action_failed' ? ' <span class="mono">(' + esc(error.code) + ')</span>' : ''
  return (
    top +
    '<div class="empty"><div class="empty-icon err">!</div><div class="empty-title">' + esc(t('fatal.title')) + '</div>' +
    '<div class="empty-sub">' + esc(e.message) + code + '</div>' + hint +
    '<button type="button" class="refresh-btn primary" id="refreshBtn"><span class="refresh-icon" aria-hidden="true">↻</span><span>' +
    esc(t('fatal.retry')) +
    '</span></button></div>' +
    '<footer>' + esc(t('fatal.demoHint')) + '</footer>'
  )
}

function smoothPath(points) {
  if (points.length === 1) return 'M ' + points[0][0].toFixed(1) + ' ' + points[0][1].toFixed(1)
  var d = ['M ' + points[0][0].toFixed(1) + ' ' + points[0][1].toFixed(1)]
  for (var i = 0; i < points.length - 1; i++) {
    var p0 = i > 0 ? points[i - 1] : points[i]
    var p1 = points[i]
    var p2 = points[i + 1]
    var p3 = i + 2 < points.length ? points[i + 2] : p2
    var cp1x = p1[0] + (p2[0] - p0[0]) / 6
    var cp1y = p1[1] + (p2[1] - p0[1]) / 6
    var cp2x = p2[0] - (p3[0] - p1[0]) / 6
    var cp2y = p2[1] - (p3[1] - p1[1]) / 6
    d.push(
      'C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' + cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1)
    )
  }
  return d.join(' ')
}

function drawTrend() {
  var wrap = document.getElementById('trendWrap')
  if (!wrap || !state.board) return
  var trend = state.board.trend
  var series = trend && Array.isArray(trend.points) ? trend.points : []
  if (series.length === 0) {
    wrap.innerHTML = '<div class="chart-empty">' + esc(t('trend.empty')) + '</div>'
    return
  }
  var w = Math.max(160, Math.round(wrap.clientWidth || 280))
  var narrow = w < 360
  var h = narrow ? 128 : 148
  var padL = narrow ? 20 : 28
  var padR = narrow ? 8 : 18
  var padT = 14
  var padB = 22
  var plotW = w - padL - padR
  var plotH = h - padT - padB
  var maxV = Math.max(2, trend.maxV || 4)
  function xy(idx, val) {
    var x = series.length === 1 ? padL + plotW / 2 : padL + (idx / (series.length - 1)) * plotW
    var y = padT + plotH - (val / maxV) * plotH
    return [x, y]
  }
  var grid = ''
  ;[0, maxV / 2, maxV].forEach(function (tick) {
    var y = padT + plotH - (tick / maxV) * plotH
    grid +=
      '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" class="grid-line"/>' +
      '<text x="' + (padL - 6) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" class="axis-txt">' + tick + '</text>'
  })
  var totalPts = series.map(function (p, i) {
    return xy(i, p.total || 0)
  })
  var needsPts = series.map(function (p, i) {
    return xy(i, p.needs_you || 0)
  })
  var progPts = series.map(function (p, i) {
    return xy(i, p.in_progress || 0)
  })
  var lines = ''
  if (series.length === 1) {
    var tx = totalPts[0][0], ty = totalPts[0][1]
    var nx = needsPts[0][0], ny = needsPts[0][1]
    var px = progPts[0][0], py = progPts[0][1]
    lines =
      '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + ty.toFixed(1) + '" class="trend-base"/>' +
      '<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="5" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>' +
      '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4" fill="var(--progress)" stroke="var(--surface)" stroke-width="2"/>' +
      '<circle cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="4" fill="var(--needs)" stroke="var(--surface)" stroke-width="2"/>'
  } else {
    var tPath = smoothPath(totalPts)
    var nPath = smoothPath(needsPts)
    var pPath = smoothPath(progPts)
    var baseY = padT + plotH
    var areaPath =
      tPath + ' L ' + totalPts[totalPts.length - 1][0].toFixed(1) + ' ' + baseY.toFixed(1) +
      ' L ' + totalPts[0][0].toFixed(1) + ' ' + baseY.toFixed(1) + ' Z'
    var last = totalPts[totalPts.length - 1]
    lines =
      '<path d="' + areaPath + '" fill="url(#trendGrad)"/>' +
      '<path d="' + tPath + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="' + pPath + '" fill="none" stroke="var(--progress)" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round" opacity=".9"/>' +
      '<path d="' + nPath + '" fill="none" stroke="var(--needs)" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="4.5" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>'
  }
  var labelIdxs =
    series.length === 1
      ? [0]
      : narrow
        ? [0, series.length - 1]
        : [0, Math.floor(series.length / 2), series.length - 1]
  var seen = {}
  var xLabels = ''
  labelIdxs.forEach(function (i) {
    if (seen[i]) return
    seen[i] = true
    var x = totalPts[i][0]
    var anchor = series.length > 1 && i === 0 ? 'start' : series.length > 1 && i === series.length - 1 ? 'end' : 'middle'
    xLabels +=
      '<text x="' + x.toFixed(1) + '" y="' + (h - 6) + '" text-anchor="' + anchor + '" class="axis-txt">' +
      esc(series[i].label || '') + '</text>'
  })
  wrap.innerHTML =
    '<svg class="trend-svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' +
    esc(t('chart.trendAria')) + '">' +
    '<defs><linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="var(--ink)" stop-opacity="0.12"/><stop offset="100%" stop-color="var(--ink)" stop-opacity="0.0"/>' +
    '</linearGradient></defs>' + grid + lines + xLabels + '</svg>'
}

function render() {
  refreshLocale()
  var y = window.scrollY
  if (!state.board) {
    app.innerHTML = state.error ? renderFatal(state.error) : '<div class="chart-empty loading">' + esc(t('loading')) + '</div>'
    window.scrollTo(0, y)
    return
  }
  app.innerHTML = renderBoard(state.board, state.error)
  drawTrend()
  window.scrollTo(0, y)
}

function schedule() {
  clearTimeout(state.timer)
  var sec = state.board && state.board.refreshSeconds ? state.board.refreshSeconds : 60
  state.timer = setTimeout(function () {
    load(false)
  }, Math.max(15, sec) * 1000)
}

async function load(force) {
  if (!isOrca) {
    state.error = { code: 'not_in_orca' }
    render()
    return
  }
  if (state.loading) return
  state.loading = true
  render()
  try {
    await ensureSettings()
    render()
    var res = await window.orca.plugin.request('board.load', { force: force === true })
    if (res && res.ok === true && res.board) {
      state.board = res.board
      state.error = null
    } else {
      state.error = (res && res.error) || { code: 'unknown' }
    }
  } catch (e) {
    state.error = { code: (e && e.code) || 'action_failed' }
  }
  state.loading = false
  render()
  schedule()
}

async function setLanguage(value) {
  if (I18n.LANGUAGE_SETTINGS.indexOf(value) < 0) return
  var prev = state.languageSetting
  if (value === prev) return
  state.languageSetting = value
  refreshLocale()
  render()
  try {
    await window.orca.settings.set('language', value)
  } catch (e) {
    state.languageSetting = prev
    refreshLocale()
    render()
    showToast(t('toast.langSaveFailed'))
    return
  }
  var select = document.getElementById('langSelect')
  if (select) select.focus()
}

async function openItem(href) {
  if (!href || state.opening) return
  if (!isOrca) {
    showToast(t('toast.inOrca'))
    return
  }
  state.opening = true
  try {
    var res = await window.orca.plugin.request('board.open', { href: href })
    if (res && res.opened === false) {
      showToast(res.reason === 'demo' ? t('toast.demo') : t('toast.openFailed'))
    }
  } catch (e) {
    showToast(e && e.code === 'invalid_params' ? t('toast.openInvalid') : t('toast.openFailed'))
  } finally {
    state.opening = false
  }
}

app.addEventListener('click', function (ev) {
  var target = ev.target
  if (!(target instanceof Element)) return
  var refresh = target.closest('#refreshBtn')
  if (refresh) {
    ev.preventDefault()
    load(true)
    return
  }
  var link = target.closest('[data-href]')
  if (link) {
    ev.preventDefault()
    openItem(link.getAttribute('data-href'))
  }
})

app.addEventListener('change', function (ev) {
  var target = ev.target
  if (target && target.id === 'langSelect') {
    setLanguage(target.value)
  }
})

app.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' && ev.key !== ' ') return
  var target = ev.target
  if (!(target instanceof Element)) return
  if (target.classList.contains('row') && target.hasAttribute('data-href')) {
    ev.preventDefault()
    openItem(target.getAttribute('data-href'))
  }
})

var resizeTimer = null
window.addEventListener('resize', function () {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(drawTrend, 120)
})

refreshLocale()
if (!isOrca) {
  state.error = { code: 'not_in_orca' }
  render()
} else {
  if (window.orca.settings && typeof window.orca.settings.onDidChange === 'function') {
    window.orca.settings.onDidChange(function (change) {
      if (change && change.key && change.key !== 'language') return
      readLanguageSetting().then(function () {
        state.settingsPromise = Promise.resolve()
        render()
      })
    })
  }
  load(false)
}
