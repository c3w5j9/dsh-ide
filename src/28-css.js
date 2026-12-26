// @section 28-css
// @needs 
    /* -------------------------------------------------------------------- css */

    const CSS = `
/* Local palette layer: every value comes from a real app token (see the Theme
   inspect provider), with color-mix only where a derived shade is needed, so
   light and dark themes both work. */
.dide-root,.dide-toggle{
  --dide-accent:var(--dsw-alias-brand-primary,#4c8dff);
  --dide-label:var(--dsw-alias-label-primary,#e8eaed);
  --dide-label-2:var(--dsw-alias-label-secondary,#b9bec7);
  --dide-label-3:color-mix(in srgb,var(--dsw-alias-label-secondary,#b9bec7) 76%,transparent);
  --dide-ink-3:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 28%,transparent);
  --dide-ink-4:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 15%,transparent);
  --dide-plate:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 4%,transparent);
  --dide-border:var(--dide-ink-4);
  --dide-border-2:var(--dide-ink-3);
  --dide-surface:var(--dsw-alias-bg-layer-1,#1a1d23);
  --dide-surface-2:var(--dsw-alias-bg-layer-2,#15181d);
  --dide-hover:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 6%,transparent);
  --dide-hover-2:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 11%,transparent)
}
.dide-root{--dide-check:rgba(127,127,127,.10);
  /* One shared palette for the right-hand chrome: the minimap strip, its
     viewport box and the custom scrollbar read the same values, and both strips
     stay transparent so the editor background shows through with no divider. */
  --dide-rail-line:var(--dide-ink-4);
  --dide-rail-fill:rgba(226,230,236,.10);--dide-rail-edge:rgba(226,230,236,.22);
  --dide-rail-fill-live:rgba(226,230,236,.18);--dide-rail-edge-live:rgba(226,230,236,.30);
  --dide-mono:'Cascadia Code','Cascadia Mono',Consolas,'Microsoft YaHei','Microsoft YaHei UI','PingFang SC',monospace;
  position:fixed;inset:var(--dsh-windows-titlebar-height,0px) 0 0 0;z-index:60;display:flex;flex-direction:column;
  background:var(--dsw-alias-bg-base,#101216);color:var(--dide-label);font-family:inherit;font-size:13px;line-height:1.5;
  -webkit-font-smoothing:antialiased}
.dide-topbar{display:flex;align-items:center;gap:9px;padding:0 10px 0 12px;height:34px;flex:none;
  border-bottom:1px solid var(--dide-border);background:var(--dide-surface-2)}
.dide-brand{font-weight:600;font-size:11.5px;letter-spacing:.6px;color:var(--dide-label);
  padding:2px 6px;border-radius:5px;background:var(--dide-hover)}
/* Same chip as .dide-top-btn (border, radius, padding, colour) so the path and
   the folder button read as one control row; it only differs by being wider and
   editable on click. Transparent fill - no white plate behind the path. */
.dide-root-path{display:inline-flex;align-items:center;flex:0 1 auto;min-width:0;max-width:50%;
  padding:3px 9px;border:1px solid var(--dide-border);border-radius:6px;background:transparent;
  color:var(--dide-label-2);font-family:inherit;font-size:12px;line-height:1.35;cursor:text;text-align:left;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dide-root-path:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-root-input{flex:0 1 auto;max-width:62%;min-width:240px;padding:3px 8px;border-radius:6px;
  border:1px solid var(--dide-accent);background:var(--dide-surface-2);color:var(--dide-label);
  font-family:inherit;font-size:12px;line-height:1.35;outline:none}
.dide-topbar-spacer{flex:1}
.dide-top-btn{display:inline-flex;align-items:center;flex:none;gap:5px;background:transparent;border:1px solid var(--dide-border);
  color:var(--dide-label-2);border-radius:6px;padding:3px 9px;font-size:12px;font-family:inherit;cursor:pointer;line-height:1.35}
.dide-top-btn:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-top-btn-primary{border-color:var(--dide-accent);color:var(--dide-accent)}
.dide-top-btn-primary:hover{background:color-mix(in srgb,var(--dide-accent) 16%,transparent);color:var(--dide-accent)}
.dide-top-btn-quiet{gap:5px}
.dide-top-btn-close:hover{border-color:var(--dide-border-2)}
.dide-kbd{font:inherit;font-size:10.5px;line-height:1;padding:2px 4px;border-radius:4px;
  border:1px solid var(--dide-border);color:var(--dide-label-3)}
.dide-picker-mask{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;
  background:rgba(0,0,0,.30)}
.dide-picker{width:min(560px,86vw);max-height:72vh;display:flex;flex-direction:column;gap:9px;padding:14px;
  border-radius:10px;border:1px solid var(--dide-border-2);background:var(--dide-surface);
  box-shadow:0 20px 56px rgba(0,0,0,.38)}
.dide-picker-head{font-size:12.5px;font-weight:600;color:var(--dide-label)}
.dide-picker-input{width:100%;box-sizing:border-box;padding:5px 8px;border-radius:6px;border:1px solid var(--dide-border);
  background:var(--dide-surface-2);color:var(--dide-label);font-family:inherit;font-size:12px;outline:none}
.dide-picker-input:focus{border-color:var(--dide-accent)}
.dide-picker-list{flex:1;min-height:190px;max-height:46vh;overflow:auto;border:1px solid var(--dide-border);
  border-radius:6px;padding:4px}
.dide-picker-row{padding:5px 8px;border-radius:5px;font-size:12.5px;color:var(--dide-label-2);
  cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-picker-row:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-picker-note{padding:8px;font-size:12px;color:var(--dide-label-3)}
.dide-picker-foot{display:flex;align-items:center;gap:8px}
.dide-picker-current{flex:1;min-width:0;font-size:11.5px;color:var(--dide-label-3);overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.dide-ws{display:flex;flex-direction:column}
.dide-ws-row{display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:5px}
.dide-ws-row:hover{background:var(--dide-hover)}
.dide-ws-row-current{background:color-mix(in srgb,var(--dide-accent) 10%,transparent)}
.dide-ws-toggle{display:inline-flex;align-items:center;justify-content:center;flex:none;width:18px;height:18px;padding:0;
  border:none;border-radius:4px;background:transparent;color:var(--dide-label-3);cursor:pointer;transition:transform .12s ease}
.dide-ws-toggle.is-open{transform:rotate(90deg);color:var(--dide-label-2)}
.dide-ws-toggle:hover{background:var(--dide-hover-2);color:var(--dide-label)}
.dide-ws-main{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1;cursor:pointer}
.dide-ws-title{font-size:12.5px;color:var(--dide-label);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-ws-path{font-size:11px;color:var(--dide-label-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  font-variant-numeric:tabular-nums}
.dide-ws-count{flex:none;font-size:11px;color:var(--dide-label-3);font-variant-numeric:tabular-nums}
.dide-ws-sessions{display:flex;flex-direction:column;gap:1px;padding:2px 0 6px 24px}
.dide-ws-session{display:flex;align-items:center;gap:8px;padding:4px 8px;border-radius:5px;cursor:pointer;
  font-size:12px;color:var(--dide-label-2)}
.dide-ws-session:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-ws-session.is-current{background:color-mix(in srgb,var(--dide-accent) 10%,transparent);color:var(--dide-label)}
.dide-ws-session-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dide-ws-session-time{flex:none;font-size:11px;color:var(--dide-label-3);font-variant-numeric:tabular-nums}
.dide-main{flex:1;display:flex;min-height:0}
/* Narrow window: the middle column must never fall under a third of the width.
   The widths themselves are computed in compactWidths(); the class only relaxes
   the panes so those numbers are what the browser lays out. */
.dide-main-compact .dide-pane{min-width:0}
.dide-pane{display:flex;flex-direction:column;min-height:0;min-width:0}
.dide-pane-left{flex:none;background:var(--dide-surface-2)}
.dide-pane-mid{flex:1;background:var(--dsw-alias-bg-base,#101216)}
.dide-pane-right{flex:none;background:var(--dsw-alias-bg-base,#101216)}
.dide-resizer{flex:none;width:7px;cursor:col-resize;background:transparent;position:relative;flex-shrink:0}
.dide-resizer-grip{display:block;width:1px;height:100%;margin:0 auto;border-radius:1px;
  background:var(--dide-border);transition:background .12s ease,width .12s ease}
.dide-resizer:hover .dide-resizer-grip,.dide-resizer:active .dide-resizer-grip{background:var(--dide-accent);width:2px}
.dide-find{display:flex;align-items:center;gap:8px;flex:none;width:100%;box-sizing:border-box;padding:5px 10px;
  border-bottom:1px solid var(--dide-border);background:var(--dide-surface-2)}
.dide-find-input{flex:1 1 240px;width:auto;min-width:80px;padding:4px 8px;border-radius:5px;font-size:12px;font-family:inherit;
  border:1px solid var(--dide-border);background:transparent;outline:none;color:var(--dide-label)}
.dide-find-input:focus{border-color:var(--dide-accent)}
.dide-find-input:disabled{opacity:.55}
.dide-find-wrap{display:flex;flex-direction:column;flex:none;width:100%;background:var(--dide-surface-2);
  border-bottom:1px solid var(--dide-border)}
.dide-find-wrap > .dide-find{border-bottom:none;background:transparent}
.dide-find-wrap > .dide-find + .dide-find{border-top:1px solid var(--dide-border)}
.dide-replace{padding-left:34px}
.dide-find-toggle{padding:3px 8px;border-radius:5px;border:1px solid transparent;background:transparent;
  color:var(--dide-label-3);font-family:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dide-find-toggle:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-find-toggle.is-on{color:var(--dide-accent);border-color:var(--dide-accent);
  background:color-mix(in srgb,var(--dide-accent) 14%,transparent)}
.dide-find-btn{padding:3px 9px;border-radius:5px;border:1px solid var(--dide-border);background:transparent;
  color:var(--dide-label-2);font-family:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dide-find-btn:hover:not(:disabled){background:var(--dide-hover);color:var(--dide-label)}
.dide-find-btn:disabled{opacity:.45;cursor:default}
.dide-goto-input{flex:1 1 260px;max-width:360px}
.dide-find-count{font-size:11.5px;color:var(--dide-label-3);min-width:46px;text-align:right;font-variant-numeric:tabular-nums}
.dide-find-case{display:inline-flex;align-items:center;gap:3px;font-size:11px;cursor:pointer;color:var(--dide-label-3)}
.dide-find-case input{margin:0}
.dide-mark{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#e6b450) 34%,transparent);color:inherit;border-radius:2px}
.dide-find-prev .dide-icon{transform:rotate(-90deg)}
.dide-find-next .dide-icon{transform:rotate(90deg)}
.dide-files{display:flex;flex-direction:column;min-height:0;flex:1;position:relative}
.dide-files-head{display:flex;align-items:center;gap:2px;padding:7px 8px 5px 10px}
.dide-files-title{font-weight:600;font-size:11.5px;letter-spacing:.3px;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;flex:1;color:var(--dide-label-2);text-transform:none}
.dide-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:none;border-radius:5px;
  background:transparent;color:var(--dide-label-3);cursor:pointer}
.dide-icon-btn:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-icon-btn-on{color:var(--dide-accent)}
.dide-icon-btn-strong{color:var(--dide-accent)}
.dide-search-box{display:flex;align-items:center;gap:6px;margin:0 8px;padding:4px 8px;border-radius:6px;
  border:1px solid var(--dide-border);color:var(--dide-label-3)}
.dide-search-box:focus-within{border-color:var(--dide-accent)}
.dide-search-input{flex:1;min-width:0;background:transparent;border:none;outline:none;color:var(--dide-label);font-size:12px;font-family:inherit}
.dide-search-input::placeholder{color:var(--dide-label-3)}
.dide-files-body{flex:1;min-height:0;display:flex;flex-direction:column}
.dide-tree-wrap{flex:1;min-height:0;display:flex;position:relative}
.dide-splitter{flex:none;height:7px;position:relative;cursor:row-resize;background:var(--dide-surface-2);touch-action:none}
.dide-splitter::after{content:'';position:absolute;left:0;right:0;top:3px;height:1px;background:var(--dide-border);
  transition:background .12s ease,height .12s ease,top .12s ease}
.dide-splitter:hover::after{background:var(--dide-accent);height:2px;top:2px}
.dide-results-pane{min-height:0;display:flex;overflow:hidden;background:var(--dide-surface-2)}
.dide-tree{flex:1;min-width:0;overflow:auto;padding:2px 6px 12px;scrollbar-width:none}
.dide-tree::-webkit-scrollbar{width:0;height:0}
.dide-row{display:flex;align-items:center;gap:4px;height:23px;border-radius:5px;cursor:pointer;white-space:nowrap;overflow:hidden}
.dide-row:hover{background:var(--dide-hover)}
.dide-row:focus-visible{outline:1px solid var(--dide-accent);outline-offset:-1px;background:var(--dide-hover)}
/* Reveal-in-tree flash: the row is scrolled into view and briefly tinted. */
.dide-row.is-flash{background:color-mix(in srgb,var(--dide-accent) 26%,transparent);transition:background .18s ease}
.dide-row-active{background:color-mix(in srgb,var(--dide-accent) 20%,transparent)}
.dide-row-active .dide-row-name{color:var(--dide-label)}
.dide-caret{display:inline-flex;transition:transform .12s ease;color:var(--dide-label-3)}
.dide-caret-open{transform:rotate(90deg)}
.dide-caret-hidden{visibility:hidden}
.dide-row-icon{display:inline-flex;color:var(--dide-label-3)}
.dide-row-name{overflow:hidden;text-overflow:ellipsis;font-size:12.5px;color:var(--dide-label-2)}
.dide-row-loading{color:var(--dide-label-3)}
.dide-results-inner{display:flex;flex-direction:column;flex:1;min-height:0}
.dide-results-scroll{flex:1;min-height:0;overflow:auto;padding:4px 6px 6px;
  scrollbar-width:thin;scrollbar-color:var(--dide-ink-4) transparent}
.dide-results-scroll::-webkit-scrollbar{width:8px}
.dide-results-scroll::-webkit-scrollbar-thumb{background:var(--dide-ink-4);border-radius:4px}
.dide-results-scroll::-webkit-scrollbar-track{background:transparent}
.dide-search-meta{flex:none;font-size:11px;color:var(--dide-label-3);padding:6px 4px;background:var(--dide-surface-2);
  border-bottom:1px solid var(--dide-border)}
.dide-hit{padding:4px 6px;border-radius:5px;cursor:pointer}
.dide-hit:hover{background:var(--dide-hover)}
.dide-hit-line{font-size:11px;color:var(--dide-label-3)}
.dide-hit-text{font-family:var(--dide-mono);font-size:11.5px;color:var(--dide-label-2);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-editor{display:flex;flex-direction:column;min-height:0;flex:1}
.dide-editor-body{flex:1;min-height:0;min-width:0;position:relative;display:flex;flex-direction:column;isolation:isolate}
.dide-view-layer{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column;position:relative;z-index:2;
  background:var(--dsw-alias-bg-base,#101216)}
/* Open PDF viewers stay full-size underneath instead of display:none: Chromium's
   built-in viewer resets its internal scroll when its frame is hidden/remounted. */
.dide-pdf-layer{position:absolute;inset:0;z-index:1;display:flex;min-width:0;min-height:0;pointer-events:none;background:var(--dsw-alias-bg-base,#101216)}
.dide-pdf-layer.is-on{z-index:4;pointer-events:auto}
.dide-tabs-row{display:flex;align-items:center;flex:none;flex-wrap:nowrap;overflow:hidden;
  border-bottom:1px solid var(--dide-border)}
.dide-tabs{display:flex;align-items:center;gap:2px;min-height:34px;padding:0 6px;flex:1;min-width:0;
  overflow-x:auto;overflow-y:hidden;scrollbar-width:none}
.dide-tabs::-webkit-scrollbar{height:0}
.dide-tab{display:flex;align-items:center;gap:5px;padding:4px 6px 4px 8px;border-radius:6px 6px 0 0;cursor:pointer;
  color:var(--dide-label-2);font-size:12.5px;max-width:220px;border:1px solid transparent;border-bottom:none}
.dide-tab:hover{background:var(--dide-hover)}
.dide-tab-active{background:var(--dide-hover);color:var(--dide-label);border-color:var(--dide-border)}
.dide-tab-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dide-dirty-dot{width:6px;height:6px;border-radius:50%;background:var(--dide-accent);flex:none}
.dide-tab-close{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:none;border-radius:4px;
  background:transparent;color:inherit;opacity:.55;cursor:pointer}
.dide-tab-close:hover{opacity:1;background:var(--dide-hover-2)}
.dide-tabs-actions{flex:0 0 auto;display:flex;align-items:center;gap:2px;padding:0 6px 0 8px;
  border-left:1px solid var(--dide-border);background:var(--dsw-alias-bg-base,transparent)}
.dide-edit-wrap{flex:1;display:flex;min-height:0;overflow:hidden}
.dide-gutter{flex:none;position:relative;overflow:hidden;padding:8px 8px 8px 12px;text-align:right;contain:layout paint style;
  font-family:var(--dide-mono);font-size:12.5px;line-height:20px;
  text-rendering:optimizeSpeed;font-variant-ligatures:none;
  color:var(--dide-label-3);user-select:none}
.dide-gutter-inner{will-change:transform}
.dide-gutter-line{height:20px}
.dide-code{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);overflow:hidden;position:relative}
.dide-code > .dide-hl,.dide-code > .dide-textarea{grid-area:1/1;min-width:0;min-height:0;width:auto;height:auto;
  margin:0;padding:8px 12px;border:none;outline:none;resize:none;overflow:auto;background:transparent;
  font-family:var(--dide-mono);
  font-size:12.5px;line-height:20px;tab-size:2;white-space:pre;
  text-rendering:optimizeSpeed;font-variant-ligatures:none}
.dide-code > .dide-hl{overflow:hidden;padding:0}
.dide-hl{pointer-events:none;scrollbar-width:none;overflow:hidden;position:relative;contain:layout paint style}
.dide-hl::-webkit-scrollbar{width:0;height:0}
.dide-hl-move{width:max-content;min-width:100%;padding:8px 12px;box-sizing:border-box;white-space:pre;will-change:transform}
.dide-hl-line{height:20px;white-space:pre}
/* Reading surface: one native scroller. Only the visible band of rows is in
   the DOM and the content's vertical padding stands in for every row outside
   it, so the compositor scrolls already-painted rows without waiting for a
   scroll handler to move a second layer. Same font metrics as the textarea. */
.dide-read{grid-area:1/1;min-width:0;min-height:0;overflow:auto;position:relative;background:transparent;outline:none;
  font-family:var(--dide-mono);font-size:12.5px;line-height:20px;tab-size:2;white-space:pre;
  text-rendering:optimizeSpeed;font-variant-ligatures:none;color:var(--dide-label);
  contain:layout paint style;overscroll-behavior:contain}
.dide-read-content{width:max-content;box-sizing:border-box;padding:8px 12px;white-space:pre}
.dide-read-row{height:20px;white-space:pre}
.dide-read ::selection{background:color-mix(in srgb,var(--dide-accent) 34%,transparent);color:inherit}
.dide-textarea-hidden{display:none}
.dide-code > .dide-textarea.dide-textarea-visible{color:var(--dide-label);-webkit-text-fill-color:currentColor}
/* Go-to-definition landing: a translucent accent band over the target line
   that fades out, while the browser's own selection highlights the identifier
   itself (DOM Range in reading mode, textarea selection in editing mode). */
.dide-reveal-flash{position:absolute;left:0;right:10px;height:20px;pointer-events:none;
  border-radius:2px;background:color-mix(in srgb,var(--dide-accent) 24%,transparent);
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dide-accent) 38%,transparent);
  animation:dide-reveal-flash 1.5s ease-out forwards}
@keyframes dide-reveal-flash{0%{opacity:1}65%{opacity:1}100%{opacity:0}}
/* Editor scrollbars are the scrollers' own native bars: the browser paints and
   drags the thumb with the scroll offset, so it can never step or oscillate
   behind the content. They live in the 10px gutter the JS rail used to own
   (the rail is no longer rendered in the editor), are quiet until the pane is
   hovered or focused, and match the minimap's palette. */
.dide-read::-webkit-scrollbar,.dide-textarea::-webkit-scrollbar{width:10px;height:0}
.dide-read::-webkit-scrollbar-track,.dide-textarea::-webkit-scrollbar-track{background:transparent}
.dide-read::-webkit-scrollbar-corner,.dide-textarea::-webkit-scrollbar-corner{background:transparent}
.dide-read::-webkit-scrollbar-thumb,.dide-textarea::-webkit-scrollbar-thumb{
  background:transparent;border:2px solid transparent;border-radius:6px;background-clip:padding-box}
.dide-read:hover::-webkit-scrollbar-thumb,.dide-read:focus::-webkit-scrollbar-thumb,
.dide-textarea:hover::-webkit-scrollbar-thumb,.dide-textarea:focus::-webkit-scrollbar-thumb{
  background:var(--dide-rail-fill-live);border:2px solid transparent;background-clip:padding-box}
.dide-read::-webkit-scrollbar-thumb:hover,.dide-textarea::-webkit-scrollbar-thumb:hover{
  background:var(--dide-rail-edge-live)}
.dide-banner-quiet{color:var(--dide-label-3)}
.dide-textarea{color:transparent;-webkit-text-fill-color:transparent;caret-color:var(--dide-label)}
.dide-textarea::selection{background:color-mix(in srgb,var(--dide-accent) 34%,transparent)}
.dide-preview-wrap{flex:1;min-height:0;overflow:auto}
.dide-preview{margin:0;padding:8px 12px;font-family:var(--dide-mono);font-size:12.5px;line-height:20px}
.dide-line{display:flex;gap:12px}
.dide-ln{flex:none;width:38px;text-align:right;color:var(--dide-label-3);user-select:none}
.dide-lc{white-space:pre-wrap;word-break:break-word}
/* VSCode default palettes; the renderer reports which one is live. */
.dide-root[data-dide-theme="dark"]{
  --dide-tk-str:#ce9178;--dide-tk-com:#6a9955;--dide-tk-num:#b5cea8;--dide-tk-kw:#c586c0;
  --dide-tk-fn:#dcdcaa;--dide-tk-tag:#569cd6;--dide-tk-attr:#9cdcfe;--dide-tk-var:#9cdcfe;
  --dide-tk-type:#4ec9b0;--dide-tk-builtin:#4fc1ff;--dide-tk-const:#569cd6;--dide-tk-prop:#9cdcfe;
  --dide-tk-meta:#dcdcaa;
  --dide-rail-fill:rgba(226,230,236,.10);--dide-rail-edge:rgba(226,230,236,.22);
  --dide-rail-fill-live:rgba(226,230,236,.18);--dide-rail-edge-live:rgba(226,230,236,.30)
}
.dide-root[data-dide-theme="light"]{
  --dide-tk-str:#a31515;--dide-tk-com:#008000;--dide-tk-num:#098658;--dide-tk-kw:#af00db;
  --dide-tk-fn:#795e26;--dide-tk-tag:#800000;--dide-tk-attr:#e50000;--dide-tk-var:#0070c1;
  --dide-tk-type:#267f99;--dide-tk-builtin:#0070c1;--dide-tk-const:#0000ff;--dide-tk-prop:#001080;
  --dide-tk-meta:#795e26;
  --dide-rail-fill:rgba(60,66,78,.09);--dide-rail-edge:rgba(60,66,78,.22);
  --dide-rail-fill-live:rgba(60,66,78,.16);--dide-rail-edge-live:rgba(60,66,78,.30)
}
.dide-tk-str{color:var(--dide-tk-str)}.dide-tk-com{color:var(--dide-tk-com);font-style:italic}
.dide-tk-num{color:var(--dide-tk-num)}.dide-tk-kw{color:var(--dide-tk-kw)}
.dide-tk-fn{color:var(--dide-tk-fn)}.dide-tk-tag{color:var(--dide-tk-tag)}
.dide-tk-attr{color:var(--dide-tk-attr)}.dide-tk-var{color:var(--dide-tk-var)}
.dide-tk-type{color:var(--dide-tk-type)}.dide-tk-builtin{color:var(--dide-tk-builtin)}
.dide-tk-const{color:var(--dide-tk-const)}.dide-tk-prop{color:var(--dide-tk-prop)}
.dide-tk-meta{color:var(--dide-tk-meta)}
.dide-chat{display:flex;flex-direction:column;min-height:0;flex:1;position:relative}
.dide-chat-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;padding-top:2px}
.dide-chat-foot{flex:none;display:flex;flex-direction:column;min-height:0;
  border-top:1px solid var(--dide-border);background:var(--dsw-alias-bg-base,transparent)}
.dide-chat-foot:empty,.dide-chat-body:empty{display:none}
/* New-session state: the hero lives inside the composer seat, so the seat takes
   the whole pane and centres itself instead of splitting it with an empty body. */
.dide-chat-blank .dide-chat-body{display:none}
.dide-chat-blank .dide-chat-foot{flex:1;min-height:0;justify-content:safe center;border-top:none}
[data-dsh-ide-moved="content"]{position:relative!important;inset:auto!important;width:100%!important;max-width:100%!important;
  height:100%!important;max-height:none!important;flex:1 1 auto!important;min-height:0!important;margin:0!important;
  padding:0!important;border:none!important;border-radius:0!important;box-shadow:none!important;transform:none!important;
  overflow:hidden!important;background:transparent!important}
[data-dsh-ide-moved="content"] [data-conversation-scroll]{min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important}
/* The native chat reserves its bottom arrow above an in-scrollport composer.
   This IDE moves the composer into its own footer below the transcript, so the
   scrollport already ends above the input card: adding --dsh-composer-height a
   second time left the arrow floating ~150px too high. DSH's CSS-module class
   carries a build hash (the stable suffix is _toBottomSlot). */
[data-dsh-ide-moved="content"] [class*="_toBottomSlot"]{bottom:12px!important}
[data-dsh-ide-moved="composer"]{position:static!important;inset:auto!important;width:100%!important;max-width:100%!important;
  height:auto!important;max-height:none!important;min-height:0!important;margin:0!important;border:none!important;
  box-shadow:none!important;transform:none!important;background:transparent!important;
  /* The app lays the composer out as a flow box; the seat kept its flex layout
     after the move, so the card shrank to fit-content (~380px). Force stacking
     and let children fill, capped so it still looks like the app's composer. */
  display:block!important}
[data-dsh-ide-moved="composer"] > *{width:100%!important;max-width:720px!important;
  margin-left:auto!important;margin-right:auto!important}
.dide-status{display:flex;align-items:center;gap:16px;height:26px;flex:none;padding:0 14px;font-size:11.5px;
  color:var(--dide-label-3);border-top:1px solid var(--dide-border);background:var(--dide-surface-2);
  font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden}
.dide-status-group{display:flex;align-items:center;gap:14px;overflow:hidden}
.dide-status-group-right{margin-left:auto}
.dide-status-item{color:var(--dide-label-3)}
.dide-status-spacer{flex:1}
.dide-status-sep{color:var(--dide-border-2);user-select:none}
.dide-status-strong{color:var(--dide-label-2)}
.dide-status-msg{color:var(--dide-label-3);overflow:hidden;text-overflow:ellipsis;max-width:220px}
.dide-undo{flex:none;height:18px;padding:0 7px;border:1px solid var(--dide-border,#3a3a3a);border-radius:5px;background:transparent;color:var(--dide-label-2);font-size:11px;cursor:pointer}
.dide-undo:hover{background:var(--dide-hover);color:var(--dide-label)}
/* Transparent on purpose: the minimap and the scrollbar share the editor's own
   background, so no plate tint and no divider between them - the two strips read
   as one continuous rail, and only their contents (glyphs, box, thumb) show. */
.dide-minimap{flex:none;width:56px;order:2;position:relative;overflow:hidden;cursor:pointer;touch-action:none;align-self:flex-start;
  border-left:1px solid var(--dide-rail-line);
  background:transparent;
  transition:border-color .2s ease,opacity .5s ease}
.dide-minimap.is-dim{opacity:.55}
.dide-minimap:hover{border-left-color:var(--dide-rail-edge)}
.dide-minimap-canvas{display:block;width:100%;height:100%;touch-action:none}
.dide-pane-mid,.dide-edit-wrap{min-width:0;overflow:hidden}
.dide-pane-mid{overflow:visible}
.dide-editor{position:relative;overflow:visible}
/* The scrollbar is a flex sibling of the code column, not an absolute overlay:
   it owns its 10px column, so the rail hugs the pane divider instead of drawing
   over it, and it reuses the minimap's palette down to the same pixels. */
.dide-vscroll{position:relative;flex:none;order:3;align-self:stretch;width:10px;
  background:transparent;border:none;cursor:pointer;touch-action:none;overflow:hidden;
  /* Quiet until the content actually moves: fade in on scroll, fade out 2.6s
     after the last tick so both panes behave the same way. */
  opacity:0;pointer-events:none;transition:opacity .45s ease}
.dide-vscroll.is-live{opacity:1;pointer-events:auto}
.dide-vscroll-thumb{position:absolute;left:1px;right:1px;border-radius:4px;
  background:var(--dide-rail-fill);border:1px solid var(--dide-rail-edge);
  transition:background .15s ease,border-color .15s ease,opacity .2s ease}
.dide-vscroll.is-live .dide-vscroll-thumb,.dide-vscroll:hover .dide-vscroll-thumb{
  background:var(--dide-rail-fill-live);border-color:var(--dide-rail-edge-live)}
/* The divider hairline sits on the mid pane's edge, so the scrollbar rail ends
   where the line begins instead of leaving a 3px gap. */
.dide-resizer-right .dide-resizer-grip{margin:0 auto 0 0}
.dide-image-wrap{flex:1;min-height:0;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;
  background-image:
    linear-gradient(45deg,var(--dide-check) 25%,transparent 25%,transparent 75%,var(--dide-check) 75%),
    linear-gradient(45deg,var(--dide-check) 25%,transparent 25%,transparent 75%,var(--dide-check) 75%);
  background-size:22px 22px;
  background-position:var(--pan-x,0px) var(--pan-y,0px),calc(var(--pan-x,0px) + 11px) calc(var(--pan-y,0px) + 11px);
  background-color:var(--dsw-alias-bg-base,transparent)}
.dide-image{max-width:100%;max-height:100%;object-fit:contain;image-rendering:auto;user-select:none}
.dide-image-wrap-zoom{align-items:center;justify-content:center;cursor:grab}
.dide-image-wrap-zoom:active{cursor:grabbing}
.dide-zoom-bar{position:absolute;right:12px;bottom:12px;display:flex;align-items:center;gap:2px;padding:3px 4px;
  border-radius:8px;border:1px solid var(--dide-border);background:var(--dsw-alias-bg-layer-1);box-shadow:0 4px 14px rgba(0,0,0,.14)}
.dide-zoom-label{min-width:40px;text-align:center;font-size:11.5px;color:var(--dide-label-2);font-variant-numeric:tabular-nums}
.dide-zoom-fit{padding:2px 7px;border:none;border-radius:5px;background:transparent;color:var(--dide-label-2);
  font-family:inherit;font-size:11.5px;cursor:pointer}
.dide-zoom-fit:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-binary{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
  color:var(--dide-label-3);background:var(--dsw-alias-bg-base,transparent)}
.dide-binary svg{width:26px;height:26px;opacity:.6}
.dide-binary-title{font-size:13px;color:var(--dide-label-2)}
.dide-binary-sub{font-size:11.5px;color:var(--dide-label-3)}
/* PDF: the renderer's own viewer fills the pane. The frame is absolutely
   positioned so nothing about the parent's layout can shrink it - the viewer
   measures its viewport from the CSS box at load time and keeps it. */
.dide-pdf{flex:1 1 auto;min-height:0;min-width:0;position:relative;display:block;background:var(--dide-surface-2)}
.dide-pdf-frame{position:absolute;inset:0;width:100%;height:100%;border:none;display:block;
  background:var(--dide-surface-2);color-scheme:light}
.dide-pdf-bar{z-index:3}
.dide-zoom-fit.is-on{background:var(--dide-hover);color:var(--dide-label);font-weight:600}
/* HTML preview: a real browser frame fills the pane, with its own document
   styles and scripts isolated inside the sandboxed origin. */
.dide-html{flex:1 1 auto;min-height:0;min-width:0;position:relative;display:block;
  background:#fff;overflow:hidden}
.dide-html-frame{position:absolute;inset:0;width:100%;height:100%;border:none;display:block;
  background:#fff;color-scheme:light}
/* The Aa toggle: same box as the icon buttons, text instead of a glyph. */
/* Word: read-only rendering of the blocks the Host extracted. */
.dide-docx{flex:1;min-height:0;overflow:auto;padding:20px 30px 60px;color:var(--dide-label)}
.dide-docx-page{max-width:820px;margin:0 auto;font-size:13.5px;line-height:1.78}
.dide-docx-block{margin:0 0 10px;white-space:pre-wrap;word-break:break-word}
.dide-docx-title{margin:0 0 14px;font-size:1.9em;font-weight:700;line-height:1.3}
.dide-docx-subtitle{margin:-6px 0 16px;font-size:1.05em;color:var(--dide-label-2)}
.dide-docx-h1{margin:24px 0 10px;font-size:1.55em;font-weight:650;line-height:1.35}
.dide-docx-h2{margin:20px 0 9px;font-size:1.32em;font-weight:650;line-height:1.35}
.dide-docx-h3{margin:18px 0 8px;font-size:1.16em;font-weight:650}
.dide-docx-h4{margin:16px 0 7px;font-size:1.04em;font-weight:650}
.dide-docx-h5,.dide-docx-h6{margin:14px 0 6px;font-size:1em;font-weight:650;color:var(--dide-label-2)}
.dide-docx-li{padding-left:18px;text-indent:-12px}
.dide-docx-bullet{margin-right:6px;color:var(--dide-label-3)}
.dide-docx-table{border-collapse:collapse;margin:12px 0;font-size:12.5px;line-height:1.6}
.dide-docx-table td{border:1px solid var(--dide-border);padding:5px 9px;vertical-align:top;min-width:56px}
.dide-docx-table td > .dide-docx-block:last-child{margin-bottom:0}
.dide-docx-note{margin:22px 0 0;padding-top:10px;border-top:1px solid var(--dide-border);
  font-size:11.5px;color:var(--dide-label-3)}
/* Spreadsheet: sticky row/column headers inside one scroll container, rows
   virtualised in the renderer. */
.dide-sheet{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,transparent)}
.dide-sheet-tabs{flex:none;display:flex;align-items:center;gap:2px;padding:4px 8px;overflow-x:auto;
  border-bottom:1px solid var(--dide-border);scrollbar-width:none}
.dide-sheet-tabs::-webkit-scrollbar{height:0}
.dide-sheet-tab{flex:none;padding:3px 10px;border:1px solid transparent;border-radius:6px;background:transparent;
  color:var(--dide-label-2);font-family:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.dide-sheet-tab:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-sheet-tab.is-on{border-color:var(--dide-border);background:var(--dide-surface-2);color:var(--dide-label)}
.dide-sheet-wrap{flex:1;min-height:0;overflow:auto}
.dide-sheet-table{border-collapse:separate;border-spacing:0;table-layout:fixed;
  font-size:12.5px;line-height:1;color:var(--dide-label)}
.dide-sheet-table th,.dide-sheet-table td{height:24px;box-sizing:border-box;padding:0 8px;
  border-right:1px solid var(--dide-border);border-bottom:1px solid var(--dide-border);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-sheet-table thead th{position:sticky;top:0;z-index:2;height:26px;background:var(--dide-surface-2);
  color:var(--dide-label-3);font-weight:500;text-align:center}
.dide-sheet-table tbody th{position:sticky;left:0;z-index:1;background:var(--dide-surface-2);
  color:var(--dide-label-3);font-weight:400;text-align:right;font-variant-numeric:tabular-nums}
.dide-sheet-table .dide-sheet-corner{position:sticky;left:0;top:0;z-index:3;background:var(--dide-surface-2)}
.dide-sheet-num{font-variant-numeric:tabular-nums}
.dide-sheet-err{color:#e5484d}
.dide-sheet-note{flex:none;padding:6px 10px;border-top:1px solid var(--dide-border);
  font-size:11.5px;color:var(--dide-label-3)}
.dide-md{flex:1;min-height:0;overflow:auto;padding:10px 20px 40px;font-size:13px;line-height:1.72;color:var(--dide-label)}
.dide-md h1,.dide-md h2,.dide-md h3,.dide-md h4,.dide-md h5,.dide-md h6{margin:18px 0 8px;line-height:1.3;font-weight:600}
.dide-md h1{font-size:1.55em;border-bottom:1px solid var(--dide-border);padding-bottom:6px}
.dide-md h2{font-size:1.3em;border-bottom:1px solid var(--dide-border);padding-bottom:4px}
.dide-md h3{font-size:1.12em}.dide-md h4{font-size:1em}
.dide-md p{margin:8px 0}
.dide-md ul,.dide-md ol{margin:8px 0;padding-left:22px}
.dide-md li{margin:3px 0}
.dide-md blockquote{margin:10px 0;padding:2px 12px;border-left:3px solid var(--dide-border-2);color:var(--dide-label-2)}
.dide-md hr{border:none;border-top:1px solid var(--dide-border);margin:16px 0}
.dide-md code{padding:1px 5px;border-radius:4px;background:var(--dide-hover);
  font-family:var(--dide-mono);font-size:.92em}
.dide-md pre{margin:10px 0;padding:10px 12px;border-radius:6px;overflow:auto;background:var(--dide-surface-2);
  border:1px solid var(--dide-border);font-family:var(--dide-mono);
  font-size:11.5px;line-height:1.6;white-space:pre}
.dide-md pre code{padding:0;background:transparent;font-size:inherit}
.dide-md a{color:var(--dide-accent);text-decoration:none}
.dide-md a:hover{text-decoration:underline}
.dide-md table{border-collapse:collapse;margin:10px 0;font-size:12px}
.dide-md th,.dide-md td{border:1px solid var(--dide-border);padding:5px 10px;text-align:left}
.dide-md th{background:var(--dide-surface-2);font-weight:600}
.dide-empty{padding:12px;color:var(--dide-label-3);font-size:12px}
/* First screen of a workspace. */
.dide-welcome{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;justify-content:center;gap:16px;
  padding:36px 44px;color:var(--dide-label-2)}
.dide-welcome-head{display:flex;flex-direction:column;gap:3px}
.dide-welcome-title{font-size:19px;font-weight:600;color:var(--dide-label)}
.dide-welcome-path{font-size:12px;color:var(--dide-label-3);word-break:break-all;font-variant-numeric:tabular-nums}
.dide-welcome-lead{font-size:13px;line-height:1.7;max-width:62ch}
.dide-welcome-actions{display:flex;flex-wrap:wrap;gap:8px}
.dide-welcome-section{display:flex;flex-direction:column;gap:7px;padding-top:13px;border-top:1px solid var(--dide-border)}
.dide-welcome-label{font-size:11px;letter-spacing:.5px;color:var(--dide-label-3)}
.dide-welcome-chips{display:flex;flex-wrap:wrap;gap:6px}
.dide-chip{display:inline-flex;align-items:center;max-width:240px;padding:3px 9px;border-radius:6px;
  border:1px solid var(--dide-border);background:transparent;color:var(--dide-label-2);
  font-family:inherit;font-size:12px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-chip:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-welcome-keys{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px 18px;font-size:12px}
.dide-welcome-key{display:flex;align-items:center;gap:8px}
.dide-welcome-key kbd{font:inherit;font-size:10.5px;line-height:1;padding:3px 5px;border-radius:4px;
  border:1px solid var(--dide-border);color:var(--dide-label-3);white-space:nowrap}
.dide-welcome-tip{font-size:11.5px;line-height:1.6;color:var(--dide-label-3)}
.dide-banner{padding:4px 12px;font-size:11.5px;color:var(--dsw-alias-state-error-primary,#ff6b6b);
  border-top:1px solid var(--dide-border)}
/* Informational banners must not borrow the error colour: the two-class selector
   wins the cascade no matter where the base banner rule is declared. */
.dide-banner.dide-banner-quiet{color:var(--dide-label-3);background:var(--dide-surface-2);
  border-top-color:var(--dide-border)}
.dide-toggle{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px 0 8px;
  border-radius:var(--dsw-radius-sm,8px);border:0;background:transparent;
  color:var(--dsw-alias-label-secondary,var(--dide-label-2));
  cursor:pointer;font-family:inherit;font-size:12px;font-weight:500;letter-spacing:.2px;line-height:18px;white-space:nowrap;
  transition:background .15s ease,color .15s ease,box-shadow .15s ease,transform .06s ease}
.dide-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dide-hover));
  color:var(--dsw-alias-label-primary,var(--dide-label))}
.dide-toggle:active{background:var(--dsw-alias-interactive-bg-active,var(--dide-hover-2));transform:translateY(.5px)}
.dide-toggle:focus-visible{outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--dide-accent) 45%,transparent)}
.dide-toggle-on{color:var(--dsw-alias-label-primary,var(--dide-label));
  background:var(--dsw-alias-interactive-bg-hover,var(--dide-hover))}
.dide-toggle-on:hover{background:var(--dsw-alias-interactive-bg-active,var(--dide-hover-2))}
.dide-glyph{flex:0 0 auto;display:block}
.dide-toggle-label{font-weight:500}
.dide-node{display:block}
.dide-children{display:block}
.dide-live-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}
.dide-toggle-float{position:fixed;top:9px;right:14px;z-index:46;height:28px;padding:0 12px 0 10px;border-radius:9px;
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
  background:var(--dsw-alias-bg-overlay,#1a1d23);border:1px solid var(--dide-border-2);
  box-shadow:0 6px 20px color-mix(in srgb,#000 30%,transparent)}

/* ---- tabs: active underline + overflow fade ---- */
.dide-tab{position:relative}
.dide-tab-active::after{content:'';position:absolute;left:8px;right:8px;bottom:0;height:2px;border-radius:2px;background:var(--dide-accent)}
.dide-tabs.is-overflow{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent);
  mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent)}

/* ---- tree: file dots + indent guides ---- */
.dide-file-dot{display:inline-block;width:7px;height:7px;border-radius:50%;opacity:.85}
.dide-row{position:relative}
.dide-row::before{content:'';position:absolute;left:9px;top:2px;bottom:2px;width:calc(var(--dide-depth,0) * 12px);
  background-image:repeating-linear-gradient(to right,var(--dide-ink-4) 0 1px,transparent 1px 12px);
  pointer-events:none}

/* ---- status badges ---- */
.dide-status-badges{display:flex;align-items:center;gap:6px;flex:none}
.dide-badge{padding:1px 7px;border-radius:999px;font-size:10.5px;line-height:1.55;border:1px solid transparent;
  white-space:nowrap}
.dide-badge-warn{color:var(--dsw-alias-state-warn-primary,#e6b450);
  background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#e6b450) 16%,transparent);
  border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#e6b450) 34%,transparent)}
.dide-badge-error{color:var(--dsw-alias-state-error-primary,#ff6b6b);
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#ff6b6b) 14%,transparent);
  border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#ff6b6b) 32%,transparent)}
.dide-badge-muted{color:var(--dide-label-3);background:var(--dide-plate);border-color:var(--dide-border)}

/* ---- resizer readout ---- */
.dide-drag-tip{position:fixed;left:0;top:0;z-index:130;padding:2px 7px;border-radius:5px;background:var(--dide-surface);
  border:1px solid var(--dide-border-2);color:var(--dide-label-2);font-size:11.5px;pointer-events:none;
  font-variant-numeric:tabular-nums;box-shadow:0 4px 14px rgba(0,0,0,.2)}

/* ---- popup menu ---- */
.dide-menu-mask{position:fixed;inset:0;z-index:95}
.dide-menu{position:fixed;min-width:170px;padding:4px;border-radius:8px;border:1px solid var(--dide-border-2);
  background:var(--dide-surface);box-shadow:0 14px 36px rgba(0,0,0,.32)}
.dide-menu-item{display:block;width:100%;text-align:left;padding:6px 9px;border:none;border-radius:5px;
  background:transparent;color:var(--dide-label-2);font-family:inherit;font-size:12.5px;cursor:pointer}
.dide-menu-item:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-menu-item-slot{color:var(--dide-label)}
.dide-menu-item-slot::before{content:'⌘ ';color:var(--dide-label-3)}

/* ---- Ctrl+P palette ---- */
.dide-palette{width:min(680px,86vw);max-height:70vh;display:flex;flex-direction:column;gap:8px;padding:12px;
  border-radius:10px;border:1px solid var(--dide-border-2);background:var(--dide-surface);
  box-shadow:0 20px 56px rgba(0,0,0,.38)}
.dide-palette-input{width:100%;box-sizing:border-box;padding:7px 10px;border-radius:7px;border:1px solid var(--dide-border);
  background:var(--dide-surface-2);color:var(--dide-label);font-family:inherit;font-size:13px;outline:none}
.dide-palette-input:focus{border-color:var(--dide-accent)}
.dide-palette-list{flex:1;min-height:200px;max-height:48vh;overflow:auto;border:1px solid var(--dide-border);
  border-radius:6px;padding:4px}
.dide-palette-row{padding:5px 8px;border-radius:5px;font-size:12.5px;color:var(--dide-label-2);cursor:pointer;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dide-palette-row.is-active{background:color-mix(in srgb,var(--dide-accent) 16%,transparent);color:var(--dide-label)}

/* ---- search filters + grouped hits ---- */
.dide-search-filters{display:flex;gap:6px;margin:0 8px}
.dide-search-bottom{display:flex;flex-direction:column;gap:6px;padding:8px 0 9px;flex:none;
  border-top:1px solid var(--dide-border);background:var(--dide-surface-2)}
.dide-chip-toggle{padding:2px 7px;border-radius:5px;border:1px solid var(--dide-border);background:transparent;
  color:var(--dide-label-3);font-family:inherit;font-size:11px;cursor:pointer}
.dide-chip-toggle.is-on{color:var(--dide-accent);border-color:var(--dide-accent);
  background:color-mix(in srgb,var(--dide-accent) 14%,transparent)}
.dide-hit-group{display:flex;align-items:center;gap:8px;padding:6px 6px 2px;margin-top:4px;
  border-top:1px solid var(--dide-border);font-size:11.5px;color:var(--dide-label-3)}
.dide-hit-group:first-child{border-top:none;margin-top:0}
.dide-hit-group-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dide-accent)}
.dide-hit-count{flex:none;font-variant-numeric:tabular-nums}
.dide-file-hit{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:5px;cursor:pointer}
.dide-file-hit:hover{background:var(--dide-hover)}
.dide-file-hit-name{font-size:12.5px;color:var(--dide-label);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-file-hit-dir{margin-left:auto;min-width:0;font-size:11px;color:var(--dide-label-3);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:rtl;text-align:left}

/* ---- banners with actions ---- */
.dide-banner-warn{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-state-warn-primary,#e6b450)}
.dide-banner-btn{padding:2px 8px;border-radius:5px;border:1px solid var(--dide-border);background:transparent;
  color:inherit;font-family:inherit;font-size:11.5px;cursor:pointer}
.dide-banner-btn:hover{background:var(--dide-hover)}
`

    // Returns a disposer for whatever it installed. A plain <style> tag has to be
    // removable: HMR re-applies the module, and a tag nobody owns survives the
    // unload. The styles service, when present, owns its own lifetime.
    function injectCss(ctx) {
      return installStyle(ctx, CSS, 'dsh-ide-styles')
    }
