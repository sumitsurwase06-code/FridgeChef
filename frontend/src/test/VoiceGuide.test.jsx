import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoiceGuide } from '../features/cooking/VoiceGuide';

const props = { step: 1, total: 2, instruction: 'Wash rice.', paused: false, failed: false };
function setup() {
  const synth = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    constructor(text) { this.text = text; }
  });
  return synth;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('reads only after opt-in, cancels obsolete speech and ignores unrelated updates', () => {
  const synth = setup();
  const view = render(<VoiceGuide {...props} />);
  expect(synth.speak).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Voice guide'));
  const first = synth.speak.mock.calls[0][0];
  expect(first.text).toBe('Step 1 of 2. Wash rice.');
  view.rerender(<VoiceGuide {...props} />);
  expect(synth.speak).toHaveBeenCalledTimes(1);
  const next = { ...props, step: 2, instruction: 'Serve.' };
  view.rerender(<VoiceGuide {...next} />);
  expect(synth.cancel).toHaveBeenCalledOnce();
  act(() => first.onerror());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(synth.speak.mock.lastCall[0].text).toBe('Step 2 of 2. Serve.');
  view.rerender(<VoiceGuide {...next} paused />);
  expect(synth.cancel).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Repeat step')).toBeDisabled();
  view.rerender(<VoiceGuide {...next} />);
  expect(synth.speak).toHaveBeenCalledTimes(3);
  fireEvent.change(screen.getByLabelText('Speed'), { target: { value: '0.75' } });
  expect(synth.speak.mock.lastCall[0].rate).toBe(0.75);
  fireEvent.click(screen.getByText('Repeat step'));
  expect(synth.speak).toHaveBeenCalledTimes(5);
  view.unmount();
  expect(synth.cancel).toHaveBeenCalledTimes(5);
});

it('handles unavailable speech and permits recovery from playback errors', () => {
  vi.stubGlobal('speechSynthesis', undefined);
  const view = render(<VoiceGuide {...props} />);
  expect(screen.getByText(/unavailable/)).toBeVisible();
  const synth = setup();
  view.rerender(<VoiceGuide {...props} />);
  fireEvent.click(screen.getByText('Voice guide'));
  act(() => synth.speak.mock.lastCall[0].onerror());
  expect(screen.getByRole('alert')).toBeVisible();
  fireEvent.click(screen.getByText('Voice guide'));
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(screen.getByText('Voice guide'));
  expect(screen.getByText('Voice guide')).toHaveAttribute('aria-pressed', 'false');
});
