// @section 27a-term-css
// @needs 
    /* ------------------------------------------------------------ terminal css */

    // The terminal drawer's stylesheet lives here, in its own file, and is injected
    // by its own call. It does **not** ride inside `CSS` in 28-css.js, and that is
    // deliberate: the two have nothing in common except the app's colour tokens.
    //
    // Why the split is load-bearing: appending these rules to the end of the big
    // sheet looked harmless and was not. The append anchor landed inside
    // `.dide-banner-btn{ … }`, so every `.dide-term*` rule became part of that
    // declaration list, the CSS parser swallowed the lot as one bad declaration,
    // and the drawer rendered as unstyled text with a zero-height body - which the
    // spawn gate then waited on forever ("正在启动终端…"). Text-grepping the bundle
    // for `.dide-term` still found every selector, so nothing caught it. Keeping
    // the rules in a file of their own removes the shared edit surface entirely.
    //
    // Every `var()` here carries a literal fallback: the editor sheet owns
    // `--dide-*`, and the terminal must still lay out (dark, quiet, correct size)
    // if that sheet is ever restored, renamed or reordered.
    const TERM_CSS = `
/* The drawer is a column: a 26px header that never shrinks, and a body that takes
   the rest. flex:none because the parent is the editor column's flex box; the
   height itself is set inline from the store so a drag updates one property. */
.dide-term{flex:none;display:flex;flex-direction:column;box-sizing:border-box;
  min-height:96px;position:relative;border-top:1px solid var(--dide-border,#2a2d33);
  background:transparent;font-family:inherit;color:var(--dide-label,#e8eaed)}
/* 7px of grab area straddling the border, so the divider itself is the handle. */
.dide-term-grip{position:absolute;left:0;right:0;top:-3px;height:7px;cursor:row-resize;z-index:2}
.dide-term-grip:hover{background:var(--dide-hover-2,rgba(127,127,127,.18))}
.dide-term-head{display:flex;align-items:center;gap:8px;height:26px;flex:none;box-sizing:border-box;
  padding:0 8px 0 12px;border-bottom:1px solid var(--dide-border,#2a2d33);
  background:var(--dide-surface-2,rgba(127,127,127,.08));font:inherit;font-size:11.5px;
  color:var(--dide-label-3,#9aa0aa);overflow:hidden;white-space:nowrap}
.dide-term-title{color:var(--dide-label-2,#b9bec7);font-weight:600;letter-spacing:.02em}
/* One chip per live terminal: click to switch, × ends that shell only. */
.dide-term-tabs{display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden}
.dide-term-tab{display:flex;align-items:center;gap:2px;height:19px;padding:0 2px 0 7px;border-radius:5px;
  border:1px solid transparent;color:var(--dide-label-3,#9aa0aa);cursor:pointer;max-width:150px}
.dide-term-tab:hover{background:var(--dide-hover,rgba(127,127,127,.12))}
.dide-term-tab.is-active{border-color:var(--dide-border,#2a2d33);
  background:var(--dide-surface,#16181d);color:var(--dide-label,#e8eaed)}
.dide-term-tab-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dide-term-tab-close{flex:none;width:14px;height:14px;line-height:12px;padding:0;border:none;border-radius:4px;
  background:transparent;color:inherit;font:inherit;cursor:pointer;opacity:.65}
.dide-term-tab-close:hover{background:var(--dide-hover-2,rgba(127,127,127,.18));opacity:1}
.dide-term-note{min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--dide-label-3,#9aa0aa)}
/* Bytes received and the pty grid: a black window with "0K" here means nothing
   arrived, while "12K" means the renderer is the problem. */
.dide-term-diag{flex:none;color:var(--dide-label-3,#9aa0aa);opacity:.75;font-variant-numeric:tabular-nums}
.dide-term-spacer{margin-left:auto}
.dide-term-btn{flex:none;height:20px;padding:0 8px;border-radius:5px;border:1px solid transparent;
  background:transparent;color:var(--dide-label-2,#b9bec7);font:inherit;font-size:11.5px;cursor:pointer}
.dide-term-btn:hover{background:var(--dide-hover,rgba(127,127,127,.12));border-color:var(--dide-border,#2a2d33)}
/* xterm measures this box; padding here would make every fit one cell off. This
   is also the element the spawn gate waits on, so its height must never depend on
   its children: flex:1 off a fixed-height parent is the only source of size. */
.dide-term-body{flex:1 1 auto;min-height:0;overflow:hidden;position:relative;padding:4px 0 0 6px}
/* One host per live terminal, stacked: the inactive ones are display:none, so a
   hidden shell keeps its process without occupying the box. */
.dide-term-host{position:absolute;inset:4px 0 0 6px}
.dide-term-host .xterm{height:100%}
.dide-term-host .xterm-viewport{background:transparent!important;scrollbar-width:thin}
`

    // Same ownership rules as the main sheet: the styles service when the renderer
    // provides one, otherwise a single <style> tag this call owns and can remove.
    function injectTermCss(ctx) {
      let styles = null
      try {
        styles = typeof ctx.get === 'function' ? ctx.get('styles') : null
      } catch {
        styles = null
      }
      if (styles && typeof styles.insert === 'function') {
        try {
          const handle = styles.insert(TERM_CSS)
          if (handle && typeof handle.remove === 'function') {
            return () => {
              try {
                handle.remove()
              } catch {
                /* already gone */
              }
            }
          }
          if (typeof handle === 'function') return handle
          return null
        } catch {
          /* fall through to a plain style tag */
        }
      }
      if (document.getElementById('dsh-ide-term-styles')) return null
      const tag = document.createElement('style')
      tag.id = 'dsh-ide-term-styles'
      tag.textContent = TERM_CSS
      document.head.appendChild(tag)
      return () => {
        try {
          tag.remove()
        } catch {
          /* already gone */
        }
      }
    }
