import { useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../store/useAuthStore';

import { Drafts, discardMessage } from './useUnsavedChanges';

export function NavigationGuard({ children }) {
  const [drafts] = useState(() => new Set());
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    currentLocation.pathname !== nextLocation.pathname &&
    useAuthStore.getState().isAuthenticated && drafts.size > 0
  );
  return (
    <Drafts.Provider value={drafts}>
      {children}
      <Modal isOpen={blocker.state === 'blocked'} title={discardMessage} onClose={blocker.reset}>
        <p className="text-sm text-text-secondary">Leaving this page will remove your edits.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={blocker.reset}>Keep editing</Button>
          <Button variant="danger" onClick={blocker.proceed}>Discard changes</Button>
        </div>
      </Modal>
    </Drafts.Provider>
  );
}

