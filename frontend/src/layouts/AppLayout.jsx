import { SkipLink } from '../components/common/SkipLink';
import { useConfirmSignOut } from '../routes/useUnsavedChanges';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, User } from 'lucide-react';
import { Sidebar } from '../components/navigation/Sidebar';
import { IconButton } from '../components/ui/IconButton';
import { useAuthStore } from '../store/useAuthStore';

function MobileDrawer({ onDismiss, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const resize = () => { if (desktop.matches) onDismiss(false); };
    desktop.addEventListener('change', resize);
    dialog.showModal();
    return () => {
      desktop.removeEventListener('change', resize);
      dialog.close();
    };
  }, [onDismiss]);

  return (
    <dialog ref={ref} aria-label="Application navigation"
      className="mobile-drawer"
      onCancel={() => onDismiss(false)}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(false); }}>
      <IconButton className="absolute right-3 top-3" icon={X} label="Close navigation" onClick={() => onDismiss(false)} />
      {children}
    </dialog>
  );
}

export function AppLayout({ title = 'Dashboard', activeItem = 'dashboard', children }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const handleSelectItem = (item) => {
    if (item?.enabled && item.path) {
      navigate(item.path);
    }
    setMobileSidebarOpen(false);
  };

  const confirmSignOut = useConfirmSignOut();
  const handleLogout = async () => {
    if (!confirmSignOut()) return;
    setMobileSidebarOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-bg-primary text-text-primary">
      <SkipLink />
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeItem={activeItem}
          onSelectItem={handleSelectItem}
          onLogout={handleLogout}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <MobileDrawer onDismiss={setMobileSidebarOpen}>
          <Sidebar activeItem={activeItem} onSelectItem={handleSelectItem} onLogout={handleLogout} />
        </MobileDrawer>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border-primary bg-bg-primary px-3 py-3 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <div className="lg:hidden">
              <IconButton
                icon={Menu}
                aria-expanded={mobileSidebarOpen}
                aria-haspopup="dialog"
                label="Toggle application navigation"
                onClick={() => setMobileSidebarOpen((prev) => !prev)}
              />
            </div>
            <h1 id="page-title" className="font-display text-lg font-bold text-text-primary">{title}</h1>
          </div>

          <Link
            to="/app/profile"
            className="inline-flex min-h-11 min-w-11 shrink-0 justify-center sm:max-w-[35%] items-center gap-2 rounded-full border border-border-primary bg-surface-primary px-2 sm:px-3.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-accent-primary/60"
          >
            <User className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only sm:truncate">{user?.fullName || 'Account'}</span>
          </Link>
        </header>

        <main id="main-content" tabIndex={-1} aria-labelledby="page-title" className="mx-auto w-full max-w-container flex-1 px-3 py-5 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
