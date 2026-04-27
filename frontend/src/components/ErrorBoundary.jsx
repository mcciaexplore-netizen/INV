import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-bg text-center px-4">
          <h2 className="font-heading font-semibold text-xl text-text mb-2">Something went wrong</h2>
          <p className="text-text-muted text-sm mb-4">Please refresh the page.</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-primary text-white px-4 py-2 rounded text-sm"
          >
            Refresh
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
