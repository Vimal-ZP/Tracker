import { describe, it, expect } from 'vitest';
import { theme } from '../theme/theme';

describe('theme', () => {
  it('defines WorkSphere brand colors', () => {
    expect(theme.palette.primary.main).toBe('#0F4C5C');
    expect(theme.palette.secondary.main).toBe('#E36414');
  });
});
