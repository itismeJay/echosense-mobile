import assert from 'node:assert/strict';
import test from 'node:test';
import { DARK, LIGHT, contrastRatio, paletteFor } from '../lib/theme.ts';
import {
  THEME_OPTIONS,
  parseThemePreference,
  resolveScheme,
} from '../lib/themePreference.ts';

test('System is the default and follows the phone', () => {
  assert.equal(parseThemePreference(null), 'system');
  assert.equal(parseThemePreference('garbage'), 'system');
  assert.equal(parseThemePreference('dark'), 'dark');
  assert.equal(parseThemePreference('light'), 'light');
  assert.equal(resolveScheme('system', 'dark'), 'dark');
  assert.equal(resolveScheme('system', 'light'), 'light');
  assert.equal(resolveScheme('system', null), 'light');
  assert.equal(resolveScheme('system', 'unspecified'), 'light');
  assert.deepEqual(THEME_OPTIONS.map((option) => option.label), ['System', 'Light', 'Dark']);
});

test('a chosen theme wins over the phone setting', () => {
  assert.equal(resolveScheme('light', 'dark'), 'light');
  assert.equal(resolveScheme('dark', 'light'), 'dark');
  assert.equal(paletteFor(resolveScheme('dark', 'light')), DARK);
  assert.equal(paletteFor(resolveScheme('light', 'dark')), LIGHT);
});

for (const [name, palette] of [['Light', LIGHT], ['Dark', DARK]]) {
  test(`${name}: Take action banner, status badges and totals are readable`, () => {
    // Red Take action banner and its Mark handled button.
    assert.ok(contrastRatio(palette.onDanger, palette.dangerSolid) >= 4.5);
    // Action needed / Watch / Normal badges and the Low/Medium/High totals.
    for (const [fg, bg] of [
      [palette.high, palette.highBackground],
      [palette.medium, palette.mediumBackground],
      [palette.low, palette.lowBackground],
      [palette.text, palette.surfaceMuted],
      [palette.textMuted, palette.surface],
      [palette.textMuted, palette.background],
    ]) {
      assert.ok(contrastRatio(fg, bg) >= 4.5, `${fg} on ${bg}`);
    }
    // Word bars and switches against the card.
    assert.ok(contrastRatio(palette.textMuted, palette.surfaceMuted) >= 3);
    assert.ok(contrastRatio(palette.lineStrong, palette.surface) >= 3);
  });
}
