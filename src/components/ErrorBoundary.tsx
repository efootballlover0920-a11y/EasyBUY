import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const isQuota = this.state.message.toLowerCase().includes('quota exceeded');

    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4EAF2] rounded-2xl p-6 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#0F172A] mb-2">
            {isQuota ? 'Firestore Quota Reached' : 'Something went wrong'}
          </h1>
          <p className="text-sm text-[#475569] mb-6 leading-relaxed">
            {isQuota
              ? 'Daily database quota has been reached. Quota resets at midnight Pacific time.'
              : 'Please refresh the page to continue shopping on EasyBuy.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Reload
          </button>
        </div>
      </div>
    );
  }
}
