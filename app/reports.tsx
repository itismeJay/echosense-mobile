import * as Sharing from 'expo-sharing';
import React, { useCallback, useContext, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { canViewReports } from '../lib/access';
import { downloadReportPdf, fetchReportSummary, fetchRoomRisk } from '../lib/api';
import { homeScope, trendText, type RoomRisk } from '../lib/dashboard';
import {
  REPORT_PERIODS,
  summaryLine,
  type ReportPeriod,
  type ReportScope,
} from '../lib/reports';
import { FONTS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';
import { useLoader } from '../lib/useLoader';
import FilterPill from '../components/FilterPill';
import LoadingScreen from '../components/LoadingScreen';
import OptionSheet from '../components/OptionSheet';
import SchoolFilter from '../components/SchoolFilter';
import ScreenState from '../components/ScreenState';
import { RiskBadge, TopWords, TotalsRow } from '../components/dashboard';
import { Button, Card, Divider, InfoRow, Notice, ScreenHeader, SectionTitle } from '../components/ui';
import { router } from 'expo-router';
import { AuthContext } from './_layout';

const REPORT_SPAN = { daily: 'day', weekly: 'week', monthly: 'month' } as const;

/** View-only reports: a room (teachers) or the whole school (counselors, admins). */
export default function ReportsScreen() {
  const { user } = useContext(AuthContext);
  const palette = useTheme();
  const styles = useStyles();
  const teacher = homeScope(user) === 'room';
  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [schoolId, setSchoolId] = useState('');
  const [classroomId, setClassroomId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomRisk[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  // Rooms to choose from: a teacher's own rooms, or every room of the school.
  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchRoomRisk({ schoolId: schoolId || null })
      .then((next) => {
        if (!active) return;
        setRooms(next);
        // Teachers always look at one room: their first unless they pick another.
        setClassroomId((current) =>
          next.some((room) => room.classroom_id === current)
            ? current
            : teacher
              ? (next[0]?.classroom_id ?? null)
              : null
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, schoolId, teacher]);

  const scope: ReportScope = { period, classroomId, schoolId: schoolId || null };
  const load = useCallback(
    () => fetchReportSummary({ period, classroomId, schoolId: schoolId || null }),
    [period, classroomId, schoolId]
  );
  const { data, loading, refreshing, error, refresh } = useLoader(user ? load : null);

  async function sharePdf() {
    setSharing(true);
    setShareError(null);
    try {
      const uri = await downloadReportPdf(scope);
      if (!(await Sharing.isAvailableAsync())) {
        setShareError('Sharing isn’t available on this device.');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share report' });
    } catch {
      setShareError('Couldn’t get the PDF. Check your connection and try again.');
    } finally {
      setSharing(false);
    }
  }

  if (!user) return null;
  const roomName = rooms.find((room) => room.classroom_id === classroomId)?.classroom_name;
  const scopeLabel = classroomId ? (roomName ?? 'Classroom') : user.is_super_admin && !schoolId ? 'All schools' : 'Whole school';
  const canChooseRoom = teacher ? rooms.length > 1 : rooms.length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.textMuted} />}
      >
        <ScreenHeader title="Reports" subtitle="Counts and words only. No names or recordings." />

        <SchoolFilter user={user} value={schoolId} onChange={(next) => { setSchoolId(next); setClassroomId(null); }} />
        <View style={styles.row}>
          {REPORT_PERIODS.map((item) => (
            <FilterPill key={item.key} label={item.label} selected={period === item.key} onPress={() => setPeriod(item.key)} accessibilityLabel={`${item.label} report`} />
          ))}
        </View>
        {canChooseRoom ? (
          <View style={styles.row}>
            <FilterPill label={scopeLabel} selected opensChoice onPress={() => setSheetOpen(true)} accessibilityLabel={`Report for ${scopeLabel}. Change`} />
          </View>
        ) : null}

        {loading && !data ? (
          <LoadingScreen message="Loading report…" />
        ) : !data ? (
          <ScreenState icon="cloud-offline-outline" tone="error" title="Couldn’t load this report." message="Check your connection and try again." actionLabel="Try again" onAction={refresh} />
        ) : (
          <>
            {error ? <Notice tone="danger">Showing the last report loaded. Pull down to try again.</Notice> : null}
            <Card>
              <Text style={styles.scope}>{data.scopeLabel}</Text>
              <Text style={styles.muted}>{data.dateRange}</Text>
              <Text style={styles.summary}>{summaryLine(data.totals)}</Text>
            </Card>

            <TotalsRow totals={data.totals} />

            <View style={styles.section}>
              <SectionTitle>{classroomId ? 'Room status' : 'Status'}</SectionTitle>
              <Card>
                <RiskBadge level={data.riskLevel} />
                <Text style={styles.muted}>{trendText(data.trend, REPORT_SPAN[period])}</Text>
                <Divider />
                <InfoRow label="Needed prompt action" value={String(data.actionNeeded)} />
                <InfoRow label="Acknowledged" value={String(data.acknowledged)} />
                <InfoRow label="Still open" value={String(data.open)} />
              </Card>
            </View>

            {!classroomId && data.perRoom.length > 0 ? (
              <View style={styles.section}>
                <SectionTitle>Rooms by risk</SectionTitle>
                <Card>
                  {data.perRoom.map((room, index) => (
                    <View key={room.classroom_id} style={styles.roomRow}>
                      {index > 0 ? <Divider /> : null}
                      <Text style={styles.roomName}>{room.classroom_name}</Text>
                      <RiskBadge level={room.level} size="sm" />
                      <Text style={styles.muted}>{room.high} High · {room.medium} Medium · {room.low} Low</Text>
                    </View>
                  ))}
                </Card>
              </View>
            ) : null}

            <TopWords words={data.topWords} title="Top words" />

            <View style={styles.section}>
              <SectionTitle>Teacher review results</SectionTitle>
              <Card>
                {data.reviewResults.map((item) => (
                  <View key={item.label} style={styles.resultRow} accessible accessibilityLabel={`${item.label}: ${item.value}`}>
                    <Text style={styles.resultLabel}>{item.label}</Text>
                    <Text style={styles.resultValue}>{item.value}</Text>
                  </View>
                ))}
              </Card>
            </View>

            <Button label="Share PDF" icon="share-outline" variant="primary" pending={sharing} onPress={sharePdf} />
            {shareError ? <Notice tone="danger">{shareError}</Notice> : null}
          </>
        )}

        {canViewReports(user) ? (
          <Button label="More charts" icon="bar-chart-outline" variant="quiet" onPress={() => router.push('/analytics')} />
        ) : null}
      </ScrollView>

      <OptionSheet
        visible={sheetOpen}
        title="Report for"
        selected={classroomId ?? ''}
        options={[
          ...(teacher ? [] : [{ value: '', label: user.is_super_admin && !schoolId ? 'All schools' : 'Whole school' }]),
          ...rooms.map((room) => ({ value: room.classroom_id, label: room.classroom_name })),
        ]}
        onSelect={(value) => {
          setClassroomId(value || null);
          setSheetOpen(false);
        }}
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((palette) => ({
  safe: { flex: 1, backgroundColor: palette.background },
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: SPACE.lg,
    paddingBottom: SPACE.xxl,
    gap: SPACE.lg,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
  section: { gap: SPACE.sm },
  scope: { color: palette.text, fontFamily: FONTS.semibold, ...TYPE.title },
  summary: { color: palette.text, fontFamily: FONTS.medium, ...TYPE.bodyLarge },
  muted: { color: palette.textMuted, fontFamily: FONTS.regular, ...TYPE.body },
  roomRow: { gap: SPACE.xs + 2, paddingVertical: SPACE.xs },
  roomName: { color: palette.text, fontFamily: FONTS.semibold, ...TYPE.bodyLarge },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SPACE.xs },
  resultLabel: { color: palette.text, fontFamily: FONTS.regular, ...TYPE.bodyLarge },
  resultValue: { color: palette.text, fontFamily: FONTS.bold, fontSize: 20, lineHeight: 28, fontVariant: ['tabular-nums'] },
}));
