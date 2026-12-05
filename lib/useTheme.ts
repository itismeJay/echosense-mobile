import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { paletteFor, type ColorScheme, type Palette } from './theme';
import {
  THEME_PREFERENCE_KEY,
  parseThemePreference,
  resolveScheme,
  type ThemePreference,
} from './themePreference';

export interface ThemeSettings {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

export const ThemeSettingsContext = createContext<ThemeSettings>({
  preference: 'system',
  setPreference: () => {},
});

export async function loadThemePreference(): Promise<ThemePreference> {
  try {
    return parseThemePreference(await SecureStore.getItemAsync(THEME_PREFERENCE_KEY));
  } catch {
    return 'system';
  }
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  await SecureStore.setItemAsync(THEME_PREFERENCE_KEY, preference).catch(() => {});
}

export function useThemeSettings(): ThemeSettings {
  return useContext(ThemeSettingsContext);
}

/** Light or dark: the user's choice, or the system setting when they chose System. */
export function useColorSchemeSetting(): ColorScheme {
  const { preference } = useContext(ThemeSettingsContext);
  return resolveScheme(preference, useColorScheme());
}

export function useTheme(): Palette {
  return paletteFor(useColorSchemeSetting());
}

/** Build a StyleSheet from the current palette, once per color scheme. */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (palette: Palette) => T
): () => T {
  const cache = new Map<Palette, T>();
  return function useStyles() {
    const palette = useTheme();
    return useMemo(() => {
      let styles = cache.get(palette);
      if (!styles) {
        styles = StyleSheet.create(factory(palette));
        cache.set(palette, styles);
      }
      return styles;
    }, [palette]);
  };
}
