// @section 23-minimap
// @needs 
    const MINIMAP_FONT = "'Cascadia Code', Consolas, 'Microsoft YaHei', monospace"

    let currentTheme = 'dark'

    // The minimap viewport box is painted on canvas, which cannot resolve var(),
    // so its two colours are read back from the very tokens the minimap strip
    // and the scrollbar thumb use, and cached per theme. One source, three
    // consumers: the box and the thumb can never drift apart again.
    let railInkCache = { key: '', fill: '', edge: '' }
    function railInk(dark) {
      const key = dark ? 'dark' : 'light'
      if (railInkCache.key === key) return railInkCache
      let fill = dark ? 'rgba(226,230,236,0.10)' : 'rgba(60,66,78,0.09)'
      let edge = dark ? 'rgba(226,230,236,0.22)' : 'rgba(60,66,78,0.22)'
      try {
        const root = document.querySelector('.dide-root')
        const styles = root ? window.getComputedStyle(root) : null
        const readFill = styles ? styles.getPropertyValue('--dide-rail-fill').trim() : ''
        const readEdge = styles ? styles.getPropertyValue('--dide-rail-edge').trim() : ''
        if (readFill) fill = readFill
        if (readEdge) edge = readEdge
      } catch {
        /* the literals above are the same values the stylesheet ships */
      }
      railInkCache = { key, fill, edge }
      return railInkCache
    }

    // Rows that can actually land inside the canvas box. Anything below the strip's
    // height is clipped, so re-typesetting it on every rebuild is pure waste; the
    // longest-line metric still scans the full 8000-line window so the horizontal
    // scale does not change.
    function minimapPaintRows(allLength, height, rowHeight) {
      return Math.min(allLength, 8000, Math.max(0, Math.ceil(height / rowHeight)))
    }

    // Hoisted: miniInk runs once per painted row on every minimap rebuild, so it
    // should not allocate a fresh RegExp object for each line.
    const MINIMAP_KEYWORD_RE = /^(import|from|def|class|function|const|let|var|if|else|for|while|return|export|async|await|try|catch|with|print)\b/
    const MINIMAP_NUMBER_RE = /^[\d.,+-]+$/

    // Dominant colour of a line for the minimap; cheap on purpose.
    function miniInk(line, dark) {
      const trimmed = line.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('--') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
        return dark ? 'rgba(106,153,85,0.9)' : 'rgba(0,128,0,0.85)'
      }
      if (trimmed.startsWith('"') || trimmed.startsWith("'") || trimmed.startsWith('`')) {
        return dark ? 'rgba(206,145,120,0.9)' : 'rgba(163,21,21,0.85)'
      }
      if (MINIMAP_KEYWORD_RE.test(trimmed)) {
        return dark ? 'rgba(197,134,192,0.9)' : 'rgba(175,0,219,0.85)'
      }
      if (MINIMAP_NUMBER_RE.test(trimmed.slice(0, 12))) {
        return dark ? 'rgba(181,206,168,0.85)' : 'rgba(9,134,88,0.85)'
      }
      return dark ? 'rgba(196,204,216,0.75)' : 'rgba(96,104,118,0.7)'
    }

    function readTheme() {
      try {
        const bg = window.getComputedStyle(document.body).backgroundColor || ''
        const parsed = /rgba?\(([^)]+)\)/.exec(bg)
        const parts = parsed ? parsed[1].split(',').map((item) => parseFloat(item)) : []
        if (parts.length < 3) return 'dark'
        const lum = (0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]) / 255
        return lum > 0.55 ? 'light' : 'dark'
      } catch {
        return 'dark'
      }
    }

    // Computed-style probe: proves whether the editor layer rules are really live
    // in the renderer instead of guessing from a screenshot.
    function probeHeader() {
      try {
        const button = document.querySelector('.dide-toggle')
        if (!button) {
          report('header-probe', 'no-button')
          return
        }
        const box = button.parentElement
        const chain = []
        let node = box
        for (let depth = 0; depth < 3 && node; depth += 1) {
          const style = window.getComputedStyle(node)
          chain.push({
            d: depth,
            cls: String(node.className).slice(0, 44),
            ox: style.overflowX,
            sw: node.scrollWidth,
            cw: node.clientWidth,
            bg: style.backgroundImage.slice(0, 48),
            sh: style.boxShadow.slice(0, 48),
            mask: String(style.maskImage || style.webkitMaskImage || '').slice(0, 32),
          })
          node = node.parentElement
        }
        const siblings = Array.from(box ? box.children : []).map((child) => {
          const style = window.getComputedStyle(child)
          const rect = child.getBoundingClientRect()
          return {
            cls: String(child.className).slice(0, 34),
            w: Math.round(rect.width),
            x: Math.round(rect.left),
            bg: style.backgroundImage.slice(0, 40),
            sh: style.boxShadow.slice(0, 40),
            bf: style.backdropFilter || style.webkitBackdropFilter || '',
          }
        })
        const rect = button.getBoundingClientRect()
        const offsets = [[8, -4], [24, -2], [44, 2], [10, 12], [30, 8], [-14, -2]]
        const points = offsets.map((pair) => {
          const x = Math.round(rect.right + pair[0])
          const y = Math.round(rect.top + pair[1])
          const hit = document.elementFromPoint(x, y)
          if (!hit) return { x: x, y: y, hit: 'none' }
          const style = window.getComputedStyle(hit)
          return {
            x: x,
            y: y,
            tag: hit.tagName.toLowerCase(),
            cls: String(hit.className).slice(0, 40),
            bgc: style.backgroundColor,
            bgi: style.backgroundImage.slice(0, 40),
            sh: style.boxShadow.slice(0, 40),
            op: style.opacity,
          }
        })
        report('header-probe', JSON.stringify({ chain: chain, siblings: siblings, points: points }))
      } catch (error) {
        report('header-probe-failed', String(error && error.message ? error.message : error))
      }
    }

    function probeStyles() {
      const info = {}
      for (const selector of ['.dide-edit-wrap', '.dide-code', '.dide-hl', '.dide-textarea']) {
        const node = document.querySelector(selector)
        if (!node) {
          info[selector] = 'absent'
          continue
        }
        const cs = window.getComputedStyle(node)
        const box = node.getBoundingClientRect()
        info[selector] = [
          node.tagName.toLowerCase(),
          cs.display,
          cs.position,
          Math.round(box.width) + 'x' + Math.round(box.height),
          cs.fontSize,
          cs.webkitTextFillColor || cs.color,
        ].join('|')
      }
      let rules = 0
      let hit = 0
      for (const sheet of Array.from(document.styleSheets || [])) {
        try {
          const list = Array.from(sheet.cssRules || [])
          rules += list.length
          for (const rule of list) {
            if (rule.selectorText && rule.selectorText.indexOf('.dide-code') >= 0) hit += 1
          }
        } catch {
          /* cross-origin sheet */
        }
      }
      report('probe', JSON.stringify({ theme: readTheme(), rules: rules, dideCodeRules: hit, info: info }))
    }

    function rectOf(selector) {
      const node = document.querySelector(selector)
      if (!node) return null
      const box = node.getBoundingClientRect()
      return [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)]
    }

    // Numbers instead of a screenshot: the panes, the relocated conversation and
    // the highlight overlay are measured and posted to the host log.
    // Walks the moved transcript and reports every element that could own the
    // scroll position, so streaming-scroll bugs are diagnosed from numbers.
    function scrollerChain() {
      const chain = []
      const host = document.querySelector('[data-dsh-ide-moved="content"]')
      if (host) {
        const inner = Array.from(host.querySelectorAll('*')).slice(0, 160)
        for (const kid of inner) {
          const cs = window.getComputedStyle(kid)
          if (kid.scrollHeight > kid.clientHeight + 1 || cs.overflowY !== 'visible' || kid.getAttribute('data-conversation-scroll') !== null) {
            const cls = String(kid.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.')
            chain.push(
              kid.tagName.toLowerCase() + (cls ? '.' + cls : '') +
              (kid.getAttribute('data-conversation-scroll') !== null ? '[scroll]' : '') +
              ' c' + Math.round(kid.clientHeight) + '/s' + Math.round(kid.scrollHeight) +
              ' ov' + cs.overflowY,
            )
          }
          if (chain.length >= 8) break
        }
      }
      let node = document.querySelector('[data-dsh-ide-moved="content"]')
      const pick = (el) => {
        const cs = window.getComputedStyle(el)
        const cls = String(el.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.')
        return (
          el.tagName.toLowerCase() + (cls ? '.' + cls : '') +
          ' c' + Math.round(el.clientHeight) + '/s' + Math.round(el.scrollHeight) +
          ' top' + Math.round(el.scrollTop) +
          ' ov' + cs.overflowY + ' pb' + cs.paddingBottom + ' pos' + cs.position
        )
      }
      for (let depth = 0; node && depth < 4; depth += 1) {
        chain.push(pick(node))
        const child = Array.from(node.children || []).find((kid) => {
          const cs = window.getComputedStyle(kid)
          return kid.clientHeight > 0 && (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || kid.getAttribute('data-conversation-scroll') !== null)
        })
        node = child || null
      }
      return chain
    }

    function boxOf(selector) {
      const el = document.querySelector(selector)
      if (!el) return null
      const box = el.getBoundingClientRect()
      const cs = window.getComputedStyle(el)
      return [
        Math.round(box.x),
        Math.round(box.y),
        Math.round(box.width),
        Math.round(box.height),
        cs.display + '/' + cs.flexWrap,
      ].join(',')
    }

    function measureLayout() {
      const out = {
        win: [window.innerWidth, window.innerHeight],
        root: rectOf('.dide-root'),
        left: rectOf('.dide-pane-left'),
        mid: rectOf('.dide-pane-mid'),
        right: rectOf('.dide-pane-right'),
        chat: rectOf('[data-dsh-ide-moved="content"]'),
        scroll: rectOf('[data-conversation-scroll]'),
        composer: rectOf('[data-composer-seat]'),
        hl: rectOf('.dide-hl'),
        hlline: rectOf('.dide-hl-line'),
        ta: rectOf('.dide-textarea'),
        gutter: rectOf('.dide-gutter'),
        status: rectOf('.dide-status'),
        toggle: rectOf('[data-dide-toggle]'),
        toggleBg: bgOf('[data-dide-toggle]'),
        chipBg: bgOf('[class*="headerActions"] > *'),
        moreBg: bgOf('[class*="headerMenuButton"]'),
        scrollers: scrollerChain(),
        tabs: boxOf('.dide-tabs'),
        actions: boxOf('.dide-tabs-actions'),
        find: boxOf('.dide-find'),
        findInput: boxOf('.dide-find-input'),
        minimap: boxOf('.dide-minimap'),
      }
      report('measure', JSON.stringify(out))
      return out
    }
