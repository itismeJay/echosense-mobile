import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { makeStyles } from '../../lib/useTheme';
import RoomView from '../../components/RoomView';
import { Button } from '../../components/ui';

/** One classroom, opened from the school overview's Rooms by risk. */
export default function RoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useStyles();
  const back = (
    <Button
      label="Whole school"
      icon="chevron-back"
      variant="quiet"
      style={styles.back}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
    />
  );
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <RoomView
        key={id}
        classroomId={id}
        heading={(room) => room}
        emptyMessage="This classroom is not available."
        header={back}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((palette) => ({
  safe: { flex: 1, backgroundColor: palette.background },
  back: { alignSelf: 'flex-start', marginLeft: -8 },
}));
