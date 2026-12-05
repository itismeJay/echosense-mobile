import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  riskPresentation,
  type DashboardPeriod,
  type RiskLevel,
  type RiskTone,
  type Totals,
  type WordCount,
} from '../lib/dashboard';
import { formatDateTime } from '../lib/presentation';
import { takeActionReason } from '../lib/takeAction';
import { FONTS, RADIUS, SPACE, TYPE, severityColors, type Palette } from '../lib/theme';
import type { Alert } from '../lib/types';
import { makeStyles, useTheme } from '../lib/useTheme';
import FilterPill from './FilterPill';
import { Card, SectionTitle } from './ui';

export function riskColors(palette: Palette, tone: RiskTone): { color: string; background: string } {
  if (tone === 'danger') return { color: palette.high, background: palette.highBackground };
  if (tone === 'watch') return { color: palette.medium, background: palette.mediumBackground };
  return { color: palette.text, background: palette.surfaceMuted };
}

/** Normal / Watch / Action needed: always a word and an icon, the color only helps. */
export function RiskBadge({ level, size = 'md' }: { level: RiskLevel; size?: 'sm' | 'md' }) {
  const palette = useTheme();
  const styles = useStyles();
  const { label, icon, tone } = riskPresentation(level);
  const { color, background } = riskColors(palette, tone);
  return (
    <View
      accessible
      accessibilityLabel={`Room status: ${label}`}
      style={[styles.badge, size === 'sm' && styles.badgeSmall, { backgroundColor: background, borderColor: color }]}
    >
      <Ionicons name={icon} size={size === 'sm' ? 14 : 18} color={color} />
      <Text style={[size === 'sm' ? styles.badgeLabelSmall : styles.badgeLabel, { color }]}>{label}</Text>
    </View>
  );
}

export function PeriodToggle({
  value,
  onChange,
}: {
  value: DashboardPeriod;
  onChange: (period: DashboardPeriod) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      <FilterPill label="This week" selected={value === 'week'} onPress={() => onChange('week')} accessibilityLabel="Show this week" />
      <FilterPill label="This month" selected={value === 'month'} onPress={() => onChange('month')} accessibilityLabel="Show this month" />
    </View>
  );
}

/** Big Low / Medium / High numbers. */
export function TotalsRow({ totals }: { totals: Totals }) {
  const palette = useTheme();
  const styles = useStyles();
  const items = [
    { key: 'low', label: 'Low', value: totals.low },
    { key: 'medium', label: 'Medium', value: totals.medium },
    { key: 'high', label: 'High', value: totals.high },
  ] as const;
  return (
    <View style={styles.row}>
      {items.map((item) => {
        const { color, background } = severityColors(palette, item.key);
        return (
          <View
            key={item.key}
            style={[styles.total, { backgroundColor: background }]}
            accessible
            accessibilityLabel={`${item.label}: ${item.value}`}
          >
            <Text style={[styles.totalValue, { color }]}>{item.value}</Text>
            <Text style={[styles.totalLabel, { color }]}>{item.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function TopWords({ words, title }: { words: WordCount[]; title: string }) {
  const styles = useStyles();
  const max = Math.max(1, ...words.map((word) => word.count));
  return (
    <View style={styles.section}>
      <SectionTitle>{title}</SectionTitle>
      <Card>
        {words.length === 0 ? (
          <Text style={styles.muted}>No words detected in this period.</Text>
        ) : (
          words.map((word, index) => (
            <View key={word.word} style={styles.wordRow} accessible accessibilityLabel={`${word.word}: ${word.count} times`}>
              <Text style={styles.wordRank}>{index + 1}</Text>
              <View style={styles.wordBody}>
                <View style={styles.wordHead}>
                  <Text style={styles.word}>{word.word}</Text>
                  <Text style={styles.wordCount}>{word.count}×</Text>
                </View>
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${(word.count / max) * 100}%` }]} />
                </View>
              </View>
            </View>
          ))
        )}
      </Card>
    </View>
  );
}

/** Open alerts flagged for prompt action. Red so it stands out in light and dark. */
export function NeedsAction({ alerts, showRoom }: { alerts: Alert[]; showRoom: boolean }) {
  const palette = useTheme();
  const styles = useStyles();
  if (alerts.length === 0) {
    return (
      <View style={styles.allClear} accessible accessibilityLabel="Needs action: nothing right now">
        <Ionicons name="checkmark-circle-outline" size={20} color={palette.textMuted} />
        <Text style={styles.muted}>Nothing needs action right now.</Text>
      </View>
    );
  }
  return (
    <View style={styles.section}>
      <View style={styles.needsHead}>
        <Ionicons name="warning" size={20} color={palette.high} />
        <Text accessibilityRole="header" style={[styles.needsTitle, { color: palette.high }]}>
          Needs action ({alerts.length})
        </Text>
      </View>
      {alerts.map((alert) => (
        <ActionRow key={alert.id} alert={alert} showRoom={showRoom} />
      ))}
    </View>
  );
}

function ActionRow({ alert, showRoom }: { alert: Alert; showRoom: boolean }) {
  const palette = useTheme();
  const styles = useStyles();
  const [pressed, setPressed] = useState(false);
  const room = alert.classroom_name?.trim() || 'Classroom unavailable';
  const reason = takeActionReason(alert);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Take action. ${reason}. ${showRoom ? room + '. ' : ''}${formatDateTime(alert.created_at)}. Open alert`}
      onPress={() => router.push({ pathname: '/alert/[id]', params: { id: String(alert.id) } })}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[styles.actionRow, pressed && styles.pressed]}
    >
      <View style={styles.actionBody}>
        <Text style={styles.actionReason}>{reason}</Text>
        <Text style={styles.actionMeta}>
          {showRoom ? `${room} · ` : ''}
          {formatDateTime(alert.created_at)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={palette.onDanger} />
    </Pressable>
  );
}

const useStyles = makeStyles((palette) => ({
  row: {
    flexDirection: 'row',
    gap: SPACE.sm,
    flexWrap: 'wrap',
  },
  section: {
    gap: SPACE.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: SPACE.xs + 2,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs + 2,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  badgeSmall: {
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
    gap: SPACE.xs,
  },
  badgeLabel: {
    fontFamily: FONTS.bold,
    ...TYPE.bodyLarge,
  },
  badgeLabelSmall: {
    fontFamily: FONTS.semibold,
    ...TYPE.small,
  },
  total: {
    flex: 1,
    minWidth: 92,
    borderRadius: RADIUS.panel,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.md,
    alignItems: 'center',
  },
  totalValue: {
    fontFamily: FONTS.bold,
    fontSize: 34,
    lineHeight: 40,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: {
    fontFamily: FONTS.semibold,
    ...TYPE.body,
  },
  muted: {
    color: palette.textMuted,
    fontFamily: FONTS.regular,
    ...TYPE.body,
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  wordRank: {
    width: 20,
    color: palette.textMuted,
    fontFamily: FONTS.semibold,
    ...TYPE.body,
    textAlign: 'right',
  },
  wordBody: {
    flex: 1,
    gap: SPACE.xs,
  },
  wordHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  word: {
    color: palette.text,
    fontFamily: FONTS.medium,
    ...TYPE.body,
  },
  wordCount: {
    color: palette.text,
    fontFamily: FONTS.semibold,
    ...TYPE.body,
    fontVariant: ['tabular-nums'],
  },
  bar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.surfaceMuted,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.textMuted,
  },
  allClear: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    padding: SPACE.md,
    borderRadius: RADIUS.panel,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.surface,
  },
  needsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  needsTitle: {
    fontFamily: FONTS.bold,
    ...TYPE.title,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.md,
    borderRadius: RADIUS.panel,
    backgroundColor: palette.dangerSolid,
  },
  pressed: {
    opacity: 0.85,
  },
  actionBody: {
    flex: 1,
    gap: 2,
  },
  actionReason: {
    color: palette.onDanger,
    fontFamily: FONTS.semibold,
    ...TYPE.bodyLarge,
  },
  actionMeta: {
    color: palette.onDanger,
    fontFamily: FONTS.regular,
    ...TYPE.small,
  },
}));
