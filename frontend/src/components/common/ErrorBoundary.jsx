import { isChunkFailure } from '../../routes/lazyView';
import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, loadFailed: false };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      loadFailed: isChunkFailure(error),
    };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  handleReset = () => {
    if (this.state.loadFailed) return window.location.reload();
    this.setState({ hasError: false, loadFailed: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg-primary px-6 py-16 text-text-primary">
          <div className="w-full max-w-md rounded-card-lg border border-border-primary bg-surface-primary p-8 text-center">
            <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-error/10 text-error">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-text-primary">
              Something went wrong<span className="text-accent-primary">.</span>
            </h1>
            <p role="alert" className="mt-3 text-sm text-text-secondary">
              {this.state.loadFailed ? 'This page could not download. Check your connection, then reload to get the latest version.' : 'We could not display this page. Please try again.'}
            </p>
            <div className="mt-6 flex justify-center">
              <Button variant="primary" icon={RotateCcw} onClick={this.handleReset}>
                {this.state.loadFailed ? 'Reload page' : 'Try Again'}
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
