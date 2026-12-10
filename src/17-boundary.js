// @section 17-boundary
// @needs React, h
    /* ------------------------------------------------------------- components */

    // Anything rendered into a slot shares the app's React tree, so a render
    // error would blank the whole window. This boundary keeps a bad render
    // inside the plugin instead.
    class IdeBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        report('render-failed', error)
      }
      render() {
        if (this.state.error) {
          const message = this.state.error && this.state.error.message ? this.state.error.message : String(this.state.error)
          return h('div', { className: 'dide-banner' }, t('banner.renderError', { message }))
        }
        return this.props.children
      }
    }

    function guard(Component) {
      return function GuardedIdeSurface(props) {
        return h(IdeBoundary, null, h(Component, props))
      }
    }
