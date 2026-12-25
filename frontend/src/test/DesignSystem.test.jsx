import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';

afterEach(cleanup);

it('links field feedback to distinct labelled controls', () => {
  render(<>
    <Input label="Name" helperText="Full name" />
    <PasswordInput label="Secret" error="Too short" />
    <Select label="Unit" error="Choose a unit" />
  </>);
  for (const [label, message] of [['Name', 'Full name'], ['Secret', 'Too short'], ['Unit', 'Choose a unit']]) {
    const control = screen.getByLabelText(label);
    expect(control.getAttribute('aria-describedby')).toBe(screen.getByText(message).id);
    expect(control.getAttribute('aria-invalid')).toBe(label === 'Name' ? null : 'true');
  }
});

it('preserves card semantics and prevents accidental submissions', () => {
  render(<Card as="article"><Button variant="danger">Remove</Button></Card>);
  const button = screen.getByRole('button');
  expect(screen.getByRole('article').contains(button)).toBe(true);
  expect(button.type).toBe('button');
  expect(button.classList.contains('ui-danger')).toBe(true);
});

it('opens a named native dialog and delegates cancellation to the parent', () => {
  const close = vi.fn();
  const { rerender } = render(<Modal title="Details" isOpen onClose={close} />);
  const dialog = screen.getByRole('dialog', { name: 'Details' });
  fireEvent(dialog, new window.Event('cancel', { cancelable: true }));
  expect(close).toHaveBeenCalledOnce();
  rerender(<Modal title="Details" isOpen={false} />);
  expect(dialog.open).toBe(false);
});
