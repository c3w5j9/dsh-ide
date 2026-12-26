// @section 29-apply
// @needs DEBUG, clientCtx, editorStore, revStore, uiStore
    /* ------------------------------------------------------------------ apply */

    return {
      name: 'dsh-ide',
      // Only `slots` is a real client service; `styles` is not provided in the
      // renderer (injecting it would leave the fiber pending forever), so the
      // stylesheet goes in through a plain <style> tag unless `styles` shows up.
      inject: ['slots'],
      apply(ctx) {
        try {
          clientCtx = ctx
          report('apply-enter')
          const disposeCss = injectCss(ctx)
          if (typeof disposeCss === 'function') ctx.effect(() => disposeCss)
          report('css-ok')

          // The terminal drawer ships its own sheet from 27a-term-css: editor fixes
          // and terminal fixes never edit the same file again. A throw here must not
          // take the whole IDE down with it, and the failure has to be visible in the
          // probe log, so the stage name is one `report` always keeps.
          try {
            const disposeTermCss = injectTermCss(ctx)
            if (typeof disposeTermCss === 'function') ctx.effect(() => disposeTermCss)
            report('term-css-ok')
          } catch (error) {
            report('term-css-failed', error)
          }

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'dsh-ide-shell', order: 20 }, guard(IdeShell)),
          )
          report('slot-shell-ok')

          // Fallback pill in the top-right corner, shown only while the header
          // seat has not rendered its own button.
          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'dsh-ide-launcher', order: 21 }, guard(IdeLauncher)),
          )
          report('slot-launcher-ok')

          // Shipped Session utilities start with the "显示会话面板" toggle
          // (order -10). Registering before it makes IDE the leftmost utility,
          // directly to the left of that toggle.
          ctx.slots.inject('conversation.session.header.utilities', () =>
            ctx.slots.register(
              { name: 'conversation.session.header.utilities', id: 'dsh-ide-toggle', order: -100 },
              guard(IdeToggle),
            ),
          )
          report('slot-toggle-ok')

          // Right-click on a delivered file card in the conversation: one more
          // way into the editor, next to the app's own open/reveal entries.
          ctx.slots.inject('contextMenu.content', () =>
            ctx.slots.register({ name: 'contextMenu.content', key: 'file' }, guard(IdeFileContextAction)),
          )
          report('slot-file-action-ok')

          // Watch open tabs for on-disk changes (agent edits) while the IDE runs.
          startFileWatch()
          ctx.effect(() => () => stopFileWatch())

          // Debounced localStorage draft backup. Every edit schedules one flush;
          // saves, reverts and confirmed tab closes remove their entries.
          const stopDraftBackup = editorStore.subscribe(scheduleDraftBackup)
          ctx.effect(() => () => {
            stopDraftBackup()
            cancelDraftBackup()
          })

          // Console escape hatch, so the IDE is reachable even if a host build
          // renames the header seat.
          if (typeof window !== 'undefined') {
            const handle = {
              open: (sessionId) => openIde(sessionId),
              close: () => closeIde(),
              state: () => uiStore.get(),
              measure: () => measureLayout(),
            }
            window.__dshIde = handle
            // Leave the console clean once the plugin is unloaded again.
            ctx.effect(() => () => {
              if (window.__dshIde === handle) delete window.__dshIde
            })
          }

          const onKey = (event) => {
            if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'i') {
              event.preventDefault()
              if (uiStore.get().open) closeIde()
              else void openIde()
            }
          }
          if (typeof window !== 'undefined') {
            window.addEventListener('keydown', onKey, true)
            ctx.effect(() => () => window.removeEventListener('keydown', onKey, true))
          }
          // Build watcher: the status bar must say which bundle this page really
          // loaded, and a newer build on disk is announced instead of applied.
          // Auto-reloading here threw away every unsaved tab, so it is gone: the
          // top-bar t('topbar.reload') button is the only way to swap builds.
          if (typeof window !== 'undefined' && typeof performance !== 'undefined') {
            let loadedRev = null
            try {
              for (const entry of performance.getEntriesByType('resource')) {
                const name = String((entry && entry.name) || '')
                if (!name.includes('dsh-ide/client.js')) continue
                const match = /[?&]rev=([^&,]+)/.exec(name)
                if (match) {
                  loadedRev = match[1]
                  break
                }
              }
            } catch {
              loadedRev = null
            }
            {
              // The boot manifest may batch this bundle into
              // plugins/??a.js,b.js&rev=…, so the URL cannot be trusted to
              // carry our revision: fall back to the first revision observed.
              let seen = null
              const check = () => {
                fetch('/dsh-ide/fs/rev', { cache: 'no-store' })
                  .then((response) => (response.ok ? response.json() : null))
                  .then((data) => {
                    const rev = data && data.rev
                    if (!rev) return
                    const short = rev.slice(0, 8)
                    if (seen === null) {
                      seen = short
                      revStore.set({ rev: String(loadedRev || short).slice(0, 8) })
                      return
                    }
                    if (short === seen) return
                    seen = short
                    if (uiStore.get().open) uiStore.set({ message: t('msg.buildNewer', { rev: short }) })
                  })
                  .catch(() => {})
              }
              // A build only changes while someone is working: check on focus and
              // on a slow tick, never in a hidden tab.
              const timer = window.setInterval(() => {
                if (typeof document === 'undefined' || !document.hidden) check()
              }, 20000)
              const onFocus = () => check()
              window.addEventListener('focus', onFocus)
              ctx.effect(() => () => {
                window.clearInterval(timer)
                window.removeEventListener('focus', onFocus)
              })
              check()
            }
          }

          report('apply-done')
          if (DEBUG) window.setTimeout(probeHeader, 2500)
        } catch (error) {
          report('apply-failed', error)
          throw error
        }
      },
    }
  },
})
