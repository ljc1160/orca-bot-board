(function () {
  'use strict'

  var app = document.getElementById('app')
  var toastEl = document.getElementById('toast')
  var isOrca = typeof window !== 'undefined' && window.orca && window.orca.plugin && typeof window.orca.plugin.request === 'function'

  var state = {
    board: null,
    error: null,
    loading: false,
    opening: false,
    timer: null
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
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

  function renderTopbar(b) {
    var modePill =
      b.mode === 'demo'
        ? '<span class="pill demo" title="在插件设置中关闭「演示数据」后读取本机 Bot Items">演示数据</span>'
        : ''
    var stalePill = b.stale ? '<span class="pill warn" title="当前显示上次成功读取的数据">上次数据</span>' : ''
    var button =
      '<button type="button" class="refresh-btn' +
      (state.loading ? ' spinning' : '') +
      '" id="refreshBtn" aria-label="立即刷新"' +
      (state.loading ? ' disabled' : '') +
      '><span class="refresh-icon" aria-hidden="true">↻</span><span>刷新</span></button>'
    return (
      '<header class="topbar">' +
      '<div class="brand">' +
      '<div class="brand-mark" aria-hidden="true">看</div>' +
      '<div class="brand-text"><h1>工作台看板</h1>' +
      '<span class="brand-meta"><span>· ' +
      b.totalOpen +
      ' 项开放</span>' +
      modePill +
      stalePill +
      '</span></div></div>' +
      '<div class="top-right">' +
      '<span class="live" title="面板打开时每 ' +
      b.refreshSeconds +
      ' 秒自动刷新"><i></i>每 ' +
      b.refreshSeconds +
      ' 秒刷新</span>' +
      '<span class="ts" title="生成于 ' +
      esc(b.generatedFull) +
      '">' +
      esc(b.generatedLabel) +
      '</span>' +
      button +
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
          esc(k.title) +
          '</span></div><div class="kpi-num">' +
          k.count +
          '</div><div class="kpi-sub">' +
          esc(k.hint) +
          '</div>'
        return k.count > 0
          ? '<a class="' + cls + '" href="#' + k.key + '">' + inner + '</a>'
          : '<div class="' + cls + '">' + inner + '</div>'
      })
      .join('')
    return '<section class="kpi-grid" aria-label="状态总览">' + html + '</section>'
  }

  function renderStaleAlert(error) {
    if (!error) return ''
    return (
      '<div class="alert bad"><i class="dot bad"></i><div class="alert-list"><b>实时读取失败，显示上次数据</b>：' +
      esc(error.message || '未知错误') +
      (error.hint ? ' · ' + esc(error.hint) : '') +
      '</div></div>'
    )
  }

  function renderAlerts(b) {
    if (!b.alerts) return ''
    var items = b.alerts.items
      .map(function (it) {
        return '<span><b>' + esc(it.title) + '</b> ' + esc(it.detail) + '</span>'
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
          esc(g.title) + '</span><span class="legend-val"><b>' + g.count + '</b><small>' + g.pct + '%</small></span></div>'
        )
      })
      .join('')
    return (
      '<div class="donut-wrap"><svg class="donut-svg" viewBox="0 0 120 120" role="img" aria-label="状态分布，共 ' + donut.total + ' 项开放">' +
      rings +
      '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" class="donut-num">' + donut.total +
      '</text><text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" class="donut-cap">开放</text></svg>' +
      '<div class="legend">' + legend + '</div></div>'
    )
  }

  function renderDwell(d) {
    if (!d || !d.rows || d.rows.length === 0) return '<div class="chart-empty">暂无开放任务</div>'
    var rows = d.rows
      .map(function (e) {
        var inner =
          '<span class="bar-label">' + esc(e.shortTitle) + '</span>' +
          '<span class="bar-track"><span class="bar-ref" style="left:' + d.refPct.toFixed(1) + '%"></span>' +
          '<span class="bar-fill ' + e.cls + '" style="width:' + e.pct.toFixed(1) + '%"></span></span>' +
          '<span class="bar-val">' + esc(e.ageNum) + esc(e.ageUnit) + '</span>'
        if (e.href) {
          return '<button type="button" class="bar-row" data-href="' + esc(e.href) + '" title="' + esc(e.title) + '">' + inner + '</button>'
        }
        return '<div class="bar-row" title="' + esc(e.title) + '">' + inner + '</div>'
      })
      .join('')
    var axis = '<div class="bar-axis"><span>0h</span><span>' + d.refH + 'h 参考线</span><span>' + Math.round(d.maxH) + 'h</span></div>'
    return '<div class="dwell-chart">' + rows + axis + '</div>'
  }

  function renderRow(r) {
    var interactive = r.openable && r.href
    var attrs = interactive
      ? ' data-href="' + esc(r.href) + '" tabindex="0" role="link" aria-label="' + esc(r.aria) + '"'
      : ' aria-label="' + esc(r.aria) + '"'
    var badge = r.badgeText ? '<span class="pill ' + r.badgeTone + '">' + esc(r.badgeText) + '</span>' : ''
    var tick = r.thresholdPct != null ? '<span class="gauge-tick" style="left:' + r.thresholdPct.toFixed(1) + '%"></span>' : ''
    var chev = interactive
      ? '<svg class="chev" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : ''
    return (
      '<article class="row' + (r.rowCls ? ' ' + r.rowCls : '') + '"' + attrs + '>' +
      '<div class="row-main"><div class="row-title-line"><i class="dot ' + r.gaugeCls + '"></i>' +
      '<h3 class="row-title" title="' + esc(r.title) + '">' + esc(r.title) + '</h3>' + badge + '</div>' +
      '<div class="row-meta"><span>' + esc(r.owner) + '</span><span class="sep">·</span><span class="mono">#' + r.number + '</span></div></div>' +
      '<div class="row-side" title="' + esc(r.sinceTitle) + '">' +
      '<div class="dwell-inline"><span class="dwell-num">' + esc(r.ageNum) + '</span><span class="dwell-unit">' + esc(r.ageUnit) + '</span></div>' +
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
          '<h2>' + esc(g.title) + '</h2><span class="group-count">' + g.items.length + '</span></div>' +
          '<div class="panel">' + g.items.map(renderRow).join('') + '</div></section>'
        )
      })
      .join('')
  }

  function footerText(b) {
    var parts = ['只读看板', b.sourceLabel + (b.mode === 'live' && b.botCount ? ' · ' + b.botCount + ' 个 Bot' : '')]
    parts.push(b.mode === 'demo' ? '演示数据不可跳转' : '点击任务在 Orca 中打开详情')
    return parts.join(' · ')
  }

  function renderBoard(b, error) {
    var staleAlert = b.stale ? renderStaleAlert(b.error || error) : ''
    var partial =
      b.partialFailures > 0
        ? '<div class="alert warn"><i class="dot warn"></i><div class="alert-list">部分 Bot 读取失败（' + b.partialFailures + ' 个），其余数据已正常显示</div></div>'
        : ''
    var charts =
      '<section class="charts" aria-label="可视化概览">' +
      '<div class="card"><div class="card-head"><h2 class="card-title">状态分布</h2><span class="card-note">' + b.totalOpen + ' 项</span></div>' +
      donutSvg(b.donut) + '</div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title">滞留时长排行</h2><span class="card-note">按当前停留降序</span></div>' +
      renderDwell(b.dwell) + '</div></section>'
    var trendCard =
      '<section class="card card-full" aria-label="开放任务趋势"><div class="card-head"><h2 class="card-title">开放趋势</h2>' +
      '<div class="card-note"><span class="key-item"><i class="key-line"></i>总开放</span>' +
      '<span class="key-item"><i class="key-line progress"></i>进行中</span>' +
      '<span class="key-item"><i class="key-line needs"></i>待你确认</span>' +
      (b.trend.note ? '<span>· ' + esc(b.trend.note) + '</span>' : '') +
      '</div></div><div class="trend-wrap" id="trendWrap"></div></section>'
    var sections = b.hasItems
      ? renderGroups(b)
      : '<div class="empty"><div class="empty-icon">✓</div><div class="empty-title">当前没有开放任务</div><div class="empty-sub">所有 Bot 的工作都已收尾</div></div>'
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
      '<header class="topbar"><div class="brand"><div class="brand-mark" aria-hidden="true">看</div>' +
      '<div class="brand-text"><h1>工作台看板</h1><span class="brand-meta"><span>· 读取失败</span></span></div></div></header>'
    var hint = error.hint ? '<div class="empty-hint">' + esc(error.hint) + '</div>' : ''
    var code = error.code && error.code !== 'action_failed' ? ' <span class="mono">(' + esc(error.code) + ')</span>' : ''
    return (
      top +
      '<div class="empty"><div class="empty-icon err">!</div><div class="empty-title">无法读取 Bot Items</div>' +
      '<div class="empty-sub">' + esc(error.message || '未知错误') + code + '</div>' + hint +
      '<button type="button" class="refresh-btn primary" id="refreshBtn"><span class="refresh-icon" aria-hidden="true">↻</span><span>重试</span></button></div>' +
      '<footer>可在插件设置中开启「演示数据」预览界面</footer>'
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
      wrap.innerHTML = '<div class="chart-empty">暂无趋势数据</div>'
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
      '<svg class="trend-svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="开放任务趋势曲线">' +
      '<defs><linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--ink)" stop-opacity="0.12"/><stop offset="100%" stop-color="var(--ink)" stop-opacity="0.0"/>' +
      '</linearGradient></defs>' + grid + lines + xLabels + '</svg>'
  }

  function render() {
    var y = window.scrollY
    if (!state.board) {
      app.innerHTML = state.error ? renderFatal(state.error) : '<div class="chart-empty loading">加载看板数据…</div>'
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
      state.error = { code: 'unavailable', message: '此面板需要在 Orca 中打开。' }
      render()
      return
    }
    if (state.loading) return
    state.loading = true
    render()
    try {
      var res = await window.orca.plugin.request('board.load', { force: force === true })
      if (res && res.ok === true && res.board) {
        state.board = res.board
        state.error = null
      } else {
        state.error = (res && res.error) || { code: 'action_failed', message: '未知错误' }
      }
    } catch (e) {
      state.error = { code: (e && e.code) || 'action_failed', message: (e && e.message) || String(e) }
    }
    state.loading = false
    render()
    schedule()
  }

  async function openItem(href) {
    if (!href || state.opening) return
    if (!isOrca) {
      showToast('此面板需要在 Orca 中打开')
      return
    }
    state.opening = true
    try {
      var res = await window.orca.plugin.request('board.open', { href: href })
      if (res && res.opened === false) {
        showToast(res.reason === 'demo' ? '演示数据不可跳转' : '无法打开该任务')
      }
    } catch (e) {
      showToast((e && e.message) || '无法打开该任务')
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

  if (!isOrca) {
    state.error = { code: 'unavailable', message: '此面板需要在 Orca 中打开。' }
    render()
  } else {
    load(false)
  }
})()
