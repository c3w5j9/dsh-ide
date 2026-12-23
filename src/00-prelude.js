// @section 00-prelude
// @needs 
window.__ModuleLoader__.load({
  id: '@local/dsh-ide',
  factory(require) {
    // Diagnostics: report every stage to the host half so a silent client-side
    // failure lands in the host log file instead of a DevTools console nobody
    // reads. Only failures and DEBUG builds are posted.
    // DEBUG is off in normal use: the probes below dump layout and style
    // snapshots that are only worth their bandwidth while developing.
    const DEBUG = false
    function report(stage, detail) {
      if (!DEBUG && !/fail|error|miss/i.test(String(stage))) return
      try {
        fetch('/dsh-ide/fs/log', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ stage, detail: detail ? String(detail && detail.stack ? detail.stack : detail) : '', at: new Date().toISOString() }),
        }).catch(() => {})
      } catch (ignored) {
        // diagnostics must never break the plugin
      }
    }
    report('factory-enter')

    const React = require('react')
    const h = React.createElement

    const API = '/dsh-ide/fs'
    // Client context captured in apply(); optional services are looked up with
    // get() so the plugin still runs where a service is absent.
    let clientCtx = null
