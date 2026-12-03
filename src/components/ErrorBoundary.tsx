import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('CanteenStat ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="glass-surface rounded-[28px] max-w-md w-full p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FF453A]/15 text-[#FF453A]">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              Something went wrong
            </h2>
            <p className="mt-2 text-sm text-[#6E6E73] dark:text-[#A1A1A6] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white transition hover:bg-[#0071E3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
              Reload CanteenStat
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
