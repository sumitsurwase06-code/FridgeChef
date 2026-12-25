import { LoadingState, LoadError } from '../../components/common/RequestState';
import { useEffect, useState } from 'react';
import { Pencil, Pin, Trash2 } from 'lucide-react';
import { deleteChat, listChats, openChat, pinChat, renameChat } from '../../services/chef';

export default function ChatHistory({ current, onChange, onClose }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    setData(null);
    setError('');
    listChats(page, controller.signal, search).then(result => {
      if (controller.signal.aborted) return;
      if (!result.conversations.length && page > 1) setPage(page - 1);
      else setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load chats.');
    });
    return () => controller.abort();
  }, [page, refresh, search]);

  async function action(operation) {
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch {
      setError('Could not update or open this chat. Refresh and try again.');
    } finally {
      setBusy(false);
    }
  }

  function rename(chat) {
    const title = window.prompt('Chat title (up to 80 characters)', chat.title)?.trim();
    if (title === undefined || title === chat.title) return;
    if (!title || title.length > 80) return setError('Enter a title of 1 to 80 characters.');
    action(async () => {
      const updated = await renameChat(chat.id, title);
      if (current?.id === chat.id) onChange(updated);
      setPage(1);
      setRefresh(n => n + 1);
    });
  }

  function remove(chat) {
    if (!window.confirm('Permanently delete "' + chat.title + '" and all its messages?')) return;
    action(async () => {
      await deleteChat(chat.id);
      if (current?.id === chat.id) onChange(null);
      setRefresh(n => n + 1);
    });
  }

  return <fieldset disabled={busy} className="mx-auto max-w-3xl space-y-3 disabled:opacity-60">
    <div className="flex justify-between py-3">
      <h2 className="text-xl font-bold">Saved chats</h2>
      <button className="text-accent-primary" onClick={onClose}>Back to chat</button>
    </div>
    <input type="search" aria-label="Search chats" placeholder="Search titles and messages" maxLength={80}
      className="w-full rounded-xl border border-border-primary bg-bg-secondary p-3" value={search}
      onChange={event => { setPage(1); setSearch(event.target.value); }} />
    {error && !data && <LoadError message={error} label="Refresh" retry={() => setRefresh(n => n + 1)} />}
    {error && data && <p role="alert">{error} <button className="text-accent-primary" onClick={() => setRefresh(n => n + 1)}>Refresh</button></p>}
    {!data && !error && <LoadingState label="Loading chats..." />}
    {data?.conversations.length === 0 && <p>{search ? 'No matching chats.' : 'Your chats will appear here after the first reply.'}</p>}
    {data?.conversations.map(chat => <div key={chat.id} className="flex items-center ui-card px-2">
      <button className="min-w-0 flex-1 p-3 text-left hover:text-accent-primary" onClick={() => action(async () => {
        onChange(await openChat(chat.id));
        onClose();
      })}>
        <span className="block truncate font-semibold">{chat.title}</span>
        <span className="text-xs text-text-secondary">{new Date(chat.updatedAt).toLocaleString()}</span>
      </button>
      <button className="p-2 aria-pressed:text-accent-primary" aria-pressed={!!chat.pinned}
        aria-label={(chat.pinned ? 'Unpin ' : 'Pin ') + chat.title} onClick={() => action(async () => {
          await pinChat(chat.id, !chat.pinned);
          setPage(1);
          setRefresh(n => n + 1);
        })}><Pin size={18} /></button>
      <button className="p-3 hover:text-accent-primary" aria-label={'Rename ' + chat.title} onClick={() => rename(chat)}><Pencil size={18} /></button>
      <button className="p-3 hover:text-red-400" aria-label={'Delete ' + chat.title} onClick={() => remove(chat)}><Trash2 size={18} /></button>
    </div>)}
    {data && <div className="flex justify-between text-accent-primary">
      {page > 1 && <button onClick={() => setPage(page - 1)}>Newer chats</button>}
      {data.more && <button onClick={() => setPage(page + 1)}>Older chats</button>}
    </div>}
  </fieldset>;
}
