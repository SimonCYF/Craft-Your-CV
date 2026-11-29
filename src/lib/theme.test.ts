import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, readTheme, THEME_KEY } from './theme';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });
  it('defaults to light', () => expect(readTheme()).toBe('light'));
  it('uses a stored dark', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    expect(readTheme()).toBe('dark');
  });
  it('migrates a stored "system" to light', () => {
    localStorage.setItem(THEME_KEY, 'system');
    expect(readTheme()).toBe('light');
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });
  it('treats unknown values as light', () => {
    localStorage.setItem(THEME_KEY, 'x');
    expect(readTheme()).toBe('light');
  });
  it('applyTheme sets data-theme and stores it', () => {
    applyTheme('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    applyTheme('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
