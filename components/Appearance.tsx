import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { THEME_OPTIONS } from '../lib/themePreference';
import { FONTS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme, useThemeSettings } from '../lib/useTheme';
import { Card, Divider, SectionTitle } from './ui';

/** Light / Dark / System, remembered on this phone. */
export default function Appearance() {
  const palette = useTheme();
  const styles = useStyles();
  const { preference, setPreference } = useThemeSettings();
  return (
    <View style={styles.section}>
      <SectionTitle>Appearance</SectionTitle>
      <Card>
        <View accessibilityRole="radiogroup">
          {THEME_OPTIONS.map((option, index) => {
            const selected = option.value === preference;
            return (
              <View key={option.value}>
                {index > 0 ? <Divider /> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label}. ${option.description}`}
                  onPress={() => setPreference(option.value)}
                  style={styles.row}
                >
                  <View style={styles.copy}>
                    <Text style={styles.label}>{option.label}</Text>
                    <Text style={styles.description}>{option.description}</Text>
                  </View>
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={selected ? palette.text : palette.lineStrong}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      </Card>
    </View>
  );
}

const useStyles = makeStyles((palette) => ({
  section: { gap: SPACE.sm },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  copy: { flex: 1, gap: 2 },
  label: { color: palette.text, fontFamily: FONTS.semibold, ...TYPE.bodyLarge },
  description: { color: palette.textMuted, fontFamily: FONTS.regular, ...TYPE.small },
}));
