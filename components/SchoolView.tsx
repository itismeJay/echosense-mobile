import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { fetchLatestAlerts, fetchNeedsAction, fetchRoomRisk, fetchTopWords } from '../lib/api';
import {
  periodRange,
  periodWord,
  sumTotals,
  type DashboardPeriod,
  type RoomRisk,
} from '../lib/dashboard';
import { FONTS, RADIUS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';
import { useLoader } from '../lib/useLoader';
import LoadingScreen from './LoadingScreen';
import OfflineBanner from './OfflineBanner';
import ScreenState from './ScreenState';
import { NeedsAction, PeriodToggle, RiskBadge, TopWords, TotalsRow } from './dashboard';
import { ScreenHeader, SectionTitle } from './ui';

/** Whole school: Needs action, totals, rooms by risk (tap one to open it), top 10 words. */
export default function SchoolView({
  schoolId,
  schoolName,
  filter,
}: {
  /** Super admins only; '' means every school. */
  schoolId: string;
  /** Shown in the heading when known; otherwise taken from the alerts. */
  schoolName?: string | null;
  filter?: React.ReactNode;
}) {
  const palette = useTheme();
  const styles = useStyles();
  const [period, setPeriod] = useState<DashboardPeriod>('week');

  const load = useCallback(async () => {
    const range = periodRange(period);
    const scope = { schoolId: schoolId || null };
    const [rooms, needsAction, words, latest] = await Promise.all([
      fetchRoomRisk({ ...scope, ...range }),
      fetchNeedsAction(scope),
      fetchTopWords({ ...scope, ...range }, 10),
      // Only for the school's name, which /auth/me does not carry.
      schoolName === undefined ? fetchLatestAlerts(scope, 1) : Promise.resolve([]),
    ]);
    const name = schoolName ?? latest[0]?.school_name ?? needsAction[0]?.school_name ?? null;
    return { rooms, needsAction, words, name };
  }, [period, schoolId, schoolName]);

  const { data, loading, refreshing, error, lastUpdated, refresh } = useLoader(load);

  if (loading && !data) return <LoadingScreen message="Loading your school…" />;
  if (!data) {
    return (
      <View style={styles.center}>
        <ScreenState
          icon="cloud-offline-outline"
          tone="error"
          title="Couldn’t load the school overview."
          message="Check your connection and try again."
          actionLabel="Try again"
          onAction={refresh}
        />
      </View>
    );
  }

  const word = periodWord(period);
  const title = `${data.name?.trim() || 'Your school'}: whole school`;
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.textMuted} />}
    >
      <ScreenHeader title={title} />
      {filter}
      {error ? <OfflineBanner lastUpdated={lastUpdated} /> : null}

      <NeedsAction alerts={data.needsAction} showRoom />

      <View style={styles.section}>
        <SectionTitle>{`Alerts this ${word}`}</SectionTitle>
        <PeriodToggle value={period} onChange={setPeriod} />
        <TotalsRow totals={sumTotals(data.rooms)} />
      </View>

      <View style={styles.section}>
        <SectionTitle>Rooms by risk</SectionTitle>
        {data.rooms.length === 0 ? (
          <Text style={styles.muted}>No classrooms yet.</Text>
        ) : (
          data.rooms.map((room) => <RoomRow key={room.classroom_id} room={room} />)
        )}
      </View>

      <TopWords words={data.words} title={`Top 10 words this ${word}`} />
    </ScrollView>
  );
}

function RoomRow({ room }: { room: RoomRisk }) {
  const palette = useTheme();
  const styles = useStyles();
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${room.classroom_name}. ${room.high} high, ${room.medium} medium, ${room.low} low. Open classroom`}
      onPress={() => router.push({ pathname: '/room/[id]', params: { id: room.classroom_id } })}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[styles.roomRow, pressed && styles.pressed]}
    >
      <View style={styles.roomBody}>
        <Text style={styles.roomName}>{room.classroom_name}</Text>
        <RiskBadge level={room.level} size="sm" />
        <Text style={styles.muted}>
          {room.high} High · {room.medium} Medium · {room.low} Low
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
    </Pressable>
  );
}

const useStyles = makeStyles((palette) => ({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: SPACE.lg },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: SPACE.lg,
    paddingBottom: SPACE.xxl,
    gap: SPACE.xl,
  },
  section: { gap: SPACE.sm },
  muted: {
    color: palette.textMuted,
    fontFamily: FONTS.regular,
    ...TYPE.body,
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.lg,
    borderRadius: RADIUS.panel,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.surface,
  },
  pressed: { backgroundColor: palette.surfaceMuted },
  roomBody: { flex: 1, gap: SPACE.xs + 2 },
  roomName: {
    color: palette.text,
    fontFamily: FONTS.semibold,
    ...TYPE.bodyLarge,
  },
}));
