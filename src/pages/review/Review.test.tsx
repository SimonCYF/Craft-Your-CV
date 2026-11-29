import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exampleResume } from '@/model/presets';
import type { StoredResume } from '@/model/types';

vi.mock('idb-keyval', () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));

const list: StoredResume[] = [
  { id: 'a', name: 'Backend CV', updatedAt: 1, resume: exampleResume() },
];

/* Modules are loaded fresh each time so the AI endpoint env var is read at import. */
async function setup(opts: { items?: StoredResume[]; id?: string | null; ai?: boolean } = {}) {
  vi.resetModules();
  vi.stubEnv('VITE_AI_ENDPOINT', opts.ai ? 'https://ai.example/rewrite' : '');
  const { default: Review } = await import('../Review');
  const { I18nProvider } = await import('@/i18n');
  const { ToastProvider } = await import('@/lib/toast');
  render(
    <I18nProvider>
      <ToastProvider>
        <Review
          list={opts.items ?? list}
          initialId={opts.id === undefined ? 'a' : opts.id}
          onBack={vi.fn()}
          onCreate={vi.fn(() => 'new')}
          onUpdate={vi.fn()}
        />
      </ToastProvider>
    </I18nProvider>,
  );
  return userEvent.setup();
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Review', () => {
  it('leads with the score, its text label and the top fixes', async () => {
    await setup();
    expect(await screen.findByText(/Overall score: \d+\/100/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fix these first' })).toBeInTheDocument();
    const jumps = screen.getAllByRole('button', { name: 'Go fix it' });
    expect(jumps.length).toBeGreaterThan(0);
    expect(jumps.length).toBeLessThanOrEqual(3);
    expect(screen.getAllByText(/^(Strong|Fair|Needs work)$/).length).toBeGreaterThan(0);
  });

  it('jumps to the tab that fixes the item', async () => {
    const user = await setup();
    const first = (await screen.findAllByRole('button', { name: 'Go fix it' }))[0];
    await user.click(first);
    const selected = screen.getAllByRole('tab', { selected: true }).map((x) => x.textContent);
    expect(selected.join()).not.toMatch(/^Score/);
  });

  it('keeps the detail behind a See all button', async () => {
    const user = await setup();
    const toggle = await screen.findByRole('button', { name: 'See all' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Professional Impact').closest('#score-detail')).not.toBeVisible();
    await user.click(toggle);
    const open = screen.getByRole('button', { name: 'Hide details' });
    expect(open).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Professional Impact')).toBeVisible();
  });

  it('says when the AI was on but the built-in reader was used', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('network');
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = await setup({ items: [], id: null, ai: true });
    const text =
      'Jane Doe\njane@example.com\n\nExperience\nSoftware Engineer, Acme 2019 - 2024\n- Built a billing service used by 4000 customers\n\nSkills\nTypeScript, React, SQL';
    await user.upload(
      screen.getByLabelText('Upload a resume file'),
      new File([text], 'jane.txt', { type: 'text/plain' }),
    );
    await user.click(await screen.findByRole('button', { name: /Continue to review/ }));
    expect(fetchMock).toHaveBeenCalled();
    expect(await screen.findByTestId('read-note')).toHaveTextContent(
      'AI was on but could not read this file. Read with the built-in reader instead.',
    );
  });
});
