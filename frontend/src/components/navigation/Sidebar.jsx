import { useAuthStore } from '../../store/useAuthStore';
import { LogOut, ChefHat, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { APP_META } from '../../constants/appConstants';
import { APP_NAV_ITEMS } from '../../constants/navigationConstants';

export function Sidebar({ activeItem = 'dashboard', onSelectItem, onLogout }) {
  const admin = useAuthStore(state => state.user?.role === 'admin');
  const items = admin ? [...APP_NAV_ITEMS, {
    id: 'admin', path: '/admin', label: 'Administration', icon: ShieldCheck, enabled: true,
  }] : APP_NAV_ITEMS;
  return (
    <aside
      aria-label="Application sidebar"
      className="flex h-full w-64 flex-col border-r border-border-primary bg-bg-secondary p-5"
    >
      <Link
        to="/app"
        onClick={() => onSelectItem?.(null)}
        className="flex items-center gap-2.5 px-2 pb-6"
        aria-label="FridgeChef AI Dashboard"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-primary text-text-on-accent">
          <ChefHat className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="font-display text-lg font-extrabold text-text-primary">
          {APP_META.BRAND_MARK}
          <span className="text-accent-primary">.</span>
        </span>
      </Link>

      <nav aria-label="Kitchen navigation" className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeItem;

          if (!item.enabled) {
            return (
              <div
                key={item.id}
                aria-disabled="true"
                title={`${item.label} launches in an upcoming phase`}
                className="flex min-h-[42px] cursor-not-allowed items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-medium text-text-secondary/50"
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <span className="rounded-full border border-border-primary/70 bg-surface-primary px-2 py-0.5 text-[10px] uppercase tracking-wider text-text-secondary/70">
                  Soon
                </span>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectItem?.(item)}
              className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-accent-primary text-text-on-accent'
                  : 'text-text-secondary hover:bg-surface-primary hover:text-text-primary'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {onLogout && (
        <div className="mt-4 border-t border-border-primary pt-4">
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-text-secondary transition-colors hover:bg-surface-primary hover:text-error"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </aside>
  );
}
