// The signed-in user's own phone notifications (GET/PATCH /me/notification-settings).

export type NotifyLevel = 'low' | 'medium' | 'high';
export type NotificationSettings = Record<NotifyLevel, boolean>;

export const NOTIFY_LEVELS: { level: NotifyLevel; title: string; description: string }[] = [
  {
    level: 'high',
    title: 'High',
    description: 'Threats and alerts that need prompt action. Keep this on.',
  },
  {
    level: 'medium',
    title: 'Medium',
    description: 'Possible verbal aggression that may need attention.',
  },
  {
    level: 'low',
    title: 'Low',
    description: 'Possible minor concerns, for your awareness.',
  },
];

export const ALWAYS_IN_APP_NOTE =
  'You’ll always see every alert in the app; these only control phone notifications.';

export const HIGH_OFF_CONFIRM = {
  title: 'Turn off High notifications?',
  message:
    'Your phone won’t notify you about threats or alerts that need prompt action. You’ll still see them in the app.',
  confirm: 'Turn off',
  cancel: 'Keep on',
};

export function parseNotificationSettings(value: unknown): NotificationSettings {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Unexpected notification settings');
  }
  const record = value as Record<string, unknown>;
  const read = (key: string) => {
    if (typeof record[key] !== 'boolean') throw new Error('Unexpected notification settings');
    return record[key] as boolean;
  };
  return { low: read('notify_low'), medium: read('notify_medium'), high: read('notify_high') };
}

/** The PATCH body for one switch. */
export function settingsPatch(level: NotifyLevel, on: boolean): Record<string, boolean> {
  return { [`notify_${level}`]: on };
}

/** Turning High off asks first; everything else saves straight away. */
export function needsConfirmation(level: NotifyLevel, on: boolean): boolean {
  return level === 'high' && !on;
}
