import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

function setup(items: StoredResume[], initialView?: 'templates') {
  const props = {
    onCreate: vi.fn(() => 'new'),
    onOpen: vi.fn(),
    onRemove: vi.fn(),
    onReview: vi.fn(),
  };
  const { unmount } = render(
    <I18nProvider>
      <ToastProvider>
        <Home list={items} initialView={initialView} {...props} />
      </ToastProvider>
    </I18nProvider>,
  );
  return { ...props, unmount, user: userEvent.setup() };
}

describe('Home', () => {
  it('opens Job Match for an advert on a tailored copy and preserves the current title', async () => {
    const { user, onCreate, onReview } = setup(list);
    await user.click(screen.getByRole('button', { name: /My resumes/ }));
    await user.click(screen.getAllByRole('button', { name: 'Tailor' })[0]);
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Which role is this version for?'), 'Data Analyst');
    const advert = 'Requirements:\n- Experience with SQL and Excel';
    await user.type(within(dialog).getByLabelText('Job advert (optional)'), advert);
    await user.click(within(dialog).getByRole('button', { name: 'Compare with job advert' }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ profile: expect.objectContaining({ title: list[0].resume.profile.title }) }),
      'Backend CV – Data Analyst', false, { masterId: 'a', target: 'Data Analyst', jobAdvert: advert },
    );
    expect(onReview).toHaveBeenCalledWith('new');
  });
  it('Craft my resume opens the Start screen, which starts blank by default', async () => {
    const { user, onCreate } = setup([]);
    await user.click(screen.getAllByRole('button', { name: 'Craft my resume' })[0]);
    expect(onCreate).not.toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: 'Upload my old CV' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Paste my details' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Start from scratch' })[0]);
    expect(onCreate).toHaveBeenCalledTimes(1);
    const made = (onCreate.mock.calls[0] as unknown[])[0] as { style: { template: string }; profile: { fullName: string; email: string } };
    expect(made.style.template).toBe('classic');
    expect(made.profile.fullName).toBe('');
    expect(made.profile.email).toBe('');
    await user.click(screen.getByRole('button', { name: 'See an example' }));
    const example = (onCreate.mock.calls[1] as unknown[])[0] as { profile: { fullName: string } };
    expect(example.profile.fullName).toBe('Alex Tan');
  });

  it('shows the Start screen when nothing is saved yet', async () => {
    const { user } = setup([]);
    await user.click(screen.getByRole('button', { name: /My resumes/ }));
    expect(await screen.findByRole('heading', { name: 'Upload my old CV' })).toBeInTheDocument();
  });

  it('opens on the view asked for, even when resumes exist', async () => {
    setup(list, 'templates');
    expect(await screen.findByRole('heading', { name: 'Upload my old CV' })).toBeInTheDocument();
  });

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

  it('shows a thumbnail of each saved resume', async () => {
    const { user } = setup(list);
    await user.click(screen.getByRole('button', { name: /My resumes/ }));
    await screen.findByText('Backend CV');
    const frames = document.querySelectorAll('li iframe[sandbox=""]');
    expect(frames).toHaveLength(2);
    expect(frames[0].getAttribute('srcdoc')).toContain('<html');
  });

  it('reaches Duplicate and Download from More', async () => {
    const { user, onCreate } = setup(list);
    await user.click(screen.getByRole('button', { name: /My resumes/ }));
    await user.click(screen.getAllByRole('button', { name: 'More' })[0]);
    expect(screen.getByRole('menuitem', { name: 'Download' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onCreate).toHaveBeenCalledWith(expect.anything(), 'Backend CV (copy)', false, expect.anything());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  describe('deleting', () => {
    afterEach(() => vi.useRealTimers());

    async function del() {
      const { user, onRemove, unmount } = setup(list);
      await user.click(screen.getByRole('button', { name: /My resumes/ }));
      await screen.findByText('Backend CV');
      await user.click(screen.getAllByRole('button', { name: 'More' })[0]);
      await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
      return { user, onRemove, unmount };
    }

    it('hides the resume at once and restores it on Undo', async () => {
      const { user, onRemove } = await del();
      expect(screen.queryByText('Backend CV')).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Undo' }));
      expect(screen.getByText('Backend CV')).toBeInTheDocument();
      expect(onRemove).not.toHaveBeenCalled();
    });

    it('removes from storage after the toast expires', () => {
      vi.useFakeTimers();
      const { onRemove } = setup(list);
      fireEvent.click(screen.getByRole('button', { name: /My resumes/ }));
      fireEvent.click(screen.getAllByRole('button', { name: 'More' })[0]);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      expect(onRemove).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(8000);
      });
      expect(onRemove).toHaveBeenCalledWith('a');
    });

    it('commits the delete when leaving the page', async () => {
      const { onRemove, unmount } = await del();
      expect(onRemove).not.toHaveBeenCalled();
      unmount();
      expect(onRemove).toHaveBeenCalledWith('a');
    });
  });

  describe('sidebar', () => {
    afterEach(() => localStorage.clear());

    it('collapses to a rail, expands again and remembers the choice', async () => {
      localStorage.clear();
      const { user, unmount } = setup(list);
      const btn = screen.getByRole('button', { name: 'Collapse sidebar' });
      expect(btn).toHaveAttribute('aria-expanded', 'true');
      expect(btn).toHaveAttribute('aria-controls', 'home-sidebar');
      await user.click(btn);
      const open = screen.getByRole('button', { name: 'Expand sidebar' });
      expect(open).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByRole('button', { name: 'Craft a resume' })).toHaveAttribute(
        'title',
        'Craft a resume',
      );
      expect(localStorage.getItem('cyv-sidebar')).toBe('collapsed');
      unmount();
      setup(list);
      await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
      expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      expect(localStorage.getItem('cyv-sidebar')).toBe('expanded');
    });

    it('is a rail on a tablet that opens over the page and closes again', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(min-width: 45rem)',
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      try {
        const { user } = setup(list);
        const rail = screen.getByRole('button', { name: 'Expand sidebar' });
        expect(rail).toHaveAttribute('aria-expanded', 'false');
        await user.click(rail);
        expect(screen.getByTestId('sidebar-scrim')).toBeInTheDocument();
        await user.keyboard('{Escape}');
        expect(screen.queryByTestId('sidebar-scrim')).toBeNull();
        expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveFocus();
        expect(localStorage.getItem('cyv-sidebar')).toBeNull();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});
