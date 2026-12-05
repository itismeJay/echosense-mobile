import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { fetchNotificationSettings, updateNotificationSettings } from '../lib/api';
import {
  ALWAYS_IN_APP_NOTE,
  HIGH_OFF_CONFIRM,
  NOTIFY_LEVELS,
  needsConfirmation,
  type NotificationSettings,
  type NotifyLevel,
} from '../lib/notificationSettings';
import { FONTS, SPACE, TYPE } from '../lib/theme';
import { makeStyles, useTheme } from '../lib/useTheme';
import { Button, Card, Divider, Notice, SectionTitle } from './ui';

/** Low / Medium / High phone notifications for the signed-in user. Saves on each switch. */
export default function MyNotifications() {
  const palette = useTheme();
  const styles = useStyles();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [saving, setSaving] = useState<NotifyLevel | null>(null);
  const [message, setMessage] = useState<{ tone: 'neutral' | 'danger'; text: string } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setSettings(await fetchNotificationSettings());
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(level: NotifyLevel, on: boolean) {
    if (!settings) return;
    const before = settings;
    setSettings({ ...settings, [level]: on });
    setSaving(level);
    setMessage(null);
    try {
      setSettings(await updateNotificationSettings(level, on));
      setMessage({ tone: 'neutral', text: 'Saved.' });
    } catch {
      setSettings(before);
      setMessage({ tone: 'danger', text: 'Couldn’t save. Check your connection and try again.' });
    } finally {
      setSaving(null);
    }
  }

  function change(level: NotifyLevel, on: boolean) {
    if (!needsConfirmation(level, on)) {
      void save(level, on);
      return;
    }
    Alert.alert(HIGH_OFF_CONFIRM.title, HIGH_OFF_CONFIRM.message, [
      { text: HIGH_OFF_CONFIRM.cancel, style: 'cancel' },
      { text: HIGH_OFF_CONFIRM.confirm, style: 'destructive', onPress: () => void save(level, on) },
    ]);
  }

  return (
    <View style={styles.section}>
      <SectionTitle>My notifications</SectionTitle>
      <Card>
        {loadFailed ? (
          <>
            <Notice tone="danger">Couldn’t load your notification settings.</Notice>
            <Button label="Try again" onPress={load} />
          </>
        ) : (
          NOTIFY_LEVELS.map((item, index) => (
            <View key={item.level}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <View style={styles.copy}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.description}>{item.description}</Text>
                </View>
                <Switch
                  accessibilityLabel={`${item.title} notifications`}
                  accessibilityHint={item.description}
                  value={settings?.[item.level] ?? false}
                  disabled={!settings || saving !== null}
                  onValueChange={(on) => change(item.level, on)}
                  trackColor={{ false: palette.lineStrong, true: palette.brand }}
                  thumbColor={palette.surface}
                  ios_backgroundColor={palette.lineStrong}
                />
              </View>
            </View>
          ))
        )}
        <Text style={styles.note}>{ALWAYS_IN_APP_NOTE}</Text>
        {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      </Card>
    </View>
  );
}

const useStyles = makeStyles((palette) => ({
  section: { gap: SPACE.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  copy: { flex: 1, gap: 2 },
  title: {
    color: palette.text,
    fontFamily: FONTS.semibold,
    ...TYPE.bodyLarge,
  },
  description: {
    color: palette.textMuted,
    fontFamily: FONTS.regular,
    ...TYPE.small,
  },
  note: {
    color: palette.textMuted,
    fontFamily: FONTS.regular,
    ...TYPE.small,
  },
}));
