import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Start from './Start';
import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@/lib/toast';
import { exampleResume } from '@/model/presets';
import type { Resume } from '@/model/types';

vi.mock('idb-keyval', () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
const aiParse = vi.fn();
vi.mock('@/review/ai', () => ({ aiAvailable: true, aiParse: (...a: unknown[]) => aiParse(...a) }));

const CV = `Jane Doe
jane@example.com

Experience
Support Analyst, Acme Pte Ltd   Jan 2020 - Present
- Answered 40 tickets a day`;

function setup() {
  const onCreate = vi.fn<(r: Resume, n: string) => string>(() => 'new');
  render(
    <I18nProvider>
      <ToastProvider>
        <Start onCreate={onCreate} />
      </ToastProvider>
    </I18nProvider>,
  );
  return { onCreate, user: userEvent.setup() };
}

const openPaste = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Paste text' }));

beforeEach(() => {
  aiParse.mockReset();
  aiParse.mockResolvedValue(null);
  localStorage.clear();
});

describe('Start', () => {
  it('shows the three ways to begin and the example link', async () => {
    const { user } = setup();
    expect(screen.getByRole('heading', { name: 'Upload my old CV' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Paste my details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Start from scratch' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See an example' })).toBeInTheDocument();
    expect(screen.getAllByText(/sent to our server, then to Anthropic/)).toHaveLength(1);
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    await openPaste(user);
    for (const name of ['Choose a file', 'Fill in my CV'])
      expect(screen.getByRole('button', { name })).toHaveAccessibleDescription(/Anthropic/);
  });

  it('starts from scratch with a blank Classic resume', async () => {
    const { user, onCreate } = setup();
    await user.click(screen.getAllByRole('button', { name: 'Start from scratch' })[0]);
    const made = onCreate.mock.calls[0][0];
    expect(made.style.template).toBe('classic');
    expect(made.profile.fullName).toBe('');
  });

  it('reads pasted text with the AI reader, normalises it and opens the editor', async () => {
    aiParse.mockResolvedValue({
      fullName: 'Jane Doe',
      title: 'Analyst',
      sections: [{ kind: 'text', title: 'About', body: 'Hello' }],
    });
    const { user, onCreate } = setup();
    await openPaste(user);
    await user.type(screen.getByLabelText(/Paste your LinkedIn/), CV);
    await user.click(screen.getByRole('button', { name: 'Fill in my CV' }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    const [resume, name] = onCreate.mock.calls[0];
    expect(name).toBe('Jane Doe');
    expect(resume.version).toBe(2);
    expect(resume.style.template).toBe('classic');
    expect(resume.sections).toHaveLength(1);
    expect(
      await screen.findByText('We filled in what we found. Check each section.'),
    ).toBeInTheDocument();
  });

  it('"Read on this device only" never calls the AI and is remembered', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { user, onCreate } = setup();
    await user.click(screen.getByLabelText('Read on this device only (no AI)'));
    expect(localStorage.getItem('cyv-read-on-device')).toBe('1');
    expect(
      screen.getByText('Your CV is read on this device. Nothing is uploaded.'),
    ).toBeInTheDocument();
    await openPaste(user);
    await user.type(screen.getByLabelText(/Paste your LinkedIn/), CV);
    await user.click(screen.getByRole('button', { name: 'Fill in my CV' }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    expect(aiParse).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(onCreate.mock.calls[0][0].profile.fullName).toBe('Jane Doe');
    fetchSpy.mockRestore();
  });

  it('asks the AI by default', async () => {
    const { user, onCreate } = setup();
    await openPaste(user);
    await user.type(screen.getByLabelText(/Paste your LinkedIn/), CV);
    await user.click(screen.getByRole('button', { name: 'Fill in my CV' }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    expect(aiParse).toHaveBeenCalledTimes(1);
  });

  it('shows an error with Try again and Start from scratch when a file cannot be read', async () => {
    const { user, onCreate } = setup();
    const empty = new File(['hi'], 'old.txt', { type: 'text/plain' });
    await user.upload(screen.getByLabelText('Upload my old CV', { selector: 'input' }), empty);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('almost no text');
    expect(onCreate).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('almost no text');
    await user.click(
      within(screen.getByRole('alert')).getByRole('button', { name: 'Start from scratch' }),
    );
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('reads a file dropped anywhere on the screen', async () => {
    const { onCreate } = setup();
    const file = new File([JSON.stringify(exampleResume('bold'))], 'cv.json');
    const section = screen.getByRole('region', { name: 'Start your resume' });
    const notCancelled = fireEvent.drop(section, {
      dataTransfer: { files: [file], types: ['Files'] },
    });
    expect(notCancelled).toBe(false); // the browser must not open the file
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
  });

  it('opens a file downloaded from this app exactly, without the text reader', async () => {
    const saved = exampleResume('bold');
    const file = new File([JSON.stringify(saved)], 'cv.json', { type: 'application/json' });
    const { user, onCreate } = setup();
    await user.upload(screen.getByLabelText('Upload my old CV', { selector: 'input' }), file);
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    const [resume, name] = onCreate.mock.calls[0];
    expect(resume).toEqual(saved);
    expect(name).toBe(saved.profile.fullName);
    expect(aiParse).not.toHaveBeenCalled();
  });
});
