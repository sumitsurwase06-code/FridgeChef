import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { Button } from '../ui/Button';
import { LoadingSkeleton } from './LoadingSkeleton';

export function LoadingState({ label, cards = false }) {
  return (
    <div role="status" className="space-y-4">
      <span className="text-sm text-text-secondary">{label}</span>
      <div className={cards ? 'grid gap-4 md:grid-cols-2 xl:grid-cols-3' : 'space-y-3'}>
        {[0, 1, 2].map(index => (
          <div key={index} className="ui-card space-y-3 p-4">
            {cards && <LoadingSkeleton className="aspect-video w-full" />}
            <LoadingSkeleton className="h-4 w-2/5" />
            <LoadingSkeleton className="h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Mount only for failed reads. Never replay a mutation on reconnect.
export function LoadError({ message, retry, label = 'Retry', reconnect = true }) {
  useEffect(() => {
    if (!reconnect) return undefined;
    const recover = () => retry();
    window.addEventListener('online', recover, { once: true });
    return () => window.removeEventListener('online', recover);
  }, [retry, reconnect]);

  return (
    <div role="alert" className="ui-card ui-panel flex flex-wrap items-center gap-4">
      <CloudOff className="text-warning" aria-hidden="true" />
      <p className="min-w-0 flex-1 basis-44 text-sm">{message}</p>
      <Button variant="secondary" icon={RefreshCw} onClick={() => retry()}>{label}</Button>
    </div>
  );
}

export function ConnectionNotice() {
  const [status, setStatus] = useState(() => window.navigator.onLine ? '' : 'offline');
  useEffect(() => {
    let timeout;
    function offline() {
      window.clearTimeout(timeout);
      setStatus('offline');
    }
    function online() {
      window.clearTimeout(timeout);
      setStatus('online');
      timeout = window.setTimeout(() => setStatus(''), 3500);
    }
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
    };
  }, []);
  const disconnected = status === 'offline';
  const Icon = disconnected ? CloudOff : Wifi;
  return <div role="status" aria-live="polite">
    {status && <div className="flex items-center justify-center gap-2 border-b border-border-primary bg-surface-primary px-4 py-2 text-sm">
      <Icon size={18} className={disconnected ? 'text-warning' : 'text-success'} aria-hidden="true" />
      {disconnected ? "You're offline. Wait for a connection before saving." : 'Back online. Check any unsaved changes.'}
    </div>}
  </div>;
}
