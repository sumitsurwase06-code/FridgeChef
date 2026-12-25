import { useEffect, useRef, useState } from 'react';
import { savePlanEntry } from '../../services/mealPlan';
import { meals } from '../nutrition/diary';
import { shift } from './calendar';

export function useMealMove(start, weekly, setPlan) {
  const [drag, setDrag] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const pointer = useRef(null);
  const container = useRef(null);
  const destinations = weekly ? Array.from({ length: 7 }, (_, i) => shift(start, i)) : meals;
  const field = weekly ? 'date' : 'meal';

  function cancel() {
    pointer.current = null;
    setDrag(null);
  }

  useEffect(() => {
    function escape(event) {
      if (event.key === 'Escape') cancel();
    }
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', cancel);
    };
  }, []);

  function hit(x, y) {
    return document.elementFromPoint(x, y)?.closest('[data-meal-drop]')?.dataset.mealDrop;
  }

  const scrolling = !!drag?.point;
  useEffect(() => {
    if (!scrolling) return;
    const timer = window.setInterval(() => {
      const p = pointer.current;
      if (!p) return;
      const speed = p.y < 60 ? -14 : p.y > window.innerHeight - 60 ? 14 : 0;
      if (!speed) return;
      window.scrollBy(0, speed);
      const target = hit(p.x, p.y);
      setDrag(prev => prev && { ...prev, target });
    }, 25);
    return () => window.clearInterval(timer);
  }, [scrolling]);

  async function drop(row, target) {
    cancel();
    if (busy || !destinations.includes(target) || target === row[field]) return;
    setBusy(true);
    setMessage('Moving ' + row.recipe.title + '…');
    try {
      const response = await savePlanEntry({ [field]: target }, row.id);
      const updated = response.data.data.entry;
      setPlan(plan => ({ ...plan, entries: plan.entries.map(item => item.id === row.id ? updated : item)
        .sort((a, b) => a.date.localeCompare(b.date) || meals.indexOf(a.meal) - meals.indexOf(b.meal)) }));
      setMessage(row.recipe.title + ' moved to ' + target + '.');
      window.requestAnimationFrame(() => container.current?.querySelector('[data-move-id="' + row.id + '"]')?.focus());
    } catch (err) {
      setMessage('');
      setError(err.status === 409 ? 'That recipe is already in this slot. The original meal is unchanged.'
        : err.status === 422 ? err.message : 'Could not confirm the move. Refresh your plan before trying again.');
    } finally {
      setBusy(false);
    }
  }

  function handle(row) {
    const origin = row[field];
    const active = drag?.row.id === row.id;
    return {
      'data-move-id': row.id,
      'aria-pressed': active,
      disabled: busy,
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0 || pointer.current) return;
        setError('');
        setMessage('');
        event.currentTarget.setPointerCapture(event.pointerId);
        pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      },
      onPointerMove(event) {
        const p = pointer.current;
        if (p?.id !== event.pointerId) return;
        const { clientX: x, clientY: y } = event;
        if (!p.moved && Math.hypot(p.x - x, p.y - y) < 6) return;
        pointer.current = { id: p.id, x, y, moved: true };
        setDrag({ row, point: { x, y }, target: hit(x, y) });
      },
      onPointerUp(event) {
        const p = pointer.current;
        if (p?.id !== event.pointerId) return;
        pointer.current = null;
        if (p.moved) drop(row, hit(event.clientX, event.clientY));
        else if (active) cancel();
        else setDrag({ row, target: origin });
      },
      onLostPointerCapture(event) {
        if (pointer.current?.id === event.pointerId) cancel();
      },
      onClick(event) {
        if (event.detail !== 0) return;
        if (active) drop(row, drag.target);
        else {
          setError('');
          setMessage('');
          setDrag({ row, target: origin });
        }
      },
      onKeyDown(event) {
        if (!active || drag.point || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
        const target = destinations[destinations.indexOf(drag.target) + delta];
        if (target) {
          setDrag({ row, target });
          container.current?.querySelector('[data-meal-drop="' + target + '"]')?.scrollIntoView({ block: 'nearest' });
        }
      },
    };
  }
  return { drag, handle, busy, message, error, drop, cancel, container, destinations, field };
}
