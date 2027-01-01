import { Component, type ReactNode } from "react";

type Props = { children: ReactNode; renderError?: (error: unknown) => ReactNode };
type State = { failure: { error: unknown } | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failure: null };

  static getDerivedStateFromError(error: unknown): State {
    return { failure: { error } };
  }

  render() {
    if (this.state.failure) {
      const fallback = this.props.renderError?.(this.state.failure.error);
      if (fallback != null) return fallback;

      return (
        <main className="mx-auto max-w-2xl p-6">
          <p role="alert">Something went wrong.</p>
          <button onClick={() => this.setState({ failure: null })} type="button">
            Try again
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}