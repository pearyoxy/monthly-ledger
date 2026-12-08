import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Defaults to reloading the page; injectable for tests. */
  onReload?: () => void
}

/**
 * Top-level safety net: a render error anywhere shows a short Thai message and
 * a reload button instead of an unmounted (blank) root. Stored data is not
 * touched.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('render error', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const reload = this.props.onReload ?? (() => window.location.reload())
    return (
      <div className="app error-screen" role="alert">
        <p>เกิดข้อผิดพลาด — ลองปิดแล้วเปิดแอปใหม่</p>
        <button type="button" className="btn" onClick={reload}>
          โหลดใหม่
        </button>
      </div>
    )
  }
}
