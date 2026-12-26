// @section 18-image
// @needs React, h
    function ImageView(props) {
      const tab = props.tab
      // zoom 0 means "fit the window"; any other value is an explicit scale of
      // the natural pixels. x/y pan both the image and the checkerboard, so the
      // stage behaves like one infinite canvas.
      const [view, setView] = React.useState(() => {
        const saved = recallView(tab.path, 'image')
        const zoom = Number(saved && saved.zoom)
        const x = Number(saved && saved.x)
        const y = Number(saved && saved.y)
        if (Number.isFinite(zoom) && zoom >= 0 && zoom <= 8 && Number.isFinite(x) && Number.isFinite(y)) {
          return { zoom: zoom, x: x, y: y }
        }
        return { zoom: 0, x: 0, y: 0 }
      })
      const [fit, setFit] = React.useState(0)
      const stageRef = React.useRef(null)
      const imgRef = React.useRef(null)
      const dragRef = React.useRef(null)
      const viewRef = React.useRef(view)
      viewRef.current = view
      const explicit = view.zoom > 0
      const scale = view.zoom > 0 ? view.zoom : fit || 1

      React.useEffect(() => {
        return () => rememberView(tab.path, 'image', viewRef.current)
      }, [tab.path])

      React.useEffect(() => {
        rememberView(tab.path, 'image', view)
      }, [tab.path, view.zoom, view.x, view.y])

      // The un-zoomed image is laid out by max-width/max-height, so the scale we
      // must anchor the first wheel step to is the one CSS actually produced.
      const measuredScale = () => {
        const img = imgRef.current
        if (!img || !img.naturalWidth) return fit || 1
        const width = img.getBoundingClientRect().width
        return width ? width / img.naturalWidth : fit || 1
      }
      const measureFit = () => {
        const next = measuredScale()
        if (next > 0) setFit(next)
      }

      const clampZoom = (value) => Math.min(8, Math.max(0.05, Math.round(value * 1000) / 1000))

      const zoomAt = (factor, clientX, clientY) => {
        setView((current) => {
          const stage = stageRef.current
          if (!stage) return current
          const box = stage.getBoundingClientRect()
          const base = current.zoom > 0 ? current.zoom : measuredScale()
          const next = clampZoom(base * factor)
          const k = next / base
          if (k === 1) return current
          const cx = clientX - box.left - box.width / 2
          const cy = clientY - box.top - box.height / 2
          return { zoom: next, x: cx - (cx - current.x) * k, y: cy - (cy - current.y) * k }
        })
      }

      const zoomBy = (factor) => {
        const box = stageRef.current ? stageRef.current.getBoundingClientRect() : null
        zoomAt(factor, box ? box.left + box.width / 2 : 0, box ? box.top + box.height / 2 : 0)
      }

      const onWheel = (event) => {
        if (event.target.closest && event.target.closest('.dide-zoom-bar')) return
        event.preventDefault()
        // pow() keeps the step proportional to the wheel delta: a 100px notch
        // is ~1.16x, not a jarring 1.5x.
        zoomAt(Math.pow(1.0015, -event.deltaY), event.clientX, event.clientY)
      }

      const onPointerDown = (event) => {
        if (event.target.closest && event.target.closest('.dide-zoom-bar')) return
        event.preventDefault()
        dragRef.current = { x: event.clientX - view.x, y: event.clientY - view.y }
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          /* capture is a nicety */
        }
      }
      const onPointerMove = (event) => {
        const origin = dragRef.current
        if (!origin) return
        setView((current) => ({ ...current, x: event.clientX - origin.x, y: event.clientY - origin.y }))
      }
      const onPointerUp = () => {
        dragRef.current = null
      }

      return h(
        'div',
        {
          className: 'dide-image-wrap' + (explicit ? ' dide-image-wrap-zoom' : ''),
          ref: stageRef,
          style: { '--pan-x': view.x + 'px', '--pan-y': view.y + 'px' },
          onWheel: onWheel,
          onPointerDown: onPointerDown,
          onPointerMove: onPointerMove,
          onPointerUp: onPointerUp,
          onDoubleClick: () => setView({ zoom: 0, x: 0, y: 0 }),
        },
        h('img', {
          className: 'dide-image',
          ref: imgRef,
          src: tab.url,
          alt: tab.name,
          draggable: false,
          onLoad: measureFit,
          style: explicit
            ? { transform: `translate(${view.x}px, ${view.y}px) scale(${scale})`, maxWidth: 'none', maxHeight: 'none' }
            : { maxWidth: '100%', maxHeight: '100%' },
        }),
        h(
          'div',
          { className: 'dide-zoom-bar', onPointerDown: (event) => event.stopPropagation() },
          h('button', { type: 'button', className: 'dide-icon-btn', title: t('image.zoomOut'), onClick: () => zoomBy(1 / 1.25) }, h(Icon, { name: 'minus' })),
          h('span', { className: 'dide-zoom-label' }, Math.round(scale * 100) + '%'),
          h('button', { type: 'button', className: 'dide-icon-btn', title: t('image.zoomIn'), onClick: () => zoomBy(1.25) }, h(Icon, { name: 'plus' })),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-zoom-fit',
              title: t('image.fitHint'),
              onClick: () => setView({ zoom: 0, x: 0, y: 0 }),
            },
            t('image.fit'),
          ),
        ),
      )
    }

    function Icon(props) {
      const paths = {
        chevron: 'M9 6l6 6-6 6',
        folder: 'M3 7a2 2 0 012-2h3.6l1.7 2H19a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
        file: 'M6 3h8l4 4v14H6zM14 3v5h4',
        plus: 'M12 5v14M5 12h14',
        minus: 'M5 12h14',
        refresh: 'M20 12a8 8 0 11-2.3-5.6M20 4v5h-5',
        save: 'M5 4h11l3 3v13H5zM8 4v6h7V4M8 20v-6h8v6',
        saveAll: 'M4 4h10l3 3v9H4zM8 4v5h6V4M7 19h12v-8M7 21h12',
        revert: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-2',
        goto: 'M5 12h14M13 6l6 6-6 6',
        close: 'M6 6l12 12M18 6L6 18',
        columns: 'M4 5h16v14H4zM10 5v14M15 5v14',
        search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16.5 16.5L21 21',
        eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6zM12 15a3 3 0 100-6 3 3 0 000 6z',
        edit: 'M4 20h4l10-10-4-4L4 16zM14 6l4 4',
        image: 'M4 5h16v14H4zM4 15l4.5-4.5 3.5 3.5 3-3L20 15M9 9.5a1 1 0 100-2 1 1 0 000 2',
        markdown: 'M4 6h16v12H4zM7 15V9l2 2 2-2v6M15 9v6M13 13l2 2 2-2',
        html: 'M4 5h16v14H4zM8 9l-2 3 2 3M16 9l2 3-2 3M13.5 8l-3 8',
        pdf: 'M6 3h8l4 4v14H6zM14 3v5h4M8.5 17v-5h1.2a1.3 1.3 0 010 2.6H8.5M12.5 17v-5h1a1.7 1.7 0 010 5z',
        docx: 'M6 3h8l4 4v14H6zM14 3v5h4M8 12.5h8M8 15.5h8M8 18.5h5',
        sheet: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
      }
      return h(
        'svg',
        { className: 'dide-icon', viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: paths[props.name] || paths.file }),
      )
    }

    // Layout glyph: a rounded frame with the left column filled in, so the
    // control reads as "IDE layout" rather than a generic panel icon.
    function IdeGlyph(props) {
      const active = !!(props && props.active)
      return h(
        'svg',
        {
          className: 'dide-glyph',
          viewBox: '0 0 16 16',
          width: 15,
          height: 15,
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', {
          x: 1.75,
          y: 2.75,
          width: 12.5,
          height: 10.5,
          rx: 2.1,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          opacity: 0.95,
        }),
        h('rect', {
          x: 2.6,
          y: 3.6,
          width: 3.05,
          height: 8.8,
          rx: 1.05,
          fill: 'currentColor',
          opacity: active ? 0.95 : 0.5,
        }),
        h('line', {
          x1: 7.05,
          y1: 4.3,
          x2: 12.6,
          y2: 4.3,
          stroke: 'currentColor',
          strokeWidth: 1.1,
          strokeLinecap: 'round',
          opacity: 0.45,
        }),
        h('line', {
          x1: 7.05,
          y1: 7.4,
          x2: 12.6,
          y2: 7.4,
          stroke: 'currentColor',
          strokeWidth: 1.1,
          strokeLinecap: 'round',
          opacity: 0.3,
        }),
      )
    }

    // The entry button has to look exactly like the app's own header chips, so
    // its colour, radius, height and font come from a live reference element
    // (the 创造模式 chip first, then the "更多操作" button) instead of a guess.
