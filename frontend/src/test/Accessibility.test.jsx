import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { ImageDropzone } from '../features/scanner/components/ImageDropzone';
import { RouteFocus } from '../routes/RouteFocus';
import { readFileSync } from 'node:fs';

afterEach(cleanup);

it('offers a single upload control with a format description', () => {
  const { container } = render(<ImageDropzone onFileSelected={vi.fn()} />);
  const trigger = screen.getByRole('button', { name: /browse files/i });
  expect(trigger).toHaveAccessibleDescription(/JPEG, PNG, or WebP/);
  const input = container.querySelector('input[type=file]');
  expect(trigger.contains(input)).toBe(false);
  expect(input).not.toBeVisible();
  const open = vi.spyOn(input, 'click');
  fireEvent.click(trigger);
  expect(open).toHaveBeenCalledOnce();
});

it('moves focus and updates the page title after navigation', async () => {
  render(<MemoryRouter>
    <RouteFocus />
    <Routes>
      <Route path="/" element={<Link to="/next">Continue</Link>} />
      <Route path="/next" element={<h1>Meal planner</h1>} />
    </Routes>
  </MemoryRouter>);
  fireEvent.click(screen.getByRole('link'));
  expect(await screen.findByRole('heading')).toHaveFocus();
  expect(document.title).toBe('Meal planner | FridgeChef AI');
});

function luminance(channels) {
  const [r, g, b] = channels.map(value => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it('maintains contrast for primary actions, feedback, secondary text and input borders', () => {
  const css = readFileSync('src/styles/index.css', 'utf8');
  const palette = Object.fromEntries([...css.matchAll(/--([\w-]+)-rgb: ([\d ]+);/g)]
    .map(([, name, rgb]) => [name, luminance(rgb.split(' ').map(Number))]));
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const border = css.match(/--control-border: #([\da-f]{6});/i)[1];
  const edge = luminance(border.match(/../g).map(hex => parseInt(hex, 16)));
  for (const surface of ['background-primary', 'background-secondary', 'surface-primary', 'surface-elevated']) {
    for (const text of ['text-primary', 'text-secondary', 'accent-primary', 'error', 'success', 'warning']) {
      expect(ratio(palette[text], palette[surface]), text + ' on ' + surface).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio(edge, palette[surface])).toBeGreaterThanOrEqual(3);
  }
  expect(ratio(palette['text-on-accent'], palette['accent-primary'])).toBeGreaterThanOrEqual(4.5);
});
