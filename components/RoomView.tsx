import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import {
  fetchLatestAlerts,
  fetchNeedsAction,
  fetchRoomRisk,
  fetchTopWords,
} from '../lib/api';
import {
  periodRange,
  periodWord,
  pickRoom,
  riskReason,
  sumTotals,
  trendText,
  type DashboardPeriod,
} from '../lib/dashboard';
import { FONTS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';
import { useLoader } from '../lib/useLoader';
import AlertCard from './AlertCard';
import FilterPill from './FilterPill';
import LoadingScreen from './LoadingScreen';
import OfflineBanner from './OfflineBanner';
import ScreenState from './ScreenState';
import { NeedsAction, PeriodToggle, RiskBadge, TopWords, TotalsRow } from './dashboard';
import { Button, Card, ScreenHeader, SectionTitle } from './ui';

/**
 * One classroom: Needs action, status, totals, latest 10 alerts, top 5 words.
 * Without classroomId it shows the signed-in teacher's rooms, with a switcher.
 */
export default function RoomView({
  classroomId,
  heading,
  emptyMessage,
  header,
}: {
  classroomId?: string;
  heading: (roomName: string) => string;
  emptyMessage: string;
  header?: React.ReactNode;
}) {
  const palette = useTheme();
  const styles = useStyles();
  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const [selected, setSelected] = useState<string | null>(classroomId ?? null);

  const load = useCallback(async () => {
    const range = periodRange(period);
    const rooms = await fetchRoomRisk({ classroomId, ...range });
    const room = pickRoom(rooms, selected);
    if (!room) return { rooms, room, needsAction: [], latest: [], words: [] };
    const scope = { classroomId: room.classroom_id };
    const [needsAction, latest, words] = await Promise.all([
      fetchNeedsAction(scope),
      fetchLatestAlerts(scope, 10),
      fetchTopWords({ ...scope, ...range }, 5),
    ]);
    return { rooms, room, needsAction, latest, words };
  }, [classroomId, period, selected]);

  const { data, loading, refreshing, error, lastUpdated, refresh } = useLoader(load);

  if (loading && !data) return <LoadingScreen message="Loading your classroom…" />;

  if (!data) {
    return (
      <View style={styles.center}>
        {header}
        <ScreenState
          icon="cloud-offline-outline"
          tone="error"
          title="Couldn’t load this classroom."
          message="Check your connection and try again."
          actionLabel="Try again"
          onAction={refresh}
        />
      </View>
    );
  }

  const { rooms, room, needsAction, latest, words } = data;
  if (!room) {
    return (
      <View style={styles.center}>
        {header}
        <ScreenState icon="school-outline" title="No classroom yet." message={emptyMessage} />
      </View>
    );
  }

  const word = periodWord(period);
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.textMuted} />}
    >
      {header}
      <ScreenHeader title={heading(room.classroom_name)} />
      {error ? <OfflineBanner lastUpdated={lastUpdated} /> : null}

      {!classroomId && rooms.length > 1 ? (
        <View style={styles.row} accessibilityLabel="Switch classroom">
          {rooms.map((item) => (
            <FilterPill
              key={item.classroom_id}
              label={item.classroom_name}
              selected={item.classroom_id === room.classroom_id}
              onPress={() => setSelected(item.classroom_id)}
              accessibilityLabel={`Show ${item.classroom_name}`}
            />
          ))}
        </View>
      ) : null}

      <NeedsAction alerts={needsAction} showRoom={false} />

      <Card>
        <Text style={styles.label}>Room status</Text>
        <RiskBadge level={room.level} />
        <Text style={styles.body}>{riskReason(room, period)}</Text>
        <Text style={styles.muted}>{trendText(room.trend, period)}</Text>
      </Card>

      <View style={styles.section}>
        <SectionTitle>{`Alerts this ${word}`}</SectionTitle>
        <PeriodToggle value={period} onChange={setPeriod} />
        <TotalsRow totals={sumTotals([room])} />
      </View>

      <View style={styles.section}>
        <SectionTitle>Latest alerts</SectionTitle>
        {latest.length === 0 ? (
          <Text style={styles.muted}>No alerts from this classroom yet.</Text>
        ) : (
          latest.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onPress={() => router.push({ pathname: '/alert/[id]', params: { id: String(alert.id) } })}
            />
          ))
        )}
        <Button label="See all alerts" icon="list-outline" onPress={() => router.push('/alerts')} />
      </View>

      <TopWords words={words} title={`Top 5 words this ${word}`} />
    </ScrollView>
  );
}

const useStyles = makeStyles((palette) => ({
  flex: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACE.lg,
    gap: SPACE.lg,
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: SPACE.lg,
    paddingBottom: SPACE.xxl,
    gap: SPACE.xl,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  section: { gap: SPACE.sm },
  label: {
    color: palette.textMuted,
    fontFamily: FONTS.medium,
    ...TYPE.small,
  },
  body: {
    color: palette.text,
    fontFamily: FONTS.regular,
    ...TYPE.bodyLarge,
  },
  muted: {
    color: palette.textMuted,
    fontFamily: FONTS.regular,
    ...TYPE.body,
  },
}));
