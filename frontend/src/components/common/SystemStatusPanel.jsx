import { useEffect } from 'react';
import { Monitor, Server, Database, RefreshCw } from 'lucide-react';
import { SECTION_IDS, SYSTEM_STATES } from '../../constants/appConstants';
import { useSystemStore } from '../../store/useSystemStore';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { ErrorState } from '../common/ErrorState';

export function SystemStatusPanel() {
  const {
    status,
    backendReachable,
    databaseConnected,
    apiInfo,
    health,
    readiness,
    backendError,
    databaseError,
    lastCheckedAt,
    checkSystemStatus,
  } = useSystemStore();

  useEffect(() => {
    checkSystemStatus();
  }, [checkSystemStatus]);

  const isLoading = status === SYSTEM_STATES.LOADING || status === SYSTEM_STATES.IDLE;

  const getBackendBadge = () => {
    if (isLoading) return <StatusBadge status="loading" label="Checking" />;
    if (backendReachable) return <StatusBadge status="operational" label="Operational" />;
    return <StatusBadge status="error" label="Unavailable" />;
  };

  const getDatabaseBadge = () => {
    if (isLoading) return <StatusBadge status="loading" label="Checking" />;
    if (!backendReachable) return <StatusBadge status="neutral" label="Unverified" />;
    if (databaseConnected) return <StatusBadge status="operational" label="Connected" />;
    return <StatusBadge status="error" label="Unavailable" />;
  };

  return (
    <section
      id={SECTION_IDS.SYSTEM_STATUS}
      aria-labelledby="system-status-heading"
      className="border-t border-border-primary/70 bg-bg-secondary/60 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-container px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-primary">
              Phase 1 Diagnostics
            </p>
            <h2
              id="system-status-heading"
              className="mt-2 font-display text-2xl font-bold text-text-primary sm:text-3xl"
            >
              System Connectivity<span className="text-accent-primary">.</span>
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary">
              Live runtime verification across the React client, Express API, and MongoDB database.
            </p>
          </div>

          <div className="flex items-center gap-4">
            {lastCheckedAt && !isLoading && (
              <span className="text-xs text-text-secondary">
                Last checked: {new Date(lastCheckedAt).toLocaleTimeString()}
              </span>
            )}
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={checkSystemStatus}
              disabled={isLoading}
              aria-label="Retry system connection check"
            >
              {isLoading ? 'Checking...' : 'Retry Connection'}
            </Button>
          </div>
        </div>

        {/* Live Status Announcement for Screen Readers */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {isLoading
            ? 'Checking backend and database connectivity.'
            : status === SYSTEM_STATES.OPERATIONAL
            ? 'All systems operational: React frontend, Express backend, and MongoDB database are connected.'
            : status === SYSTEM_STATES.DEGRADED
            ? 'Express backend is operational, but MongoDB database is unavailable.'
            : 'Express backend is currently unavailable.'}
        </div>

        {/* Error Alert Banner when Backend or DB is unavailable */}
        {!isLoading && (!backendReachable || !databaseConnected) && (
          <ErrorState
            className="mt-6"
            title={
              !backendReachable
                ? 'Express Backend Unavailable'
                : 'MongoDB Database Unavailable'
            }
            message={
              !backendReachable
                ? backendError ||
                  'Could not reach the backend API. Ensure the Express server is running on port 5000.'
                : databaseError ||
                  'The backend API is running, but MongoDB is currently disconnected (HTTP 503).'
            }
            onRetry={checkSystemStatus}
            retryLabel="Retry Connection"
          />
        )}

        {/* 3 Diagnostic Cards */}
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1: React Frontend */}
          <div className="rounded-card border border-border-primary bg-surface-primary p-6 transition-colors hover:border-border-primary/80">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated text-accent-primary">
                  <Monitor className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-text-primary">
                    React Frontend
                  </h3>
                  <p className="text-xs text-text-secondary">Vite + Tailwind UI</p>
                </div>
              </div>
              <StatusBadge status="operational" label="Active" />
            </div>
            <div className="mt-5 border-t border-border-primary/70 pt-4 text-xs text-text-secondary">
              <div className="flex justify-between py-1">
                <span>Client Version</span>
                <span className="font-medium text-text-primary">1.0.0</span>
              </div>
              <div className="flex justify-between py-1">
                <span>API Target</span>
                <span className="font-mono text-text-primary">/api/v1</span>
              </div>
            </div>
          </div>

          {/* Card 2: Express Backend */}
          <div className="rounded-card border border-border-primary bg-surface-primary p-6 transition-colors hover:border-border-primary/80">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated text-accent-primary">
                  <Server className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-text-primary">
                    Express Backend
                  </h3>
                  <p className="text-xs text-text-secondary">Node.js REST API</p>
                </div>
              </div>
              {getBackendBadge()}
            </div>
            <div className="mt-5 border-t border-border-primary/70 pt-4 text-xs text-text-secondary">
              {isLoading ? (
                <div className="space-y-2">
                  <LoadingSkeleton className="h-4 w-3/4" />
                  <LoadingSkeleton className="h-4 w-1/2" />
                </div>
              ) : backendReachable ? (
                <>
                  <div className="flex justify-between py-1">
                    <span>Service</span>
                    <span className="font-medium text-text-primary">
                      {apiInfo?.application || 'FridgeChef AI'} v{apiInfo?.version || '1.0.0'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Uptime</span>
                    <span className="font-mono text-text-primary">
                      {health?.uptime !== undefined ? `${health.uptime}s` : 'N/A'}
                    </span>
                  </div>
                </>
              ) : (
                <p className="py-1 text-error">
                  {backendError || 'Connection refused or timed out.'}
                </p>
              )}
            </div>
          </div>

          {/* Card 3: MongoDB Database */}
          <div className="rounded-card border border-border-primary bg-surface-primary p-6 transition-colors hover:border-border-primary/80">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated text-accent-primary">
                  <Database className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-text-primary">
                    MongoDB Database
                  </h3>
                  <p className="text-xs text-text-secondary">Mongoose Persistence</p>
                </div>
              </div>
              {getDatabaseBadge()}
            </div>
            <div className="mt-5 border-t border-border-primary/70 pt-4 text-xs text-text-secondary">
              {isLoading ? (
                <div className="space-y-2">
                  <LoadingSkeleton className="h-4 w-3/4" />
                  <LoadingSkeleton className="h-4 w-1/2" />
                </div>
              ) : (
                <>
                  <div className="flex justify-between py-1">
                    <span>Database</span>
                    <span className="font-mono text-text-primary">
                      {readiness?.database?.database || readiness?.database || 'fridgechef_db'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>State</span>
                    <span
                      className={`font-medium ${
                        databaseConnected ? 'text-success' : 'text-error'
                      }`}
                    >
                      {readiness?.database?.state ||
                        readiness?.state ||
                        (backendReachable ? 'disconnected' : 'unreachable')}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
