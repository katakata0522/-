import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || '';
    const friendly =
      raw && !raw.trim().startsWith('{')
        ? raw
        : 'しおりの表示中に問題が発生しました。ページを再読み込みしてお試しください。';
    return {
      hasError: true,
      message: friendly,
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#EFECE5] flex items-center justify-center p-6">
          <div className="max-w-md w-full paper-sheet border border-[#D8D2C5] rounded-lg p-8 shadow-sm">
            <p className="text-xs tracking-widest text-[#736D65] mb-2">エラーが発生しました</p>
            <h1 className="font-serif text-2xl font-semibold text-[#1F1D1B] mb-3">
              しおりの読み込みに失敗しました
            </h1>
            <p className="text-sm text-[#57524B] leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#2E5A44] text-white rounded-sm hover:bg-[#234735] transition-colors cursor-pointer"
            >
              ページを再読み込み
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
