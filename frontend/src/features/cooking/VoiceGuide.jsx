import { useEffect, useState } from 'react';
import { VoiceCommands } from './VoiceCommands';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';

const control = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-primary px-3 text-sm font-semibold disabled:opacity-40';

export function VoiceGuide({ step, total, instruction, paused, failed, busy, act }) {
  const [speaking, setSpeaking] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [repeat, setRepeat] = useState(0);
  const [rate, setRate] = useState(1);
  const [error, setError] = useState(false);
  const synth = window.speechSynthesis;
  const supported = !!(synth?.speak && synth.cancel && window.SpeechSynthesisUtterance);
  const blocked = paused || failed;

  useEffect(() => {
    if (!supported || !enabled || blocked) return;
    let pending = true;
    function unavailable() {
      if (!pending) return;
      setError(true);
      setSpeaking(false);
      setEnabled(false);
    }
    try {
      const speech = new window.SpeechSynthesisUtterance('Step ' + step + ' of ' + total + '. ' + instruction);
      speech.lang = 'en';
      speech.rate = rate;
      speech.onstart = () => { if (pending) setSpeaking(true); };
      speech.onend = () => {
        if (pending) setSpeaking(false);
        pending = false;
      };
      speech.onerror = unavailable;
      synth.speak(speech);
    } catch {
      unavailable();
    }
    return () => {
      if (!pending) return;
      pending = false;
      setSpeaking(false);
      synth.cancel();
    };
  }, [blocked, enabled, instruction, rate, repeat, step, supported, synth, total]);

  const commands = act && <VoiceCommands step={step} total={total} paused={paused} failed={failed}
    busy={busy} speaking={speaking} act={act} repeat={supported ? () => {
      setError(false);
      setEnabled(true);
      setRepeat(value => value + 1);
    } : null} />;
  if (!supported) return <div className="mb-4 space-y-2 text-sm text-text-secondary">
    <p>Voice guidance is unavailable in this browser.</p>{commands}
  </div>;
  return <div className="mb-5 space-y-2">
    <div role="group" aria-label="Spoken instructions" className="flex flex-wrap items-center gap-2">
      <button className={control + ' aria-pressed:border-accent-primary aria-pressed:text-accent-primary'}
        aria-pressed={enabled} disabled={blocked && !enabled}
        onClick={() => { setError(false); setEnabled(!enabled); }}>
        {enabled ? <Volume2 size={17} /> : <VolumeX size={17} />}Voice guide
      </button>
      {enabled && <>
        <button disabled={blocked} className={control} onClick={() => setRepeat(value => value + 1)}>
          <RotateCcw size={16} />Repeat step
        </button>
        <label className="flex items-center gap-2 text-sm text-text-secondary">Speed
          <select className="min-h-11 rounded-xl bg-bg-primary px-2 text-text-primary" value={rate}
            onChange={event => setRate(Number(event.target.value))}>
            {[0.75, 1, 1.25, 1.5].map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
      </>}
    </div>
    {commands}
    {error && <p role="alert" className="text-sm text-amber-300">Could not read this step aloud. Check your device’s speech settings and try Voice guide again.</p>}
  </div>;
}
