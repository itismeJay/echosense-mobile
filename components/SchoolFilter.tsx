import React, { useCallback, useEffect, useState } from 'react';
import { fetchSchools } from '../lib/api';
import {
  ALL_SCHOOLS_LABEL,
  schoolLabel,
  showsSchoolFilter,
  type FilterSubject,
  type SchoolOption,
} from '../lib/alertFilters';
import FilterPill from './FilterPill';
import OptionSheet from './OptionSheet';

/**
 * Super admins only: pick one school or All schools (the default). Renders nothing for
 * everyone else, whose data the backend already limits to their own school.
 */
export default function SchoolFilter({
  user,
  value,
  onChange,
}: {
  user: FilterSubject | null | undefined;
  value: string;
  onChange: (schoolId: string) => void;
}) {
  const enabled = showsSchoolFilter(user);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setSchools(await fetchSchools());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (enabled) void load();
    else setSchools([]);
  }, [enabled, load]);

  if (!enabled) return null;

  const label = schoolLabel(schools, value);
  return (
    <>
      <FilterPill
        label={label}
        selected={value !== ''}
        opensChoice
        accessibilityLabel={`School filter, ${label}`}
        onPress={() => {
          if (failed || schools.length === 0) void load();
          setOpen(true);
        }}
      />
      <OptionSheet
        visible={open}
        title="School"
        selected={value}
        options={[
          { value: '', label: ALL_SCHOOLS_LABEL },
          ...schools.map((school) => ({
            value: school.id,
            label: school.is_active ? school.name : `${school.name} (not active)`,
          })),
        ]}
        note={failed ? 'Schools couldn’t be loaded. Close this and try again.' : null}
        onSelect={onChange}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
