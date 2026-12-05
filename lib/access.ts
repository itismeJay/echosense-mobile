export type AppTab = 'home' | 'alerts' | 'reports' | 'classrooms' | 'profile';

export interface AccessUser {
  role: string;
  is_super_admin?: boolean;
}

export function isAdmin(user: AccessUser | null | undefined): boolean {
  return Boolean(user && (user.is_super_admin || user.role === 'admin'));
}

/** The older charts read /logs/stats; counselors and admins only. Reports are for everyone. */
export function canViewReports(user: AccessUser | null | undefined): boolean {
  return Boolean(user && (isAdmin(user) || user.role === 'counselor'));
}

/** Classrooms and adding a box by QR: school admins and super admins. */
export function canManageClassrooms(user: AccessUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canViewSystemInfo(user: AccessUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canViewTechnicalDetails(
  user: AccessUser | null | undefined
): boolean {
  return isAdmin(user);
}

/** Super admins see every school, so each alert shows its school. */
export function showsSchoolOnAlerts(user: AccessUser | null | undefined): boolean {
  return Boolean(user?.is_super_admin);
}

/**
 * Tabs in display order. Everyone: Home, Alerts, Reports and Settings (the profile
 * screen); admins also Classrooms. System info opens from Settings.
 */
export function visibleTabs(user: AccessUser | null | undefined): AppTab[] {
  const tabs: AppTab[] = ['home', 'alerts', 'reports'];
  if (canManageClassrooms(user)) tabs.push('classrooms');
  tabs.push('profile');
  return tabs;
}

/**
 * Teachers see only the alerts of the classrooms their school administrator gave them
 * (the backend filters /alerts). Said when their list is empty; null for everyone else.
 */
export function teacherRoomsNote(user: AccessUser | null | undefined): string | null {
  if (!user || user.is_super_admin || user.role !== 'staff') return null;
  return 'You get alerts only from your own classrooms. If you expect alerts, ask your school administrator to check your rooms.';
}

export function roleLabel(user: AccessUser | null | undefined): string {
  if (user?.is_super_admin) return 'Super administrator';
  switch ((user?.role ?? '').toLowerCase()) {
    case 'admin':
      return 'School administrator';
    case 'counselor':
      return 'Guidance counselor';
    case 'staff':
      return 'Teacher';
    default:
      return 'Staff';
  }
}
