import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dayOf, formatDay, parseDay } from '../lib/alertFilters';
import { FONTS, RADIUS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useColorSchemeSetting } from '../lib/useTheme';
import FilterPill from './FilterPill';
import { Button } from './ui';

/**
 * The web's From / To date inputs. Android opens the system calendar (with Clear);
 * iOS opens a calendar in a sheet.
 */
export default function DateFilterPill({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: 'From' | 'To';
  value: string;
  min?: string;
  max?: string;
  onChange: (day: string) => void;
}) {
  const styles = useStyles();
  const scheme = useColorSchemeSetting();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  const minimumDate = min ? parseDay(min) ?? undefined : undefined;
  const maximumDate = max ? parseDay(max) ?? undefined : undefined;
  const current = (value && parseDay(value)) || maximumDate || new Date();
  const text = value ? `${label}: ${formatDay(value)}` : `${label}: Any date`;

  function open() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate,
        maximumDate,
        neutralButton: { label: 'Clear' },
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type === 'neutralButtonPressed') onChange('');
          else if (event.type === 'set' && date) onChange(dayOf(date));
        },
      });
      return;
    }
    setDraft(current);
    setIosOpen(true);
  }

  return (
    <>
      <FilterPill
        label={text}
        selected={value !== ''}
        opensChoice
        accessibilityLabel={`${label} date filter, ${value ? formatDay(value) : 'any date'}`}
        onPress={open}
      />
      {Platform.OS === 'ios' ? (
        <Modal visible={iosOpen} transparent animationType="slide" onRequestClose={() => setIosOpen(false)}>
          <View style={styles.backdrop}>
            <Pressable
              style={styles.dismiss}
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={() => setIosOpen(false)}
            />
            <SafeAreaView edges={['bottom']} style={styles.sheet}>
              <Text accessibilityRole="header" style={styles.title}>
                {label} date
              </Text>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                themeVariant={scheme}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(_event, date) => {
                  if (date) setDraft(date);
                }}
              />
              <View style={styles.actions}>
                <Button
                  label="Any date"
                  variant="quiet"
                  onPress={() => {
                    onChange('');
                    setIosOpen(false);
                  }}
                />
                <Button
                  label="Done"
                  variant="primary"
                  onPress={() => {
                    onChange(dayOf(draft));
                    setIosOpen(false);
                  }}
                />
              </View>
            </SafeAreaView>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const useStyles = makeStyles((palette) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  dismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: palette.surface,
    borderTopLeftRadius: RADIUS.panel,
    borderTopRightRadius: RADIUS.panel,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  title: {
    color: palette.text,
    fontFamily: FONTS.semibold,
    ...TYPE.bodyLarge,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACE.sm,
  },
}));
