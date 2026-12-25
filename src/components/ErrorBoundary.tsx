import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || String(error),
      errorStack: error?.stack || '',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[YOSBROS ErrorBoundary]', error);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleClearAndReload = () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    window.location.href = window.location.pathname;
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="fixed inset-0 flex items-center justify-center bg-[#0b0e14] text-white p-6"
      >
        <div className="w-full max-w-lg rounded-2xl bg-[#131823] border border-amber-400/35 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/icon.png"
              alt="YOSBROS ROYALE"
              className="w-10 h-10 rounded-lg object-cover border border-amber-400/50"
            />
            <div>
              <h1 className="text-lg font-extrabold text-amber-400">
                حدث خطأ غير متوقع في تشغيل اللعبة
              </h1>
              <p className="text-xs text-slate-300">
                Unexpected runtime error prevented rendering
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/50 border border-rose-500/30 p-3 text-xs text-rose-200 font-mono break-words max-h-40 overflow-auto" dir="ltr">
            {this.state.errorMessage || 'Unknown error'}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b0e14] font-extrabold text-sm transition-colors cursor-pointer"
            >
              إعادة تحميل اللعبة
            </button>
            <button
              onClick={this.handleClearAndReload}
              className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              تحديث الجلسة وإعادة الفتح
            </button>
          </div>
        </div>
      </div>
    );
  }
}
