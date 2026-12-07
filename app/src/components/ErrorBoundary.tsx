import { Component, type ReactNode } from 'react'

/** Fängt unerwartete Fehler ab, statt eine leere Seite zu zeigen. Die gespeicherten Daten bleiben unberührt. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="onboarding">
        <div className="card lock-card">
          <h1>Da ist etwas schiefgelaufen</h1>
          <p className="hint">
            Deine gespeicherten Noten sind sicher. Lade die App neu. Wenn der Fehler wiederkommt, schick bitte diesen Text mit:
          </p>
          <pre className="error-detail">{String(this.state.error.message).slice(0, 300)}</pre>
          <button className="primary big-btn" onClick={() => location.reload()}>
            Neu laden
          </button>
        </div>
      </div>
    )
  }
}
