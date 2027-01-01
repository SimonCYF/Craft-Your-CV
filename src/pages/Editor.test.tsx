import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Editor from './Editor';
import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@/lib/toast';
import { blankResume, exampleResume } from '@/model/presets';
import { downloadResume } from '@/lib/files';
import type { PreviewHandle } from '@/components/Preview';
import type { StoredResume } from '@/model/types';

vi.mock('idb-keyval', () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
vi.mock('@/lib/files', async (orig) => ({ ...(await orig<typeof import('@/lib/files')>()), downloadResume: vi.fn() }));
/* The real preview, with its onPick captured and reveal watched */
const link = vi.hoisted(() => ({ pick: undefined as undefined | ((part: { section: string; entry?: number }) => void), reveal: vi.fn() }));
vi.mock('@/components/Preview', async (orig) => {
  const real = await orig<typeof import('@/components/Preview')>();
  const Preview = forwardRef<PreviewHandle, React.ComponentProps<typeof real.Preview>>((props, ref) => {
    const inner = useRef<PreviewHandle>(null);
    useEffect(() => { link.pick = props.onPick; });
    useImperativeHandle(ref, () => ({ print: () => inner.current?.print(), reveal: link.reveal }));
    return <real.Preview {...props} ref={inner} />;
  });
  return { ...real, Preview };
});
vi.mock('@/lib/fit', () => ({ fitToPages: vi.fn(async () => ({ ok: true, fit: 1 })) }));

/** Holds the resume in state the way App does, and exposes the latest value to the test. */
function Harness({ onState, initial, saveState = 'saved' }: { onState: (i: StoredResume) => void; initial: StoredResume; saveState?: 'saved' | 'saving' | 'failed' }) {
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

function setup(saveState: 'saved' | 'saving' | 'failed' = 'saved', resume = exampleResume('classic'), quickStep?: StoredResume['quickStep']) {
  const initial = { id: 'a1', name: 'My CV', updatedAt: 1, resume, quickStep };
  let latest: StoredResume = initial;
  render(<Harness initial={initial} saveState={saveState} onState={(i) => { latest = i; }} />);
  return { state: () => latest, user: userEvent.setup() };
}

describe('Editor', () => {
  it('takes a blank CV through the essentials with optional education and a direct PDF action', async () => {
    const { state, user } = setup('saved', blankResume('classic'), 'Your details');
    await user.type(screen.getByLabelText('Full name'), 'Jo Lim');
    await user.type(screen.getByLabelText('Email'), 'jo@example.com');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.type(screen.getByLabelText('Title'), 'Barista');
    await user.type(screen.getByLabelText('Bullet 1'), 'Trained new hires on opening procedures');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.type(screen.getByLabelText('Skills'), 'Training, Excel');
    expect(screen.getByRole('button', { name: 'Save as PDF' })).toBeInTheDocument();
    expect(state().quickStep).toBe('Skills');
    await vi.waitFor(() => expect(document.querySelector('iframe')?.getAttribute('srcdoc')).toContain('Trained new hires'));
    await user.click(screen.getByRole('button', { name: 'Open full editor' }));
    expect(state().resume.profile.fullName).toBe('Jo Lim');
    expect(screen.getByRole('tab', { name: 'Design' })).toBeInTheDocument();
  });
  it('renders the sample resume', () => {
    setup();
    expect(screen.getByLabelText('Name of this resume (only you see it)')).toHaveValue('My CV');
    expect(screen.getByRole('tab', { name: 'Design' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /^Your details/ })).toBeInTheDocument();
    expect(document.querySelector('iframe')!.getAttribute('srcdoc')).toContain('Alex Tan');
    expect(screen.getByRole('button', { name: /Download/ })).toBeInTheDocument();
    expect(screen.getByText('Saved in this browser')).toBeInTheDocument();
  });

  it('editing the name field updates the resume state and the preview document, with no dialog', async () => {
    const { state, user } = setup();
    const field = screen.getByLabelText('Full name');
    await user.clear(field);
    await user.type(field, 'Jo Lim');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(state().resume.profile.fullName).toBe('Jo Lim');
    const frame = document.querySelector('iframe')!;
    await vi.waitFor(() => expect(frame.getAttribute('srcdoc')).toContain('Jo Lim'));
    for (const label of ['Job title', 'Email', 'Phone (optional)', 'City, country']) expect(screen.getByLabelText(label)).toBeInTheDocument();
  });

  it('More options starts closed on empty fields and shows the Photo, Links and QR editors inline', async () => {
    const { user } = setup('saved', blankResume('classic'));
    const toggle = screen.getByRole('button', { name: 'More options' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Your picture')).toBeNull();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Your picture')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add link' })).toBeInTheDocument();
    expect(screen.getByLabelText('Web address the code opens')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('More options opens by itself when a hidden field has content', () => {
    const resume = blankResume('classic');
    resume.profile.footerNote = 'References on request';
    setup('saved', resume);
    expect(screen.getByRole('button', { name: 'More options' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Small text at the bottom (optional)')).toHaveValue('References on request');
  });

  it('picking an entry in the preview opens it and focuses its first field, even when its section is already open', async () => {
    const { state, user } = setup();
    const section = state().resume.sections.find((s) => s.type === 'timeline' && s.items.length > 1)!;
    if (section.type !== 'timeline') throw new Error('no timeline');
    link.reveal.mockClear();
    await user.click(screen.getByRole('tab', { name: 'Design' }));
    act(() => link.pick!({ section: section.id, entry: 1 }));
    expect(screen.getByRole('tab', { name: 'Content' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: new RegExp('^' + section.title) })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Title')).toHaveValue(section.items[1].title);
    expect(screen.getByLabelText('Title')).toHaveFocus();
    act(() => link.pick!({ section: section.id, entry: 0 }));
    expect(screen.getByLabelText('Title')).toHaveValue(section.items[0].title);
    expect(screen.getByLabelText('Title')).toHaveFocus();
    expect(link.reveal).not.toHaveBeenCalled();
    act(() => link.pick!({ section: 'details' }));
    expect(screen.getByLabelText('Full name')).toHaveFocus();
  });

  it('shows on the CV what is opened in the form, and not on page load', async () => {
    link.reveal.mockClear();
    const { state, user } = setup();
    const section = state().resume.sections.find((s) => s.type === 'timeline')!;
    if (section.type !== 'timeline') throw new Error('no timeline');
    expect(link.reveal).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: new RegExp('^' + section.title) }));
    expect(link.reveal).toHaveBeenLastCalledWith({ section: section.id });
    await user.click(screen.getByRole('button', { name: [section.items[0].title, section.items[0].org].join(', ') }));
    expect(link.reveal).toHaveBeenLastCalledWith({ section: section.id, entry: 0 });
  });

  it('the Next step button opens the row and focuses the empty field', async () => {
    const { user } = setup('saved', blankResume('classic'));
    await user.click(screen.getByRole('button', { name: /^Your details/ }));
    await user.click(screen.getByRole('button', { name: 'Open your details' }));
    expect(screen.getByLabelText('Full name')).toHaveFocus();
    await user.type(screen.getByLabelText('Full name'), 'Jo');
    await user.click(screen.getByRole('button', { name: 'Open your details' }));
    expect(screen.getByLabelText('Email')).toHaveFocus();
  });

  it('opens one section at a time and shows a status on each row', async () => {
    const { state, user } = setup();
    const [first, second] = state().resume.sections;
    const rowButton = (title: string) => screen.getByRole('button', { name: new RegExp('^' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) , expanded: undefined });
    const a = rowButton(first.title);
    const b = rowButton(second.title);
    expect(a).toHaveAttribute('aria-expanded', 'false');
    expect(a).toHaveTextContent(/Empty|\d+ (entry|entries|item|items|picture|pictures)|\S/);
    await user.click(a);
    expect(a).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('button', { name: 'Rename section' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Rename section' }));
    expect(screen.getByLabelText('Section title')).toHaveValue(first.title);
    await user.click(b);
    expect(a).toHaveAttribute('aria-expanded', 'false');
    expect(b).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('button', { name: 'Rename section' })).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows Empty for a new section with nothing in it', async () => {
    const { user } = setup('saved', blankResume('classic'));
    await user.click(screen.getByRole('button', { name: /Add section/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Co-curricular activities/ }));
    expect(screen.getByRole('button', { name: /^Co-curricular activities/ })).toHaveTextContent('Empty');
  });

  it('keeps the look controls on the Design tab', async () => {
    const { user } = setup();
    expect(screen.queryByText('Text size')).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Bold' })).toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Design' }));
    expect(screen.getByText('Text size')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Classic' })).toBeChecked();
    expect(screen.queryByRole('button', { name: /^Your details/ })).toBeNull();
    expect(screen.queryByLabelText('Main colour')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Or pick your own' }));
    expect(screen.getByLabelText('Main colour')).toBeInTheDocument();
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

  it('switches template from the Design tab', async () => {
    const { state, user } = setup();
    await user.click(screen.getByRole('tab', { name: 'Design' }));
    await user.click(screen.getByRole('radio', { name: 'Bold' }));
    expect(state().resume.style.template).toBe('bold');
  });

  describe('example text warning', () => {
    const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
      await user.click(screen.getByRole('button', { name: /Download/ }));
      await user.click(screen.getByRole('menuitem', { name }));
    };

    it('asks first when example text is left, and Download anyway proceeds', async () => {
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
      vi.mocked(downloadResume).mockClear();
      const { user } = setup();
      await pick(user, 'Download .html');
      await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(downloadResume).not.toHaveBeenCalled();
    });

    it('does not ask when nothing is left over', async () => {
      vi.mocked(downloadResume).mockClear();
      const { user } = setup('saved', blankResume('classic'));
      await pick(user, 'Download .html');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(downloadResume).toHaveBeenCalledTimes(1);
    });
  });
});
