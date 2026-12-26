// @section 03b-scroll-memory
// @needs React
    /* ----------------------------------------------------------- scroll memory */

    // >>> testable:scroll-memory
    function rememberScroll(path, slot, node) {
      if (!node) return
      const top = Math.max(0, Number(node.scrollTop) || 0)
      const left = Math.max(0, Number(node.scrollLeft) || 0)
      rememberView(path, slot, { top: top, left: left })
    }

    function restoreScroll(path, slot, node) {
      if (!node) return
      const saved = recallView(path, slot)
      node.scrollTop = saved && Number.isFinite(saved.top) ? Math.max(0, saved.top) : 0
      node.scrollLeft = saved && Number.isFinite(saved.left) ? Math.max(0, saved.left) : 0
    }
    // <<< testable:scroll-memory

    // One hook for every ordinary overflow:auto view. `path`/`slot` identify
    // the file view; when either changes (tab switch, preview<->source, sheet
    // change) the newly mounted content restores its own last position and the
    // scroll listener writes only to that view's memory.
    function useRememberedScroll(ref, path, slot) {
      React.useEffect(() => {
        const node = ref.current
        if (!node || !path || !slot) return undefined
        restoreScroll(path, slot, node)
        const onScroll = () => rememberScroll(path, slot, node)
        node.addEventListener('scroll', onScroll, { passive: true })
        return () => node.removeEventListener('scroll', onScroll)
      }, [ref, path, slot])
      return ref
    }
