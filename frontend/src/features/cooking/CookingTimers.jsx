import { useEffect, useRef, useState } from 'react';
import { Timer, Volume2, VolumeX } from 'lucide-react';

const field = 'ui-field mt-1';
const control = 'min-h-11 rounded-xl px-3 text-sm font-semibold hover:bg-white/5 disabled:opacity-40';

function display(seconds) {
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map(value => String(value).padStart(2, '0')).join(':');
}

function chime(context) {
  if (context?.state !== 'running') return;
  for (const delay of [0, 0.28, 0.56]) {
    const start = context.currentTime + delay;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.23);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.24);
  }
}

export function CookingTimers({ timers, receivedAt, disabled, act }) {
  const [now, setNow] = useState(Date.now);
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(false);
  const [error, setError] = useState('');
  const audio = useRef(null);
  const notified = useRef(new Set());
  const elapsed = Math.max(0, now - receivedAt);
  const rows = timers.map(timer => ({ ...timer, left: Math.max(0,
    Math.ceil((timer.remainingMs - (timer.paused ? 0 : elapsed)) / 1000)) }));
  const running = rows.some(row => !row.paused && row.left);
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 250);
    window.document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      window.document.removeEventListener('visibilitychange', tick);
    };
  }, [running]);
  useEffect(() => () => { audio.current?.close(); }, []);
  useEffect(() => {
    const done = new Set(rows.filter(row => !row.left).map(row => row.id));
    if (sound && [...done].some(id => !notified.current.has(id))) chime(audio.current);
    notified.current = done;
  }, [rows, sound]);

  async function toggleSound() {
    if (sound) return setSound(false);
    try {
      audio.current ??= new window.AudioContext();
      await audio.current.resume();
      setSound(true);
      chime(audio.current);
    } catch {
      setError('Sound unavailable. Watch for the on-screen alert.');
    }
  }

  async function start(event) {
    event.preventDefault();
    const form = new window.FormData(event.currentTarget);
    const label = form.get('label').trim();
    const seconds = Number(form.get('minutes')) * 60 + Number(form.get('seconds'));
    if (!label || !seconds || seconds > 86400) return setError('Enter a name and a duration from 1 second to 24 hours.');
    setError('');
    if (await act('timer-start', { label, seconds })) setOpen(false);
  }

  return <section className="ui-card p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-semibold"><Timer size={19} />Timers ({timers.length}/8)</h3>
      <button className={control + ' flex items-center gap-2'} aria-pressed={sound} onClick={toggleSound}>
        {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}Sound {sound ? 'on' : 'off'}
      </button>
    </div>
    <p className="mb-2 text-sm text-text-secondary">Timers keep running when cooking is paused. Keep this page open for alerts.</p>
    <fieldset disabled={disabled} className="min-w-0 divide-y divide-border-primary">
      {rows.map(row => {
        const update = action => act('timer-' + action, { timerId: row.id });
        return <div key={row.id} className="pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="min-w-0 break-words">{row.label}</strong>
            <span role="timer" aria-label={row.label} className="font-mono text-2xl font-bold text-accent-primary">{display(row.left)}</span>
          </div>
          {!row.left && <p role="alert" className="break-words font-bold text-emerald-300">{row.label} is ready</p>}
          <div className="flex flex-wrap">
            {!!row.left && <button className={control} aria-label={(row.paused ? 'Resume ' : 'Pause ') + row.label}
              onClick={() => update(row.paused ? 'resume' : 'pause')}>{row.paused ? 'Resume' : 'Pause'}</button>}
            <button className={control} aria-label={'Restart ' + row.label} onClick={() => update('restart')}>Restart</button>
            <button className={control + ' text-red-300'} aria-label={'Remove ' + row.label} onClick={() => update('remove')}>Remove</button>
          </div>
        </div>;
      })}
      {timers.length < 8 && <button className={control + ' w-full text-accent-primary'} aria-expanded={open}
        onClick={() => { setOpen(!open); setError(''); }}>{open ? 'Close timer form' : 'Add timer'}</button>}
    </fieldset>
    {open && <form onSubmit={start}>
      <fieldset disabled={disabled} className="grid min-w-0 grid-cols-2 gap-3 text-sm">
        <label className="col-span-2">Timer name<input className={field} name="label" placeholder="Simmer sauce" required maxLength={48} /></label>
        <label>Minutes<input className={field} type="number" name="minutes" min="0" max="1440" defaultValue="5" /></label>
        <label>Seconds<input className={field} type="number" name="seconds" min="0" max="59" defaultValue="0" /></label>
        <button className={control + ' col-span-2 bg-accent-primary text-black hover:bg-yellow-300'}>Start timer</button>
      </fieldset>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
