import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] text-[#111113] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-black/10 rounded-2xl p-8 space-y-4">
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              Something went wrong
            </h1>
            <p className="text-sm text-[#5A5A62] leading-relaxed">
              Postscript ran into an issue loading this guestbook wall. Reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#111113] text-white rounded-lg hover:bg-[#27272B] transition-colors whitespace-nowrap shrink-0"
            >
              Reload Wall
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
