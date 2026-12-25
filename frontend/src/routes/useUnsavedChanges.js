import { createContext, useContext, useLayoutEffect, useState } from 'react';

export const Drafts = createContext(null);
export const discardMessage = 'Discard your unsaved changes?';

// Register only the presence of edits, never field values or passwords.
export function useUnsavedChanges(dirty) {
  const drafts = useContext(Drafts);
  useLayoutEffect(() => {
    if (!dirty) return undefined;
    const warn = event => {
      event.preventDefault();
      event.returnValue = true;
    };
    drafts?.add(warn);
    window.addEventListener('beforeunload', warn);
    return () => {
      drafts?.delete(warn);
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty, drafts]);
}

export function useConfirmSignOut() {
  const drafts = useContext(Drafts);
  return () => !drafts?.size || window.confirm('Sign out and discard your unsaved changes?');
}

export function useEditorClose(dialog, close, changed = false) {
  const [dirty, setDirty] = useState(false);
  useLayoutEffect(() => {
    const form = dialog.current.querySelector('form');
    const snapshot = () => JSON.stringify([...new window.FormData(form)]);
    const initial = snapshot();
    const compare = () => setDirty(snapshot() !== initial);
    form.addEventListener('input', compare);
    form.addEventListener('change', compare);
    return () => {
      form.removeEventListener('input', compare);
      form.removeEventListener('change', compare);
    };
  }, [dialog]);
  useUnsavedChanges(dirty || changed);
  return () => {
    if (!(dirty || changed) || window.confirm(discardMessage)) close();
  };
}
