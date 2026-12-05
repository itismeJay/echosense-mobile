import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showsSchoolOnAlerts, teacherRoomsNote } from '../lib/access';
import { fetchAlerts } from '../lib/api';
import {
  EMPTY_FILTERS,
  classroomOptions,
  filterAlerts,
  filtersActive,
  showsClassroomFilter,
  showsSchoolFilter,
  withFrom,
  withTo,
  type AlertFilters,
  type SeverityFilter,
} from '../lib/alertFilters';
import { MAX_ALERTS_IN_MEMORY, REFRESH_INTERVAL_MS } from '../lib/constants';
import { sortAlertsNewestFirst } from '../lib/presentation';
import type { AlertListTab } from '../lib/review';
import { FONTS, SPACE, TYPE } from '../lib/theme';
import type { Alert } from '../lib/types';
import { makeStyles, useTheme } from '../lib/useTheme';
import AlertCard from '../components/AlertCard';
import DateFilterPill from '../components/DateFilterPill';
import FilterPill from '../components/FilterPill';
import LoadingScreen from '../components/LoadingScreen';
import OfflineBanner from '../components/OfflineBanner';
import OptionSheet from '../components/OptionSheet';
import SchoolFilter from '../components/SchoolFilter';
import ScreenState from '../components/ScreenState';
import { ScreenHeader } from '../components/ui';
import { AuthContext } from './_layout';

const SEVERITY_FILTERS: { key: SeverityFilter; label: string }[] = [
  { key: 'all', label: 'Any severity' },
  { key: 'high', label: 'High' },
  { key: 'medium', label: 'Medium' },
  { key: 'low', label: 'Low' },
];

const TABS: { key: AlertListTab; label: string }[] = [
  { key: 'needs-review', label: 'Needs review' },
  { key: 'all', label: 'All' },
];

export default function AlertsScreen() {
  const { isAuthenticated, user } = useContext(AuthContext);
  const palette = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<AlertListTab>(
    params.tab === 'all' ? 'all' : 'needs-review'
  );
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [filters, setFilters] = useState<AlertFilters>(EMPTY_FILTERS);
  const [classroomSheetOpen, setClassroomSheetOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const requestId = useRef(0);
  const showSchool = showsSchoolOnAlerts(user);
  const schoolFilterEnabled = showsSchoolFilter(user);
  const { severity } = filters;
  // Nothing loads while signed out or while the password change is pending;
  // the backend would answer 401 or 403 password_change_required.
  const canLoad = isAuthenticated && user?.must_change_password !== true;

  useEffect(() => {
    if (params.tab === 'all' || params.tab === 'needs-review') {
      setTab(params.tab);
    }
  }, [params.tab]);

  // This screen stays mounted across sign-out, so a new account must never
  // see the previous account's list, tab or filter.
  const accountKey = user?.id ?? '';
  useEffect(() => {
    requestId.current += 1;
    setAlerts([]);
    setTab('needs-review');
    setFilters(EMPTY_FILTERS);
    setError(false);
    setLastUpdated(null);
    setLoading(true);
  }, [accountKey]);

  const load = useCallback(
    async (showRefresh = false) => {
      if (!canLoad) return;
      const current = ++requestId.current;
      if (showRefresh) setRefreshing(true);
      try {
        const data = await fetchAlerts(
          tab,
          { from: filters.from, to: filters.to, schoolId: filters.schoolId },
          schoolFilterEnabled
        );
        // A slower response for another tab or filter must not replace this one.
        if (current !== requestId.current) return;
        setAlerts(sortAlertsNewestFirst(data).slice(0, MAX_ALERTS_IN_MEMORY));
        setLastUpdated(new Date());
        setError(false);
      } catch {
        if (current === requestId.current) setError(true);
      } finally {
        if (current === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [canLoad, tab, filters.from, filters.to, filters.schoolId, schoolFilterEnabled]
  );

  useFocusEffect(
    useCallback(() => {
      void load();
      const interval = setInterval(() => void load(), REFRESH_INTERVAL_MS);
      return () => clearInterval(interval);
    }, [load])
  );

  function selectTab(next: AlertListTab) {
    if (next === tab) return;
    setTab(next);
    setAlerts([]);
    setLoading(true);
  }

  /** School and dates are fetched again from the server; the old list is cleared first. */
  function updateServerFilters(next: AlertFilters) {
    if (
      next.from !== filters.from ||
      next.to !== filters.to ||
      next.schoolId !== filters.schoolId
    ) {
      setAlerts([]);
      setLoading(true);
    }
    setFilters(next);
  }

  const filtered = useMemo(() => filterAlerts(alerts, filters), [alerts, filters]);
  const classrooms = useMemo(
    () => classroomOptions(alerts, filters.classroom),
    [alerts, filters.classroom]
  );
  const showClassroomFilter = showsClassroomFilter(user, classrooms.length);
  const anyFilter = filtersActive(filters);
  // Any filter besides severity (classroom, dates, school).
  const otherFilters = filtersActive({ ...filters, severity: 'all' });

  const emptyTitle =
    otherFilters
      ? 'No alerts match these filters.'
      : severity !== 'all'
      ? `No ${severity} alerts here.`
      : tab === 'needs-review'
        ? 'Nothing needs review.'
        : 'No alerts yet.';
  const emptyMessage =
    otherFilters
      ? 'Change or clear the filters to see the rest.'
      : severity !== 'all'
      ? 'Choose “Any severity” to see the rest.'
      : tab === 'needs-review'
        ? 'New alerts will appear here. Pull down to check again.'
        : 'Alerts from your classrooms will appear here.';
  const roomsNote = !anyFilter ? teacherRoomsNote(user) : null;
  const emptyDetail = roomsNote ? `${emptyMessage} ${roomsNote}` : emptyMessage;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <ScreenHeader
            title="Alerts"
            subtitle={
              showSchool && !filters.schoolId
                ? 'Every school, newest first.'
                : 'Possible classroom concerns, newest first.'
            }
          />
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((item) => {
              const selected = item.key === tab;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={item.label}
                  onPress={() => selectTab(item.key)}
                  style={[styles.tab, selected && styles.tabSelected]}
                >
                  <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
                    {item.label}
                    {selected && !loading && tab === 'needs-review'
                      ? ` (${alerts.length})`
                      : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
          style={styles.filterBar}
        >
          {SEVERITY_FILTERS.map((filter) => (
            <FilterPill
              key={filter.key}
              label={filter.label}
              selected={severity === filter.key}
              onPress={() => setFilters({ ...filters, severity: filter.key })}
            />
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filters, styles.secondFilters]}
          style={styles.filterBar}
        >
          <SchoolFilter
            user={user}
            value={filters.schoolId}
            onChange={(schoolId) =>
              // Classrooms belong to one school, so a new school clears the classroom.
              updateServerFilters({ ...filters, schoolId, classroom: '' })
            }
          />
          {showClassroomFilter ? (
            <FilterPill
              label={filters.classroom || 'All classrooms'}
              selected={filters.classroom !== ''}
              opensChoice
              accessibilityLabel={`Classroom filter, ${filters.classroom || 'all classrooms'}`}
              onPress={() => setClassroomSheetOpen(true)}
            />
          ) : null}
          <DateFilterPill
            label="From"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(day) => updateServerFilters(withFrom(filters, day))}
          />
          <DateFilterPill
            label="To"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(day) => updateServerFilters(withTo(filters, day))}
          />
          {anyFilter ? (
            <FilterPill
              label="Clear filters"
              selected={false}
              accessibilityLabel="Clear filters"
              onPress={() => updateServerFilters(EMPTY_FILTERS)}
            />
          ) : null}
        </ScrollView>

        <OptionSheet
          visible={classroomSheetOpen}
          title="Classroom"
          selected={filters.classroom}
          options={[
            { value: '', label: 'All classrooms' },
            ...classrooms.map((name) => ({ value: name, label: name })),
          ]}
          note={
            classrooms.length === 0
              ? 'Classrooms appear here once they have alerts in this list.'
              : null
          }
          onSelect={(classroom) => setFilters({ ...filters, classroom })}
          onClose={() => setClassroomSheetOpen(false)}
        />

        {error && alerts.length > 0 ? (
          <View style={styles.banner}>
            <OfflineBanner lastUpdated={lastUpdated} />
          </View>
        ) : null}

        {loading ? (
          <LoadingScreen message="Loading classroom alerts…" />
        ) : error && alerts.length === 0 ? (
          <View style={styles.state}>
            <ScreenState
              icon="cloud-offline-outline"
              title="We couldn’t load classroom alerts."
              message="Check your connection and try again. Alerts aren’t lost while the app is offline."
              actionLabel="Try again"
              onAction={() => {
                setLoading(true);
                void load();
              }}
              tone="error"
            />
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <AlertCard
                alert={item}
                showSchool={showSchool}
                onPress={() =>
                  router.push({
                    pathname: '/alert/[id]',
                    params: { id: String(item.id) },
                  })
                }
              />
            )}
            contentContainerStyle={[
              styles.listContent,
              filtered.length === 0 && styles.emptyListContent,
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => load(true)}
                tintColor={palette.textMuted}
                colors={[palette.link]}
              />
            }
            ListEmptyComponent={
              <ScreenState
                icon="checkmark-circle-outline"
                title={emptyTitle}
                message={emptyDetail}
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((palette) => ({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  header: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    gap: SPACE.lg,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
  },
  tab: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    marginBottom: -1,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabSelected: {
    borderBottomColor: palette.text,
  },
  tabLabel: {
    color: palette.textMuted,
    fontFamily: FONTS.medium,
    ...TYPE.body,
  },
  tabLabelSelected: {
    color: palette.text,
    fontFamily: FONTS.semibold,
  },
  filterBar: {
    flexGrow: 0,
  },
  filters: {
    gap: SPACE.sm,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
  },
  secondFilters: {
    paddingTop: 0,
  },
  banner: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  state: {
    padding: SPACE.lg,
  },
  listContent: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.xxl,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
}));
