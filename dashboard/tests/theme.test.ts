import { describe, expect, it } from 'vitest';
import { toggled } from '../src/lib/theme.ts';

describe('alternar el tema', () => {
  it('guarda el contrario del sistema', () => {
    expect(toggled('light', 'light')).toEqual({ shown: 'dark', stored: 'dark' });
    expect(toggled('dark', 'dark')).toEqual({ shown: 'light', stored: 'light' });
  });

  it('al volver a lo del sistema no guarda nada', () => {
    expect(toggled('dark', 'light')).toEqual({ shown: 'light', stored: null });
    expect(toggled('light', 'dark')).toEqual({ shown: 'dark', stored: null });
  });
});
