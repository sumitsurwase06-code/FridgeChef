import { LoadingState, LoadError } from '../../components/common/RequestState';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChefHat, Clock, Pause, Play, Users } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { CompletionMeal } from '../../features/cooking/CompletionMeal';
import { PantryReview } from '../../features/cooking/PantryReview';
import { Substitutions } from '../../features/cooking/Substitutions';
import { VoiceGuide } from '../../features/cooking/VoiceGuide';
import { CookingTimers } from '../../features/cooking/CookingTimers';
import { RecipePhoto } from '../../features/recipes/RecipePhoto';
import { changeCooking, loadCooking } from '../../services/cooking';

const card = 'min-w-0 ui-card p-5 sm:p-7';
const button = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 font-semibold disabled:opacity-40';
const primary = button + ' bg-accent-primary text-black hover:brightness-110';
const secondary = button + ' border border-border-primary hover:bg-white/5';

function Elapsed({ seconds, running }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const timer = window.setInterval(() => setExtra(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const value = seconds + extra;
  return <span className="inline-flex items-center gap-1 tabular-nums"><Clock size={16} />
    {Math.floor(value / 60)}:{String(value % 60).padStart(2, '0')} elapsed
  </span>;
}

function Guide({ initial, reload }) {
  const navigate = useNavigate();
  const [notice, setNotice] = useState('');
  const [offline, setOffline] = useState(!window.navigator.onLine);
  const [session, setSession] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const { state } = useLocation();
  const { title, servings, step, steps, ingredients, allergens, status } = session;
  const ai = session.source === 'ai';
  const paused = status === 'paused';
  const complete = status === 'completed';
  const ended = complete || status === 'cancelled';
  const last = step === steps.length;
  useEffect(() => {
    if (ended) return;
    let controller;
    function disconnected() {
      controller?.abort();
      setOffline(true);
    }
    function refresh() {
      if (busy || window.document.hidden || !window.navigator.onLine) return;
      controller?.abort();
      controller = new window.AbortController();
      const { signal } = controller;
      loadCooking(session.id, signal).then(saved => {
        if (signal.aborted) return;
        setOffline(false);
        setFailure('');
        setSession(saved);
        setNotice('Restored your latest saved progress.');
      }).catch(() => {
        if (!signal.aborted) setFailure('Could not verify your saved progress.');
      });
    }
    window.addEventListener('offline', disconnected);
    window.addEventListener('online', refresh);
    window.document.addEventListener('visibilitychange', refresh);
    if (offline && window.navigator.onLine) refresh();
    return () => {
      controller?.abort();
      window.removeEventListener('offline', disconnected);
      window.removeEventListener('online', refresh);
      window.document.removeEventListener('visibilitychange', refresh);
    };
  }, [session.id, ended, busy, offline]);
  const blocked = busy || offline || !!failure;
  async function act(action, fields) {
    if (action === 'complete' && session.timers?.length && !window.confirm('Finish cooking and clear all timers?')) return;
    if (blocked || (action === 'cancel' && !window.confirm('End this session without marking the recipe cooked?'))) return;
    setBusy(true);
    setNotice('');
    setFailure('');
    try {
      setSession(await changeCooking(session, action, fields));
      return true;
    } catch (err) {
      if (err.status === 0 || err.status >= 500) {
        try {
          const saved = await loadCooking(session.id);
          setSession(saved);
          setNotice(saved.version === session.version ? 'Change not saved. Please try again.' : 'Restored your latest saved progress.');
          return false;
        } catch {
          // Keep the last confirmed step until connectivity returns.
        }
      }
      setFailure(err.status === 409 ? 'Your session changed. Reload to see the latest step.' :
        'Could not confirm this change. Reload to check your progress.');
    } finally {
      setBusy(false);
    }
  }
  return <>
    {state?.existing && !ended && <p role="status" className="text-amber-300">You already have a session. Finish or cancel it before starting another recipe.</p>}
    <header className="flex items-center gap-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-2xl sm:size-28"><RecipePhoto thumbnail recipe={session} eager /></div>
      <div className="min-w-0">
        <h2 className="break-words font-display text-2xl font-bold sm:text-4xl">{title}</h2>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
          <span className="inline-flex items-center gap-1"><Users size={16} />{servings} {servings === 1 ? 'serving' : 'servings'}</span>
          <Elapsed key={session.version} seconds={session.elapsedSeconds} running={status === 'active'} />
        </div>
      </div>
    </header>
    {!ended && (offline || notice) && <p role="status" className="text-sm text-amber-200">
      {offline ? 'Offline. Showing your last saved step. Progress will refresh when you reconnect.' : notice}
    </p>}
    {ended ? <section className={card + ' space-y-4 text-center'}>
      <ChefHat className="mx-auto text-accent-primary" size={44} />
      <h3 role="status" className="text-2xl font-bold">{complete ? 'Cooking complete' : 'Session cancelled'}</h3>
      <p>{complete ? (ai ? 'Saved to AI Chef cooking history.' : 'Saved to your Cooked history.') : 'Your cooking history is unchanged.'}</p>
      {complete && (!ai || session.measured) && <CompletionMeal key={session.id} session={session} />}
      {complete && (!ai || session.measured) && <PantryReview key={session.id} id={session.id} />}
      <Link className={primary} to="/app/recipes">Explore recipes</Link>
    </section> : <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-4">
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-accent-primary">Step {step} of {steps.length}</h3>
            <button className={secondary} disabled={blocked} onClick={() => act(paused ? 'resume' : 'pause')}>
              {paused ? <Play size={16} /> : <Pause size={16} />}{paused ? 'Resume' : 'Pause'}
            </button>
          </div>
          <div className="mt-4 flex gap-1" aria-hidden="true">
            {steps.map((_, i) => <div key={i} className={'h-1.5 flex-1 rounded-full ' + (i < step ? 'bg-accent-primary' : 'bg-border-primary')} />)}
          </div>
          <div aria-live="polite" aria-atomic="true" className="break-words py-8 text-xl font-medium leading-relaxed sm:py-12 sm:text-3xl sm:leading-relaxed">
            <span className="sr-only">Step {step}. </span>{paused ? 'Cooking paused' : steps[step - 1]}
          </div>
          <VoiceGuide step={step} total={steps.length} instruction={steps[step - 1]} paused={paused}
            failed={offline || !!failure} busy={busy} act={act} />
          {failure && <p role="alert" className="mb-4 text-amber-300">{failure} <button className="underline" onClick={reload}>Reload session</button></p>}
          {!paused && <div className="grid grid-cols-2 gap-2 text-sm sm:text-base">
            <button className={secondary} aria-label="Previous step" disabled={blocked || step === 1} onClick={() => act('previous')}>
              <ArrowLeft size={17} />Previous
            </button>
            <button className={primary} disabled={blocked} onClick={() => act(last ? 'complete' : 'next')}>
              {last ? <>Finish <Check size={18} /></> : <>Next step <ArrowRight size={18} /></>}
            </button>
          </div>}
        </section>
        {!last && !paused && <p className="break-words px-2 text-sm leading-relaxed text-text-secondary"><strong>Up next</strong> · {steps[step]}</p>}
        <CookingTimers timers={session.timers ?? []} receivedAt={session.receivedAt} disabled={blocked} act={act} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button disabled={blocked} className={secondary} onClick={async () => {
            if (paused || await act('pause')) navigate('/app');
          }}>{paused ? 'Return to dashboard' : 'Pause & exit'}</button>
          <button disabled={blocked} className="p-2 text-sm text-red-300" onClick={() => act('cancel')}>Cancel session</button>
        </div>
        {!!session.timers?.length && <p className="text-sm text-text-secondary">Timers continue while paused. Alerts require this page to stay open.</p>}
      </div>
      <aside className={card}>
        <h3 className="text-lg font-bold">Ingredients</h3>
        {ai ? <div className="my-3 space-y-2 break-words text-sm">
          <p className="text-amber-200">AI Chef recipe. Check ingredients and allergens before cooking.</p>
          <p>{session.notes}</p>
        </div> : <>
        <p className="my-3 break-words text-sm text-amber-200">Allergens · {allergens.join(', ') || 'None listed'}</p>
        <Substitutions id={session.id} ingredients={ingredients} />
        </>}
        <ul className="divide-y divide-border-primary text-sm">
          {ingredients.map((row, i) => <li key={i} className="flex justify-between gap-2 py-3">
            <span className="min-w-0 break-words">{row.name}{row.optional && ' (optional)'}
              {row.notes && <small className="block text-text-secondary">{row.notes}</small>}
            </span>
            <strong className="min-w-0 break-words text-right">{ai ? row.amount : Number(row.quantity.toPrecision(5)) + ' ' + row.unit}</strong>
          </li>)}
        </ul>
      </aside>
    </div>}
  </>;
}

export default function CookingPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const navigate = useNavigate();
  useEffect(() => {
    const controller = new window.AbortController();
    loadCooking(id, controller.signal).then(session => {
      if (controller.signal.aborted) return;
      if (!id && session) navigate('/app/cooking/' + session.id, { replace: true, state });
      else setResult({ id, session });
    }).catch(() => { if (!controller.signal.aborted) setResult({ id, failed: true }); });
    return () => controller.abort();
  }, [id, attempt, navigate, state]);
  function reload() {
    setResult(null);
    setAttempt(value => value + 1);
  }
  return <AppLayout title="Guided Cooking" activeItem="recipes">
    <div className="mx-auto max-w-5xl space-y-5">
      <Link to="/app/recipes" className="inline-flex min-h-11 items-center gap-2 text-sm text-accent-primary"><ArrowLeft size={16} />Back to recipes</Link>
      {!result || result.id !== id ? <LoadingState label="Loading session…" /> :
        result.failed ? <LoadError message="Could not load this session." retry={reload} /> :
          result.session ? <Guide initial={result.session} reload={reload} /> :
            <section className={card}><h2 className="mb-2 text-xl font-bold">No cooking session in progress</h2>
              <p>Open a recipe and choose Start cooking to begin.</p></section>}
    </div>
  </AppLayout>;
}
