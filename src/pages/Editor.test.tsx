import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Editor from './Editor';
import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@/lib/toast';
import { blankResume, exampleResume } from '@/model/presets';
import { downloadResume } from '@/lib/files';
import type { StoredResume } from '@/model/types';

vi.mock('idb-keyval', () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
vi.mock('@/lib/files', async (orig) => ({ ...(await orig<typeof import('@/lib/files')>()), downloadResume: vi.fn() }));
vi.mock('@/lib/fit', () => ({ fitToPages: vi.fn(async () => ({ ok: true, fit: 1 })) }));

let start: () => StoredResume['resume'] = () => exampleResume('classic');
const initial = (): StoredResume => ({ id: 'a1', name: 'My CV', updatedAt: 1, resume: start() });

/** Holds the resume in state the way App does, and exposes the latest value to the test. */
function Harness({ onState, saveState = 'saved' }: { onState: (i: StoredResume) => void; saveState?: 'saved' | 'saving' | 'failed' }) {
  const [item, setItem] = useState(initial);
  onState(item);
  return (
    <I18nProvider>
      <ToastProvider>
        <Editor item={item} saveState={saveState} onChange={(p) => setItem((i) => ({ ...i, ...p }))} onBack={() => {}} onReview={() => {}} />
      </ToastProvider>
    </I18nProvider>
  );
}

function setup(saveState: 'saved' | 'saving' | 'failed' = 'saved') {
  let latest = initial();
  render(<Harness saveState={saveState} onState={(i) => { latest = i; }} />);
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

  it('shows the save status without an alert when all is well', () => {
    setup();
    expect(screen.getByText('Saved in this browser').closest('p')).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('warns with an alert that tells you to download a copy', () => {
    setup('failed');
    expect(screen.getByRole('alert')).toHaveTextContent(/Download a copy/i);
  });

  it('removes a section at once and Undo puts it back in the same place', async () => {
    const { state, user } = setup();
    const before = state().resume.sections.map((s) => s.id);
    const target = state().resume.sections[1];
    await user.click(screen.getByRole('button', { name: `Remove ${target.title} section` }));
    expect(state().resume.sections.map((s) => s.id)).toEqual(before.filter((id) => id !== target.id));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(state().resume.sections.map((s) => s.id)).toEqual(before);
  });

  it('groups the formats in a Download menu', async () => {
    const { user } = setup();
    const button = screen.getByRole('button', { name: /Download/ });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Save as PDF' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Download .html' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens Design by default, remembers a choice, and switches template from above the preview', async () => {
    localStorage.clear();
    const { state, user } = setup();
    const design = screen.getByRole('button', { name: /^Design/ });
    expect(design).toHaveAttribute('aria-expanded', 'true');
    await user.click(design);
    expect(localStorage.getItem('cyv.designOpen')).toBe('0');
    await user.click(screen.getByRole('radio', { name: 'Bold' }));
    expect(state().resume.style.template).toBe('bold');
  });

  describe('example text warning', () => {
    const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
      await user.click(screen.getByRole('button', { name: /Download/ }));
      await user.click(screen.getByRole('menuitem', { name }));
    };

    it('asks first when example text is left, and Download anyway proceeds', async () => {
      start = () => exampleResume('classic');
      vi.mocked(downloadResume).mockClear();
      const { user } = setup();
      await pick(user, 'Download .html');
      const dialog = await screen.findByRole('dialog', { name: 'Example text is still in your CV' });
      expect(within(dialog).getByText(/^This is example text/)).toBeInTheDocument();
      expect(within(dialog).getByText(/^\+\d+ more$/)).toBeInTheDocument();
      expect(downloadResume).not.toHaveBeenCalled();
      await user.click(within(dialog).getByRole('button', { name: 'Download anyway' }));
      expect(downloadResume).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('Keep editing closes it without downloading', async () => {
      start = () => exampleResume('classic');
      vi.mocked(downloadResume).mockClear();
      const { user } = setup();
      await pick(user, 'Download .html');
      await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(downloadResume).not.toHaveBeenCalled();
    });

    it('does not ask when nothing is left over', async () => {
      start = () => blankResume('classic');
      vi.mocked(downloadResume).mockClear();
      const { user } = setup();
      await pick(user, 'Download .html');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(downloadResume).toHaveBeenCalledTimes(1);
    });
  });
});
