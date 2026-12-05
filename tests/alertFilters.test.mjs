import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SCHOOLS_LABEL,
  EMPTY_FILTERS,
  alertQueryParams,
  classroomLabel,
  classroomOptions,
  classroomsInSchool,
  dayOf,
  filterAlerts,
  filtersActive,
  formatDay,
  localDay,
  parseDay,
  parseSchools,
  schoolLabel,
  showsClassroomFilter,
  showsSchoolFilter,
  statsQueryParams,
  withFrom,
  withTo,
} from '../lib/alertFilters.ts';

const staff = { role: 'staff', is_super_admin: false };
const counselor = { role: 'counselor', is_super_admin: false };
const admin = { role: 'admin', is_super_admin: false };
const superAdmin = { role: 'admin', is_super_admin: true };

/** created_at for a local day and hour, so tests pass in any time zone. */
const at = (year, month, day, hour = 12) => new Date(year, month - 1, day, hour).toISOString();

const alert = (id, overrides = {}) => ({
  id,
  severity: 'high',
  classroom_name: 'Grade 6',
  location: '',
  created_at: at(2026, 11, 5),
  ...overrides,
});

test('classroom filter: always for admins, counselors and super admins', () => {
  for (const user of [admin, counselor, superAdmin]) {
    for (const count of [0, 1, 2, 9]) assert.equal(showsClassroomFilter(user, count), true);
  }
});

test('classroom filter: teachers only when their alerts come from more than one room', () => {
  assert.equal(showsClassroomFilter(staff, 0), false);
  assert.equal(showsClassroomFilter(staff, 1), false);
  assert.equal(showsClassroomFilter(staff, 2), true);
  assert.equal(showsClassroomFilter(null, 5), false);
});

test('school filter: super admins only', () => {
  assert.equal(showsSchoolFilter(superAdmin), true);
  for (const user of [admin, counselor, staff, null, undefined]) {
    assert.equal(showsSchoolFilter(user), false);
  }
});

test('classroom labels match the alert card, and options are unique and A to Z', () => {
  assert.equal(classroomLabel({ classroom_name: ' Room 2 ', location: 'x' }), 'Room 2');
  assert.equal(classroomLabel({ classroom_name: null, location: 'Hall' }), 'Hall');
  assert.equal(classroomLabel({ classroom_name: '', location: '' }), 'Classroom unavailable');
  const alerts = [
    alert(1, { classroom_name: 'Grade 6' }),
    alert(2, { classroom_name: 'Grade 1' }),
    alert(3, { classroom_name: 'Grade 6' }),
  ];
  assert.deepEqual(classroomOptions(alerts), ['Grade 1', 'Grade 6']);
  // A chosen room stays listed even when no alert in the list has it any more.
  assert.deepEqual(classroomOptions(alerts, 'Library'), ['Grade 1', 'Grade 6', 'Library']);
});

test('filterAlerts applies severity, classroom and the date range (inclusive)', () => {
  const alerts = [
    alert(1, { severity: 'high', classroom_name: 'A', created_at: at(2026, 11, 1) }),
    alert(2, { severity: 'medium', classroom_name: 'B', created_at: at(2026, 11, 3, 0) }),
    alert(3, { severity: 'High', classroom_name: 'A', created_at: at(2026, 11, 5, 23) }),
    alert(4, { severity: 'low', classroom_name: 'B', created_at: 'not a date' }),
  ];
  const ids = (filters) => filterAlerts(alerts, { ...EMPTY_FILTERS, ...filters }).map((a) => a.id);
  assert.deepEqual(ids({}), [1, 2, 3, 4]);
  assert.deepEqual(ids({ severity: 'high' }), [1, 3]);
  assert.deepEqual(ids({ classroom: 'B' }), [2, 4]);
  assert.deepEqual(ids({ from: '2026-11-03' }), [2, 3]);
  assert.deepEqual(ids({ to: '2026-11-03' }), [1, 2]);
  assert.deepEqual(ids({ from: '2026-11-03', to: '2026-11-05' }), [2, 3]);
  assert.deepEqual(ids({ severity: 'high', classroom: 'A', from: '2026-11-02' }), [3]);
});

test('alert query params: tab status, school only for super admins, To day included', () => {
  assert.deepEqual(alertQueryParams('all', EMPTY_FILTERS, true), {});
  assert.deepEqual(alertQueryParams('needs-review', EMPTY_FILTERS, false), { status: 'active' });
  assert.deepEqual(alertQueryParams('all', { ...EMPTY_FILTERS, schoolId: 's1' }, true), {
    school_id: 's1',
  });
  // Someone who isn't a super admin never sends a school, even with one set.
  assert.deepEqual(alertQueryParams('all', { ...EMPTY_FILTERS, schoolId: 's1' }, false), {});
  assert.deepEqual(
    alertQueryParams('needs-review', { from: '2026-11-01', to: '2026-11-05', schoolId: '' }, false),
    {
      status: 'active',
      date_from: new Date(2026, 10, 1).toISOString(),
      // The backend's date_to is exclusive, so the next day's midnight keeps Nov 5.
      date_to: new Date(2026, 10, 6).toISOString(),
    }
  );
  // The last day of a month rolls over correctly.
  assert.equal(
    alertQueryParams('all', { from: '', to: '2026-12-31', schoolId: '' }, false).date_to,
    new Date(2027, 0, 1).toISOString()
  );
  // Garbage dates are ignored rather than sent.
  assert.deepEqual(alertQueryParams('all', { from: 'soon', to: '2026-02-30', schoolId: '' }, false), {});
});

test('stats query params send a school only for super admins', () => {
  assert.deepEqual(statsQueryParams('', true), {});
  assert.deepEqual(statsQueryParams('s1', true), { school_id: 's1' });
  assert.deepEqual(statsQueryParams('s1', false), {});
});

test('days: parse, format and round-trip in local time', () => {
  assert.equal(parseDay('2026-02-30'), null);
  assert.equal(parseDay('2026-1-5'), null);
  assert.equal(parseDay(''), null);
  assert.equal(dayOf(parseDay('2026-11-05')), '2026-11-05');
  assert.equal(localDay(at(2026, 11, 5, 23)), '2026-11-05');
  assert.equal(localDay('nope'), '');
  assert.equal(localDay(null), '');
  assert.equal(formatDay('2026-11-05'), 'Nov 5, 2026');
  assert.equal(formatDay('bad'), '');
});

test('From and To never cross: moving one past the other moves both', () => {
  const base = { ...EMPTY_FILTERS, from: '2026-11-03', to: '2026-11-05' };
  assert.deepEqual(withFrom(base, '2026-11-09'), { ...base, from: '2026-11-09', to: '2026-11-09' });
  assert.deepEqual(withTo(base, '2026-11-01'), { ...base, from: '2026-11-01', to: '2026-11-01' });
  assert.deepEqual(withFrom(base, '2026-11-04'), { ...base, from: '2026-11-04' });
  assert.deepEqual(withFrom(base, ''), { ...base, from: '' });
  assert.deepEqual(withTo(base, ''), { ...base, to: '' });
});

test('filtersActive notices every filter', () => {
  assert.equal(filtersActive(EMPTY_FILTERS), false);
  for (const change of [
    { severity: 'low' },
    { classroom: 'A' },
    { from: '2026-11-01' },
    { to: '2026-11-01' },
    { schoolId: 's1' },
  ]) {
    assert.equal(filtersActive({ ...EMPTY_FILTERS, ...change }), true, JSON.stringify(change));
  }
});

test('schools: parsed A to Z, bad rows skipped, All schools by default', () => {
  const schools = parseSchools([
    { id: 'b', name: 'Zeta High', is_active: true },
    { id: 'a', name: ' Alpha School ', is_active: false },
    { id: 7, name: 'bad id' },
    { id: 'c', name: '   ' },
    null,
  ]);
  assert.deepEqual(schools, [
    { id: 'a', name: 'Alpha School', is_active: false },
    { id: 'b', name: 'Zeta High', is_active: true },
  ]);
  assert.throws(() => parseSchools({ detail: 'nope' }));
  assert.equal(schoolLabel(schools, ''), ALL_SCHOOLS_LABEL);
  assert.equal(ALL_SCHOOLS_LABEL, 'All schools');
  assert.equal(schoolLabel(schools, 'b'), 'Zeta High');
  // A school that disappeared falls back to All schools rather than an id.
  assert.equal(schoolLabel(schools, 'gone'), ALL_SCHOOLS_LABEL);
});

test('classroomsInSchool keeps every school for All schools', () => {
  const rooms = [
    { id: '1', school_id: 'a' },
    { id: '2', school_id: 'b' },
    { id: '3', school_id: 'a' },
  ];
  assert.deepEqual(classroomsInSchool(rooms, '').map((r) => r.id), ['1', '2', '3']);
  assert.deepEqual(classroomsInSchool(rooms, 'a').map((r) => r.id), ['1', '3']);
  assert.deepEqual(classroomsInSchool(rooms, 'zzz'), []);
});
