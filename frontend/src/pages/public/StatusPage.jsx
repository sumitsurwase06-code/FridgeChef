import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SystemStatusPanel } from '../../components/common/SystemStatusPanel';

export function StatusPage() {
  return (
    <div>
      <div className="mx-auto max-w-container px-5 pt-8 sm:px-8">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4 text-accent-primary" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
      </div>
      <SystemStatusPanel />
    </div>
  );
}
