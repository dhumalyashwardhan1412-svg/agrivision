import React, { useContext } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '../ui/Button';
import { LanguageContext } from '../../context/LanguageContext';

const ErrorBoundaryFallback: React.FC<{ fallbackTitle?: string; onRetry: () => void }> = ({
  fallbackTitle,
  onRetry,
}) => {
  const langCtx = useContext(LanguageContext);
  const t = langCtx?.t ?? ((_k: string, d?: string) => d || _k);
  return (
    <div
      role="alert"
      className="min-h-[320px] flex items-center justify-center p-6"
    >
      <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200/80 shadow-lg p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-slate-900">
            {fallbackTitle || t('ui.errorBoundaryTitle', 'Unable to Load This Section')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {t('ui.errorBoundaryDesc', 'You can retry rendering this view or return to your home workspace.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button variant="primary" size="sm" icon={RefreshCw} onClick={onRetry}>
            {t('common.tryAgain', 'Try Again')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Home}
            onClick={() => {
              window.location.href = '/home';
            }}
          >
            {t('ui.returnHome', 'Return Home')}
          </Button>
        </div>
      </div>
    </div>
  );
};

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('UI ErrorBoundary caught an error:', error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorBoundaryFallback
          fallbackTitle={this.props.fallbackTitle}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
