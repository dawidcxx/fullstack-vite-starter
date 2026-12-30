import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="mx-auto max-w-2xl p-6">
          <p role="alert">Something went wrong.</p>
          <button onClick={() => this.setState({ failed: false })} type="button">
            Try again
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}