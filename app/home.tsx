import React, { useContext, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { teacherRoomsNote } from '../lib/access';
import { homeScope } from '../lib/dashboard';
import { makeStyles } from '../lib/useTheme';
import RoomView from '../components/RoomView';
import SchoolFilter from '../components/SchoolFilter';
import SchoolView from '../components/SchoolView';
import { AuthContext } from './_layout';

/** Teachers: their own classroom. Counselors and admins: the whole school. */
export default function HomeScreen() {
  const { user } = useContext(AuthContext);
  const styles = useStyles();
  const [schoolId, setSchoolId] = useState('');
  if (!user || user.must_change_password) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {homeScope(user) === 'room' ? (
        <RoomView
          key={user.id}
          heading={(room) => `My classroom: ${room}`}
          emptyMessage={
            teacherRoomsNote(user) ??
            'Ask your school administrator to assign you to a classroom.'
          }
        />
      ) : (
        <SchoolView
          key={`${user.id}-${schoolId}`}
          schoolId={schoolId}
          schoolName={user.is_super_admin && !schoolId ? 'All schools' : undefined}
          filter={<SchoolFilter user={user} value={schoolId} onChange={setSchoolId} />}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((palette) => ({
  safe: { flex: 1, backgroundColor: palette.background },
}));
