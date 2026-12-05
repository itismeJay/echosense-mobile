import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenState from '../../components/ScreenState';
import { Button, Card, Notice, ScreenHeader, TextField } from '../../components/ui';
import { canManageClassrooms } from '../../lib/access';
import { claimDevice, fetchClassrooms, fetchDevice, fetchOnlineDevices, fetchRoomDevices } from '../../lib/api';
import {
  CAMERA_TEXT,
  SETUP_PHASE_TEXT,
  cameraView,
  checkTypedCodes,
  claimErrorText,
  lifecycleOf,
  parseClaimQr,
  setupPhase,
  type ClaimCodes,
  type Classroom,
  type RoomDevice,
  type SetupPhase,
} from '../../lib/deviceSetup';
import { FONTS, RADIUS, SPACE, TYPE } from '../../lib/theme';
import { makeStyles, useTheme } from '../../lib/useTheme';
import { AuthContext } from '../_layout';

const POLL_MS = 3000;

type Mode = { kind: 'room' } | { kind: 'scan' } | { kind: 'type' } | { kind: 'status'; device: RoomDevice };

function errorText(caught: unknown): string {
  if (isAxiosError(caught)) {
    return claimErrorText(caught.response?.status, caught.response?.data?.detail);
  }
  return caught instanceof Error ? caught.message : 'The box was not added. Try again.';
}

/** Live status after a box is added: waiting for the box, then online. */
function SetupStatus({ device, classroomId, onDone }: { device: RoomDevice; classroomId: string; onDone: () => void }) {
  const styles = useStyles();
  const palette = useTheme();
  const [phase, setPhase] = useState<SetupPhase>('waiting');

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      try {
        const [current, online] = await Promise.all([fetchDevice(device.id), fetchOnlineDevices()]);
        if (cancelled) return;
        const next = setupPhase(current, classroomId, online.get(device.id));
        setPhase(next);
        if (next === 'online' || next === 'gone') return;
      } catch {
        // Keep checking; a dropped request should not end the wait.
      }
      if (!cancelled) timer = setTimeout(() => void check(), POLL_MS);
    };
    void check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [device.id, classroomId]);

  const text = SETUP_PHASE_TEXT[phase];
  const done = phase === 'online';
  return (
    <Card>
      <View style={styles.statusRow} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${text.title}. ${text.message}`}>
        {done ? (
          <Ionicons name="checkmark-circle" size={28} color={palette.link} />
        ) : (
          <ActivityIndicator size="small" color={palette.textMuted} />
        )}
        <View style={styles.flex}>
          <Text style={styles.statusTitle}>{text.title}</Text>
          <Text style={styles.body}>{text.message}</Text>
        </View>
      </View>
      <Text style={styles.small}>Box {device.device_code} is in this classroom now.</Text>
      <Button label={done ? 'Done' : 'Close'} variant={done ? 'primary' : 'secondary'} onPress={onDone} />
    </Card>
  );
}

export default function ClassroomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const classroomId = String(id ?? '');
  const { user } = useContext(AuthContext);
  const styles = useStyles();
  const palette = useTheme();
  const allowed = canManageClassrooms(user);
  const [room, setRoom] = useState<Classroom | null>(null);
  const [devices, setDevices] = useState<RoomDevice[] | null>(null);
  const [online, setOnline] = useState<Map<string, boolean>>(new Map());
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: 'room' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [deviceCode, setDeviceCode] = useState('');
  const [claimCode, setClaimCode] = useState('');
  const [permission, requestPermission] = useCameraPermissions();
  const scanned = useRef(false);

  const load = useCallback(async () => {
    try {
      const [rooms, roomDevices, status] = await Promise.all([
        fetchClassrooms(),
        fetchRoomDevices(classroomId),
        fetchOnlineDevices().catch(() => new Map<string, boolean>()),
      ]);
      setRoom(rooms.find((item) => item.id === classroomId) ?? null);
      setDevices(roomDevices);
      setOnline(status);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [classroomId]);

  useEffect(() => {
    if (allowed && classroomId) void load();
  }, [allowed, classroomId, load]);

  const claim = async (codes: ClaimCodes) => {
    setPending(true);
    setError('');
    try {
      const device = await claimDevice(classroomId, codes);
      setMode({ kind: 'status', device });
      setDeviceCode('');
      setClaimCode('');
      void load();
    } catch (caught) {
      setError(errorText(caught));
      scanned.current = false;
    } finally {
      setPending(false);
    }
  };

  const onBarcode = (result: BarcodeScanningResult) => {
    if (scanned.current || pending) return;
    const codes = parseClaimQr(result.data);
    if (!codes) {
      setError('That QR code is not an EchoSense box sticker. Point the camera at the sticker on the box.');
      return;
    }
    scanned.current = true;
    void claim(codes);
  };

  const startScan = () => {
    scanned.current = false;
    setError('');
    setMode({ kind: 'scan' });
  };

  if (!allowed) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ScreenState
            icon="lock-closed-outline"
            title="Classrooms are for administrators."
            actionLabel="Go to alerts"
            onAction={() => router.replace('/alerts')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const back = (
    <Pressable accessibilityRole="button" accessibilityLabel="Back to classrooms" onPress={() => router.replace('/classrooms')} style={styles.back}>
      <Ionicons name="chevron-back" size={20} color={palette.text} />
      <Text style={styles.backText}>Classrooms</Text>
    </Pressable>
  );

  if (failed && !room) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          {back}
          <ScreenState tone="error" icon="cloud-offline-outline" title="This classroom couldn't be loaded." message="Check the internet connection, then try again." actionLabel="Try again" onAction={() => void load()} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const camera = cameraView(permission);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {back}
        <ScreenHeader title={room?.name ?? 'Classroom'} subtitle={room ? room.school_name : 'Loading…'} />

        {mode.kind === 'status' ? (
          <SetupStatus device={mode.device} classroomId={classroomId} onDone={() => { setMode({ kind: 'room' }); void load(); }} />
        ) : mode.kind === 'scan' ? (
          <Card>
            <Text style={styles.statusTitle}>Scan the box&apos;s QR sticker</Text>
            {camera === 'ready' ? (
              <View style={styles.cameraFrame}>
                {pending ? (
                  <View style={styles.cameraBusy}>
                    <ActivityIndicator color={palette.onBrand} />
                    <Text style={styles.cameraBusyText}>Adding the box…</Text>
                  </View>
                ) : (
                  <CameraView
                    style={styles.camera}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={onBarcode}
                    accessibilityLabel="Camera view for scanning the box sticker"
                  />
                )}
              </View>
            ) : camera === 'checking' ? (
              <ActivityIndicator color={palette.textMuted} />
            ) : (
              <View style={styles.permission}>
                <Text style={styles.statusTitle}>{CAMERA_TEXT[camera].title}</Text>
                <Text style={styles.body}>{CAMERA_TEXT[camera].message}</Text>
                <Button
                  label={CAMERA_TEXT[camera].action}
                  variant="primary"
                  icon="camera-outline"
                  onPress={() => (camera === 'ask' ? void requestPermission() : void Linking.openSettings())}
                />
              </View>
            )}
            {error ? <Notice tone="danger">{error}</Notice> : null}
            <Button label="Type code instead" icon="keypad-outline" onPress={() => { setError(''); setMode({ kind: 'type' }); }} />
            <Button label="Cancel" variant="quiet" onPress={() => setMode({ kind: 'room' })} />
          </Card>
        ) : mode.kind === 'type' ? (
          <Card>
            <Text style={styles.statusTitle}>Type the codes from the sticker</Text>
            <TextField label="Device code" hint="For example es-7k3m." autoCapitalize="none" autoCorrect={false} value={deviceCode} onChangeText={setDeviceCode} maxLength={100} />
            <TextField label="Setup code" hint="12 letters and numbers, for example ABCD-EFGH-JKMN." autoCapitalize="characters" autoCorrect={false} value={claimCode} onChangeText={setClaimCode} maxLength={20} />
            {error ? <Notice tone="danger">{error}</Notice> : null}
            <Button
              label="Add box"
              variant="primary"
              pending={pending}
              onPress={() => {
                const checked = checkTypedCodes(deviceCode, claimCode);
                if (!checked.ok) {
                  setError(checked.error);
                  return;
                }
                void claim(checked.codes);
              }}
            />
            <Button label="Scan QR instead" icon="scan-outline" onPress={startScan} />
            <Button label="Cancel" variant="quiet" onPress={() => setMode({ kind: 'room' })} />
          </Card>
        ) : (
          <>
            <Card>
              <Text style={styles.statusTitle}>Boxes in this classroom</Text>
              {!devices ? (
                <ActivityIndicator color={palette.textMuted} />
              ) : devices.length === 0 ? (
                <Text style={styles.body}>No box yet. Add the classroom&apos;s EchoSense box by scanning its sticker.</Text>
              ) : (
                devices.map((device) => {
                  const status = lifecycleOf(device);
                  const label =
                    status === 'claimed'
                      ? SETUP_PHASE_TEXT.waiting.title
                      : status === 'disabled'
                        ? 'Turned off'
                        : online.get(device.id)
                          ? 'Online'
                          : 'Offline';
                  return (
                    <View key={device.id} style={styles.device} accessible accessibilityLabel={`${device.display_name}: ${label}`}>
                      <Text style={styles.name}>{device.display_name}</Text>
                      <Text style={styles.small}>
                        {device.device_code} · {label}
                      </Text>
                    </View>
                  );
                })
              )}
            </Card>
            {room?.is_active === false ? (
              <Notice>This classroom is not in use, so boxes can&apos;t be added to it.</Notice>
            ) : (
              <Button label="Add device" variant="primary" icon="scan-outline" onPress={startScan} />
            )}
            <Text style={styles.small}>Move or remove boxes in the EchoSense web dashboard.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((palette) => ({
  safe: { flex: 1, backgroundColor: palette.background },
  center: { flex: 1, justifyContent: 'center', padding: SPACE.lg },
  content: { padding: SPACE.lg, gap: SPACE.md, paddingBottom: SPACE.xxl },
  flex: { flex: 1 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: SPACE.xs },
  backText: { ...TYPE.body, fontFamily: FONTS.medium, color: palette.text },
  statusRow: { flexDirection: 'row', gap: SPACE.md, alignItems: 'flex-start', marginBottom: SPACE.md },
  statusTitle: { ...TYPE.bodyLarge, fontFamily: FONTS.semibold, color: palette.text, marginBottom: SPACE.sm },
  body: { ...TYPE.body, fontFamily: FONTS.regular, color: palette.textMuted },
  small: { ...TYPE.small, fontFamily: FONTS.regular, color: palette.textMuted, marginBottom: SPACE.sm },
  name: { ...TYPE.body, fontFamily: FONTS.semibold, color: palette.text },
  device: { paddingVertical: SPACE.sm, borderTopWidth: 1, borderTopColor: palette.line },
  cameraFrame: {
    aspectRatio: 1,
    width: '100%',
    overflow: 'hidden',
    borderRadius: RADIUS.panel,
    backgroundColor: '#000',
    marginBottom: SPACE.md,
  },
  camera: { flex: 1 },
  cameraBusy: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.sm },
  cameraBusyText: { ...TYPE.body, fontFamily: FONTS.medium, color: palette.onBrand },
  permission: { gap: SPACE.sm, marginBottom: SPACE.md },
}));
