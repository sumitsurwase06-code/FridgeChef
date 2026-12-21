import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, User } from 'lucide-react';
import { Sidebar } from '../components/navigation/Sidebar';
import { IconButton } from '../components/ui/IconButton';
import { useAuthStore } from '../store/useAuthStore';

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

  const handleLogout = async () => {
    setMobileSidebarOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-bg-primary text-text-primary">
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
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-bg-primary/80 backdrop-blur-sm"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">
            <Sidebar
              activeItem={activeItem}
              onSelectItem={handleSelectItem}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border-primary bg-bg-primary px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <IconButton
                icon={mobileSidebarOpen ? X : Menu}
                label="Toggle application navigation"
                onClick={() => setMobileSidebarOpen((prev) => !prev)}
              />
            </div>
            <h1 className="font-display text-lg font-bold text-text-primary">{title}</h1>
          </div>

          <Link
            to="/app/profile"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-border-primary bg-surface-primary px-3.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-accent-primary/60"
          >
            <User className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>{user?.fullName || 'Account'}</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-container flex-1 px-5 py-8 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
