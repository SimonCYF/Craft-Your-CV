import { describe, expect, it } from 'vitest';
import { A4_WIDTH, fitScale } from './Preview';

describe('fitScale', () => {
  it('shrinks only when the container is narrower than the sheet', () => {
    expect(fitScale(A4_WIDTH + 200)).toBe(1);
    expect(fitScale(A4_WIDTH / 2)).toBe(0.5);
    expect(fitScale(0)).toBe(1);
  });
});
