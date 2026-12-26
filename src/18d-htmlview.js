// @section 18d-htmlview
// @needs React, h
    /* ------------------------------------------------------------- HTML preview */

    // Scripts may draw the page, but the frame deliberately has no same-origin
    // capability: a workspace HTML file must not reach DSH storage or the Host
    // file API. Forms/modals/popups are allowed because ordinary preview pages
    // expect them; top-level navigation is not.
    // >>> testable:html-preview
    const HTML_SANDBOX = 'allow-scripts allow-forms allow-modals allow-popups'

    function escapeHtmlAttribute(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
    }

    // Runs inside the opaque-origin preview frame. `window.scrollY` and the
    // parent's map are on opposite sides of the sandbox, so a tiny bridge
    // reports the document position with postMessage and restores the position
    // captured when the tab was left. Numbers are embedded directly (never a
    // string) so the saved value cannot inject markup.
    function htmlPreviewScrollScript(position) {
      const top = Math.max(0, Math.round(Number(position && position.top) || 0))
      const left = Math.max(0, Math.round(Number(position && position.left) || 0))
      return (
        '<script data-dsh-ide-preview-scroll>(function(){' +
        'var t=' + top + ',l=' + left + ',lastT=-1,lastL=-1,ready=false;' +
        'function read(){var d=document.scrollingElement||document.documentElement;' +
        'return{t:Math.max(0,window.scrollY||(d&&d.scrollTop)||0),l:Math.max(0,window.scrollX||(d&&d.scrollLeft)||0)}}' +
        'function send(force){var p=read();if(!force&&p.t===lastT&&p.l===lastL)return;lastT=p.t;lastL=p.l;' +
        'try{parent.postMessage({__dshIdeHtmlScroll:true,top:p.t,left:p.l},"*")}catch(e){}}' +
        'function restore(){if(!ready||(!t&&!l))return;' +
        'try{window.scrollTo({left:l,top:t,behavior:"instant"})}catch(e){try{window.scrollTo(l,t)}catch(_){}}}' +
        'function start(){ready=true;restore();' +
        'if(window.requestAnimationFrame){window.requestAnimationFrame(function(){restore();send(true)})}else{send(true)}}' +
        'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",start,{once:true})}else{start()}' +
        'window.addEventListener("load",function(){restore();send(false)},{once:true});' +
        'window.addEventListener("scroll",function(){send(false)},{passive:true});' +
        '})()</script>'
      )
    }

    // srcdoc documents inherit the embedding page as their fallback URL, which
    // would make ./style.css point at the DSH app. Plant the signed preview base
    // as the first <base> so relative assets resolve inside the workspace. Keep
    // a leading doctype first so the page still renders in standards mode. The
    // scroll bridge sits before page-owned scripts so its load listener and
    // initial restore run before the page paints its first frame.
    function htmlPreviewDocument(source, base, position) {
      const html = String(source == null ? '' : source)
      if (!base) return html
      const tag =
        '<base href="' +
        escapeHtmlAttribute(base) +
        '"><meta name="referrer" content="no-referrer">' +
        htmlPreviewScrollScript(position)
      const doctype = /^\s*<!doctype[^>]*>/i.exec(html)
      let at = doctype ? doctype[0].length : 0
      const head = /<head(?:\s[^>]*)?>/i.exec(html)
      if (head && head.index >= at) at = head.index + head[0].length
      else if (!doctype) {
        const htmlTag = /<html(?:\s[^>]*)?>/i.exec(html)
        if (htmlTag) at = htmlTag.index + htmlTag[0].length
      }
      return html.slice(0, at) + tag + html.slice(at)
    }
    // <<< testable:html-preview

    function HtmlView(props) {
      const tab = props.tab
      const iframeRef = React.useRef(null)
      const pathRef = React.useRef(tab.path)
      pathRef.current = tab.path
      const doc = React.useMemo(
        () => htmlPreviewDocument(tab.text, tab.previewBase || '', recallView(tab.path, 'html')),
        [tab.path, tab.text, tab.previewBase],
      )
      React.useEffect(() => {
        const onMessage = (event) => {
          const frame = iframeRef.current
          if (!frame || event.source !== frame.contentWindow) return
          const data = event.data
          if (!data || data.__dshIdeHtmlScroll !== true) return
          const top = Number(data.top)
          const left = Number(data.left)
          if (!Number.isFinite(top) || !Number.isFinite(left)) return
          rememberView(pathRef.current, 'html', { top: Math.max(0, top), left: Math.max(0, left) })
        }
        window.addEventListener('message', onMessage)
        return () => window.removeEventListener('message', onMessage)
      }, [])
      return h(
        'div',
        { className: 'dide-html' },
        h('iframe', {
          key: tab.path,
          ref: iframeRef,
          className: 'dide-html-frame',
          title: tab.name,
          srcDoc: doc,
          sandbox: HTML_SANDBOX,
          referrerPolicy: 'no-referrer',
        }),
      )
    }
