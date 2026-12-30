import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '页面加载或运行发生未知错误',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Kept local-only by privacy design (no external telemetry)
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isChunkError =
      /dynamically imported module|Loading chunk|Failed to fetch/i.test(this.state.errorMessage);

    return (
      <div
        className="h-full w-full flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--color-bg-canvas)' }}
      >
        <div
          className="w-full max-w-[440px] rounded-[12px] border p-6 text-center flex flex-col items-center gap-3"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
            boxShadow: 'var(--shadow-md)',
          }}
          role="alert"
        >
          <div
            className="w-12 h-12 rounded-[12px] flex items-center justify-center"
            style={{
              backgroundColor: 'var(--color-error-bg)',
              color: 'var(--color-error)',
            }}
          >
            <AlertTriangle size={24} strokeWidth={1.8} />
          </div>
          <h2 className="text-[16px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
            {isChunkError ? '页面资源已更新' : '工具运行遇到意外错误'}
          </h2>
          <p className="text-[13px] m-0 leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            {isChunkError
              ? '站点刚刚发布了新版本，当前缓存资源已过期。请刷新页面以加载最新工具模块。'
              : this.state.errorMessage}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <RefreshCw size={14} strokeWidth={1.85} />
              刷新页面
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="btn-surface h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <Home size={14} strokeWidth={1.8} />
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }
}
