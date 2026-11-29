import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Home from './Home';
import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@/lib/toast';
import { exampleResume } from '@/model/presets';
import type { StoredResume } from '@/model/types';

vi.mock('idb-keyval', () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));

const list: StoredResume[] = [
  { id: 'a', name: 'Backend CV', updatedAt: Date.UTC(2026, 0, 5), resume: exampleResume() },
  { id: 'b', name: 'Design CV', updatedAt: Date.UTC(2026, 1, 5), resume: exampleResume('bold') },
];

function setup(items: StoredResume[]) {
  const props = { onCreate: vi.fn(() => 'new'), onOpen: vi.fn(), onRemove: vi.fn(), onReview: vi.fn() };
  render(<I18nProvider><ToastProvider><Home list={items} {...props} /></ToastProvider></I18nProvider>);
  return { ...props, user: userEvent.setup() };
}

describe('Home', () => {
  it('shows how many resumes are saved', () => {
    setup(list);
    expect(screen.getByText('2 saved')).toBeInTheDocument();
  });

  it('lists the saved resumes under My resumes', async () => {
    const { user } = setup(list);
    await user.click(screen.getByRole('button', { name: /My resumes/ }));
    expect(await screen.findByText('Backend CV')).toBeInTheDocument();
    expect(screen.getByText('Design CV')).toBeInTheDocument();
  });

  it('opens a resume from the list', async () => {
    const { user, onOpen } = setup(list);
    await user.click(screen.getByRole('button', { name: /My resumes/ }));
    await screen.findByText('Design CV');
    await user.click(screen.getAllByRole('button', { name: 'Edit' })[1]);
    expect(onOpen).toHaveBeenCalledWith('b');
  });
});
