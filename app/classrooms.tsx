import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SchoolFilter from '../components/SchoolFilter';
import ScreenState from '../components/ScreenState';
import { ScreenHeader } from '../components/ui';
import { canManageClassrooms } from '../lib/access';
import { classroomsInSchool } from '../lib/alertFilters';
import { fetchClassrooms } from '../lib/api';
import type { Classroom } from '../lib/deviceSetup';
import { FONTS, RADIUS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';
import { AuthContext } from './_layout';

export default function ClassroomsScreen() {
  const { user } = useContext(AuthContext);
  const palette = useTheme();
  const styles = useStyles();
  const allowed = canManageClassrooms(user);
  const [classrooms, setClassrooms] = useState<Classroom[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Super admins: '' is All schools.
  const [schoolId, setSchoolId] = useState('');

  const load = useCallback(async () => {
    try {
      setClassrooms(await fetchClassrooms());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  if (!allowed) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ScreenState
            icon="lock-closed-outline"
            title="Classrooms are for administrators."
            message="Your alerts are on the Alerts tab."
            actionLabel="Go to alerts"
            onAction={() => router.replace('/alerts')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const showSchool = Boolean(user?.is_super_admin);
  const active = classroomsInSchool(classrooms ?? [], schoolId).filter((room) => room.is_active);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <ScreenHeader title="Classrooms" subtitle="Pick a classroom to add its EchoSense box." />
        {showSchool ? (
          <View style={styles.filterRow}>
            <SchoolFilter user={user} value={schoolId} onChange={setSchoolId} />
          </View>
        ) : null}
        {failed && !classrooms ? (
          <ScreenState
            tone="error"
            icon="cloud-offline-outline"
            title="Classrooms couldn't be loaded."
            message="Check the internet connection, then try again."
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : !classrooms ? (
          <Text style={styles.muted}>Loading classrooms…</Text>
        ) : active.length === 0 && schoolId ? (
          <ScreenState
            icon="school-outline"
            title="No classrooms in this school yet."
            message="Choose All schools to see the rest, or add classrooms in the EchoSense web dashboard."
          />
        ) : active.length === 0 ? (
          <ScreenState
            icon="school-outline"
            title="No classrooms yet."
            message="Add classrooms in the EchoSense web dashboard, then add their boxes here."
          />
        ) : (
          active.map((room) => {
            const count = room.devices.length;
            return (
              <Pressable
                key={room.id}
                accessibilityRole="button"
                accessibilityLabel={`${room.name}${showSchool ? `, ${room.school_name}` : ''}. ${count === 0 ? 'No box yet' : `${count} box${count === 1 ? '' : 'es'}`}`}
                onPress={() => router.push(`/classroom/${room.id}`)}
                style={styles.row}
              >
                <View style={styles.rowText}>
                  <Text style={styles.name}>{room.name}</Text>
                  <Text style={styles.muted}>
                    {showSchool ? `${room.school_name} · ` : ''}
                    {count === 0 ? 'No box yet' : `${count} box${count === 1 ? '' : 'es'}`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={palette.textMuted} />
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((palette) => ({
  safe: { flex: 1, backgroundColor: palette.background },
  center: { flex: 1, justifyContent: 'center', padding: SPACE.lg },
  content: { padding: SPACE.lg, gap: SPACE.sm, paddingBottom: SPACE.xxl },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.lg,
    borderRadius: RADIUS.panel,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.surface,
  },
  rowText: { flex: 1, gap: 2 },
  filterRow: { flexDirection: 'row', paddingBottom: SPACE.sm },
  name: { ...TYPE.bodyLarge, fontFamily: FONTS.semibold, color: palette.text },
  muted: { ...TYPE.small, fontFamily: FONTS.regular, color: palette.textMuted },
}));
