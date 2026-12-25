import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { chefHistory } from '../../services/cooking';

export function ChefHistory() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    setData(null);
    chefHistory(page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setData({ error: true });
    });
    return () => controller.abort();
  }, [page, attempt]);
  if (!data) return <p>Loading cooking history...</p>;
  if (data.error) return <button onClick={() => setAttempt(n => n + 1)}>Could not load history. Retry</button>;
  return <section className="space-y-3">
    {!data.items.length && <p>Completed AI Chef sessions will appear here.</p>}
    {data.items.map(row => <Link key={row._id} to={'/app/cooking/' + row._id}
      className="block break-words rounded-xl border border-border-primary p-4 hover:border-accent-primary">
      <strong>{row.title}</strong>
      <p className="text-sm text-text-secondary">{new Date(row.endedAt).toLocaleString()} | Serves {row.servings}</p>
    </Link>)}
    <div className="flex gap-4 text-accent-primary">
      {page > 1 && <button onClick={() => setPage(page - 1)}>Newer sessions</button>}
      {data.more && <button onClick={() => setPage(page + 1)}>Older sessions</button>}
    </div>
  </section>;
}
