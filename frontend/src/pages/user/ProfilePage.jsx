import { useUnsavedChanges } from '../../routes/useUnsavedChanges';
import { Card } from '../../components/ui/Card';
import { useState } from 'react';
import { Save } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Toast } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/useAuthStore';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [nameError, setNameError] = useState('');
  const [toast, setToast] = useState({ message: '', type: 'info' });

  useUnsavedChanges(fullName.trim() !== (user?.fullName || ''));

  const handleSave = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setNameError('');

    const trimmed = fullName.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      e.currentTarget.querySelector('input')?.focus();
      setNameError('Full name must be between 2 and 100 characters.');
      return;
    }

    try {
      await updateProfile({ fullName: trimmed });
      setToast({ message: 'Profile updated successfully.', type: 'success' });
    } catch (err) {
      setToast({
        message: err?.message || 'Unable to update profile.',
        type: 'error',
      });
    }
  };

  return (
    <AppLayout title="Profile" activeItem="profile">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card as="section" className="p-6 sm:p-8">
          <h2 className="font-display text-xl font-extrabold text-text-primary">
            Personal Information
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Manage your display name and review your registered account details.
          </p>

          <form onSubmit={handleSave} noValidate className="mt-6 space-y-5">
            <Input
              id="profile-full-name"
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={nameError}
              maxLength={100}
              disabled={isLoading}
              required
            />

            <Input
              id="profile-email"
              label="Registered Email"
              value={user?.email || ''}
              helperText="Email changes require verification and are not enabled in this phase."
              disabled
              readOnly
            />

            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-primary bg-surface-primary p-4 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs uppercase tracking-wider text-text-secondary">
                  Account Role
                </span>
                <p className="mt-1 font-semibold capitalize text-accent-primary">
                  {user?.role}
                </p>
              </div>
              <div>
                <span className="text-xs uppercase tracking-wider text-text-secondary">
                  Account Status
                </span>
                <p className="mt-1 font-semibold capitalize text-success">
                  {user?.status}
                </p>
              </div>
            </div>

            <Button type="submit" variant="primary" icon={Save} disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save Profile'}
            </Button>
          </form>
        </Card>
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        onDismiss={() => setToast({ message: '', type: 'info' })}
      />
    </AppLayout>
  );
}
