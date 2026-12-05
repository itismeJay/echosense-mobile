import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { formatDateTime } from '../lib/presentation';
import { takeActionReason } from '../lib/takeAction';
import { FONTS, RADIUS, SPACE, TYPE } from '../lib/theme';
import type { Alert } from '../lib/types';
import { makeStyles, useTheme } from '../lib/useTheme';

/** Solid red in light and dark mode: an alert flagged for prompt action. */
export default function TakeActionBanner({
  alert,
  onMarkHandled,
  pending = false,
  compact = false,
}: {
  alert: Alert;
  onMarkHandled?: () => void;
  pending?: boolean;
  compact?: boolean;
}) {
  const palette = useTheme();
  const styles = useStyles();
  const reason = takeActionReason(alert);
  const room = alert.classroom_name?.trim() || alert.location?.trim() || 'Classroom unavailable';
  const time = formatDateTime(alert.created_at);
  return (
    <View
      style={[styles.banner, compact && styles.compact]}
      accessible={!onMarkHandled}
      accessibilityRole="alert"
      accessibilityLabel={`Take action. ${reason}. ${room}. ${time}`}
    >
      <View style={styles.head}>
        <Ionicons name="warning" size={compact ? 18 : 22} color={palette.onDanger} />
        <Text style={[styles.title, compact && styles.titleCompact]}>Take action</Text>
      </View>
      <Text style={styles.reason}>{reason}</Text>
      <Text style={styles.meta}>
        {room} · {time}
      </Text>
      {onMarkHandled ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mark handled"
          accessibilityState={{ busy: pending, disabled: pending }}
          disabled={pending}
          onPress={onMarkHandled}
          style={styles.button}
        >
          {pending ? (
            <ActivityIndicator size="small" color={palette.dangerSolid} />
          ) : (
            <Ionicons name="checkmark" size={18} color={palette.dangerSolid} />
          )}
          <Text style={styles.buttonLabel}>Mark handled</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((palette) => ({
  banner: {
    backgroundColor: palette.dangerSolid,
    borderRadius: RADIUS.panel,
    padding: SPACE.lg,
    gap: SPACE.xs,
  },
  compact: {
    borderRadius: RADIUS.control,
    padding: SPACE.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  title: {
    color: palette.onDanger,
    fontFamily: FONTS.bold,
    ...TYPE.title,
  },
  titleCompact: {
    ...TYPE.bodyLarge,
  },
  reason: {
    color: palette.onDanger,
    fontFamily: FONTS.semibold,
    ...TYPE.bodyLarge,
  },
  meta: {
    color: palette.onDanger,
    fontFamily: FONTS.regular,
    ...TYPE.small,
  },
  button: {
    marginTop: SPACE.sm,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    borderRadius: RADIUS.control,
    backgroundColor: palette.onDanger,
  },
  buttonLabel: {
    color: palette.dangerSolid,
    fontFamily: FONTS.bold,
    ...TYPE.body,
  },
}));
