import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    console.error('CytoLab ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070B12] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0F1622] border border-slate-800 rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-semibold text-white">Simulation Viewport Error</h1>
            <p className="text-sm text-slate-400 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
            >
              Reload Laboratory
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
