import { Component, type ReactNode } from 'react'

interface Props  { children: ReactNode }
interface State  { hasError: boolean; message: string }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div style={{ minHeight: '100svh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🦋</div>
        <h2 style={{ color: 'var(--text-h)', fontFamily: 'Georgia, serif', fontWeight: 'normal', marginBottom: 8 }}>something went wrong</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 28, maxWidth: 280 }}>{this.state.message}</p>
        <button
          className="btn-primary"
          onClick={() => { this.setState({ hasError: false, message: '' }); window.location.href = '/' }}
        >
          go home
        </button>
      </div>
    )
  }
}
