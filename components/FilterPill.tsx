import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { FONTS, RADIUS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Shows a down chevron: the pill opens a list or a date picker. */
  opensChoice?: boolean;
  accessibilityLabel?: string;
}

export default function FilterPill({
  label,
  selected,
  onPress,
  opensChoice = false,
  accessibilityLabel,
}: Props) {
  const palette = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${label} filter`}
      accessibilityState={{ selected }}
      style={[styles.pill, opensChoice && styles.choicePill, selected && styles.selectedPill]}
      onPress={onPress}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]} numberOfLines={1}>
        {label}
      </Text>
      {opensChoice ? (
        <Ionicons
          name="chevron-down"
          size={14}
          color={selected ? palette.text : palette.textMuted}
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((palette) => ({
  pill: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.surface,
  },
  choicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    maxWidth: 240,
  },
  selectedPill: {
    borderColor: palette.text,
    backgroundColor: palette.surfaceMuted,
  },
  label: {
    color: palette.textMuted,
    fontFamily: FONTS.medium,
    ...TYPE.small,
  },
  selectedLabel: {
    color: palette.text,
    fontFamily: FONTS.semibold,
  },
}));
