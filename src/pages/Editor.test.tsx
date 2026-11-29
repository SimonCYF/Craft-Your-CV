import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Editor from './Editor';
import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@/lib/toast';
import { exampleResume } from '@/model/presets';
import type { StoredResume } from '@/model/types';

vi.mock('idb-keyval', () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
vi.mock('@/lib/fit', () => ({ fitToPages: vi.fn(async () => ({ ok: true, fit: 1 })) }));

const initial = (): StoredResume => ({ id: 'a1', name: 'My CV', updatedAt: 1, resume: exampleResume('classic') });

/** Holds the resume in state the way App does, and exposes the latest value to the test. */
function Harness({ onState }: { onState: (i: StoredResume) => void }) {
  const [item, setItem] = useState(initial);
  onState(item);
  return (
    <I18nProvider>
      <ToastProvider>
        <Editor item={item} saveState="saved" onChange={(p) => setItem((i) => ({ ...i, ...p }))} onBack={() => {}} onReview={() => {}} />
      </ToastProvider>
    </I18nProvider>
  );
}

function setup() {
  let latest = initial();
  render(<Harness onState={(i) => { latest = i; }} />);
  return { state: () => latest, user: userEvent.setup() };
}

describe('Editor', () => {
  it('renders the sample resume', () => {
    setup();
    expect(screen.getByLabelText('Name of this resume (only you see it)')).toHaveValue('My CV');
    expect(screen.getByText('Design')).toBeInTheDocument();
    expect(screen.getByText('Your details')).toBeInTheDocument();
    expect(document.querySelector('iframe')!.getAttribute('srcdoc')).toContain('Alex Tan');
    expect(screen.getByRole('button', { name: /Download/ })).toBeInTheDocument();
    expect(screen.getByText('Saved in this browser')).toBeInTheDocument();
  });

  it('editing the name field updates the resume state and the preview document', async () => {
    const { state, user } = setup();
    await user.click(screen.getByRole('button', { name: /Your details/ }));
    const row = screen.getByText('Name and contact').closest('div.flex') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const field = await screen.findByLabelText('Full name');
    await user.clear(field);
    await user.type(field, 'Jo Lim');
    expect(state().resume.profile.fullName).toBe('Jo Lim');
    const frame = document.querySelector('iframe')!;
    await vi.waitFor(() => expect(frame.getAttribute('srcdoc')).toContain('Jo Lim'));
  });

  it('renaming the resume goes through onChange', async () => {
    const { state, user } = setup();
    const name = screen.getByLabelText('Name of this resume (only you see it)');
    await user.clear(name);
    await user.type(name, 'Renamed');
    expect(state().name).toBe('Renamed');
  });

  it('adds a ready-made section', async () => {
    const { state, user } = setup();
    const before = state().resume.sections.length;
    await user.click(screen.getByRole('button', { name: /Add section/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Co-curricular activities/ }));
    const sections = state().resume.sections;
    expect(sections).toHaveLength(before + 1);
    expect(sections.at(-1)).toMatchObject({ type: 'timeline', title: 'Co-curricular activities' });
  });
});
