import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Global Error Boundary to catch unhandled exceptions in the component tree.
 * Prevents the entire app from crashing (white screen) and provides a recovery option.
 */
class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-kraken-bg flex items-center justify-center p-4">
          <div className="kraken-card p-8 max-w-md w-full text-center space-y-6">
            <div className="w-16 h-16 bg-rose-500/15 border border-rose-500/30 rounded-2xl flex items-center justify-center mx-auto">
              <svg 
                xmlns="http://www.w3.org/2000/svg" 
                className="h-8 w-8 text-rose-500" 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-kraken-text">Something went wrong</h1>
              <p className="text-sm text-kraken-muted">
                We encountered an unexpected error. Please try reloading the page.
              </p>
              {import.meta.env.DEV && this.state.error && (
                <div className="mt-4 p-3 bg-rose-500/10 border border-rose-500/25 rounded-lg text-left overflow-auto max-h-32">
                   <p className="text-xs font-mono text-rose-400 break-all">
                     {this.state.error.toString()}
                   </p>
                </div>
              )}
            </div>

            <button
              onClick={this.handleReload}
              className="w-full kraken-btn-primary py-3 px-6 focus:outline-none focus:ring-2 focus:ring-kraken-purple"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
