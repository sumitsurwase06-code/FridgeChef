import { LoadingState, LoadError } from '../components/common/RequestState';
import { AdminSystem } from './AdminSystem';
import { AdminReviews } from './AdminReviews';
import { AdminAI } from './AdminAI';
import { AdminNutrition } from './AdminNutrition';
import { AdminIngredients } from './AdminIngredients';
import { AdminRecipes } from './AdminRecipes';
import { AdminUsers } from './AdminUsers';
import { AdminOverview } from './AdminOverview';
import { useEffect, useState } from 'react';
import { AdminActivity } from './AdminActivity';
import { AdminFeedback } from './TesterFeedback';
import { AppLayout } from '../layouts/AppLayout';
import { apiClient } from '../services/apiClient';
import { useAuthStore } from '../store/useAuthStore';

const sections = [
  ['Overview', AdminOverview], ['User management', AdminUsers], ['Recipe management', AdminRecipes],
  ['Ingredient management', AdminIngredients], ['Nutrition management', AdminNutrition],
  ['AI monitoring', AdminAI], ['Review moderation', AdminReviews], ['System monitoring', AdminSystem],
  ['Tester feedback', AdminFeedback],
];

function AccessPanel() {
  const [section, setSection] = useState(0);
  const [, Panel] = sections[section];
  const [owner, setOwner] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [access, setAccess] = useState('loading');
  useEffect(() => {
    const controller = new window.AbortController();
    apiClient.get('/admin/access', { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setOwner(data.data.permissions.includes('roles:manage'));
      setAccess(data.data.permissions.includes('activity:read') ? 'ready' : 'denied');
    }).catch(err => {
      if (!controller.signal.aborted) setAccess(err.status === 403 ? 'denied' : 'failed');
    });
    return () => controller.abort();
  }, [attempt]);

  if (access === 'loading') return <LoadingState label="Verifying administrator access..." />;
  if (access === 'denied') return <p role="alert">Administrator access required.</p>;
  if (access === 'failed') return <LoadError message="We could not verify your access." label="Retry access check" retry={() => {
    setAccess('loading'); setAttempt(n => n + 1);
  }} />;
  return <div className="mx-auto max-w-6xl space-y-6">
    <nav aria-label="Administration sections" className="flex flex-wrap gap-2">
      <select className="ui-field sm:hidden" aria-label="Admin section" value={section} onChange={event => setSection(Number(event.target.value))}>
        {sections.map(([label], i) => <option key={label} value={i}>{label}</option>)}
      </select>
      {sections.map(([label], i) => <button key={label} aria-pressed={section === i}
        className="hidden sm:block rounded-xl px-4 py-3 text-sm font-bold aria-pressed:bg-accent-primary aria-pressed:text-black"
        onClick={() => setSection(i)}>{label}</button>)}
    </nav>
    <Panel owner={owner} setAccess={setAccess} />
    {section === 0 && <AdminActivity setAccess={setAccess} />}
  </div>;
}

export default function AdminPage() {
  const id = useAuthStore(state => state.user?.id);
  return <AppLayout title="Administration" activeItem="admin"><AccessPanel key={id} /></AppLayout>;
}
