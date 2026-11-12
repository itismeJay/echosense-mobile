import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FONTS, RADIUS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';

export interface SheetOption {
  value: string;
  label: string;
}

/** A bottom sheet listing choices, e.g. every classroom or school. */
export default function OptionSheet({
  visible,
  title,
  options,
  selected,
  note,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: SheetOption[];
  selected: string;
  /** Shown under the list, e.g. when the list couldn't be loaded. */
  note?: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const palette = useTheme();
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismiss}
          accessibilityRole="button"
          accessibilityLabel={`Close ${title}`}
          onPress={onClose}
        />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.close}
            >
              <Ionicons name="close" size={22} color={palette.textMuted} />
            </Pressable>
          </View>
          <ScrollView style={styles.list}>
            {options.map((option) => {
              const isSelected = option.value === selected;
              return (
                <Pressable
                  key={option.value || '__all__'}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={option.label}
                  onPress={() => {
                    onSelect(option.value);
                    onClose();
                  }}
                  style={styles.row}
                >
                  <Text style={[styles.rowLabel, isSelected && styles.rowLabelSelected]}>
                    {option.label}
                  </Text>
                  {isSelected ? <Ionicons name="checkmark" size={20} color={palette.link} /> : null}
                </Pressable>
              );
            })}
            {note ? <Text style={styles.note}>{note}</Text> : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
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
    maxHeight: '70%',
    backgroundColor: palette.surface,
    borderTopLeftRadius: RADIUS.panel,
    borderTopRightRadius: RADIUS.panel,
    paddingBottom: SPACE.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.sm,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
  },
  title: {
    color: palette.text,
    fontFamily: FONTS.semibold,
    ...TYPE.bodyLarge,
  },
  close: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: SPACE.lg,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
  },
  rowLabel: {
    flex: 1,
    color: palette.text,
    fontFamily: FONTS.regular,
    ...TYPE.body,
  },
  rowLabelSelected: {
    fontFamily: FONTS.semibold,
  },
  note: {
    paddingVertical: SPACE.md,
    color: palette.textMuted,
    fontFamily: FONTS.regular,
    ...TYPE.small,
  },
}));
