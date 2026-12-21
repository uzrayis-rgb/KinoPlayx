import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) display = parsed.error;
    } catch {
      // keep raw message
    }
    return { hasError: true, message: display };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PLAYX KINO boundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111115] border border-[#26262F] rounded-xl p-8 text-center">
            <h1 className="font-display text-3xl uppercase tracking-wide text-[#F5F5F7]">
              FILMPLAY<span className="text-[#E11D2E]">X</span>
            </h1>
            <p className="mt-4 text-sm text-[#9A9AA6] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
