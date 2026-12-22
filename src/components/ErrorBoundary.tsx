import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let message = 'حدث خطأ غير متوقع. يرجى إعادة المحاولة.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          message = 'تم تجاوز الحد اليومي لقاعدة البيانات. سيتجدد الحد تلقائياً غداً.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          message = 'لا تملك صلاحية تنفيذ هذا الإجراء حالياً.';
        }
      }
    } catch {
      if (error.message.toLowerCase().includes('quota exceeded')) {
        message = 'تم تجاوز الحد اليومي لقاعدة البيانات. سيتجدد الحد تلقائياً غداً.';
      }
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#1c2a35] border border-[#273846] rounded-3xl p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#84c1e4] mb-2">
              تعذر عرض الصفحة
            </h1>
            <p className="text-sm text-[#9cb0be] leading-relaxed mb-6">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#84c1e4] text-[#0e171f] font-semibold text-sm hover:bg-[#9ad0ee] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              إعادة التحميل
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
