import {
  ScrollView, View, Text, StyleSheet, TouchableOpacity, Switch, Alert, Linking, AppState, StatusBar,
} from 'react-native';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Mail, Phone, Briefcase, Building2, IdCard, ShieldCheck,
  LogOut, ChevronRight, UserCog, HardDrive, BellRing,
} from 'lucide-react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import Avatar from '../../components/common/Avatar';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { useDriveStore } from '../../store/driveStore';
import {
  clearDeviceOnLogout,
  getDeviceId,
  getDevicePushToken,
  getDeviceTokens,
  SaveDeviceToken,
  removeDeviceToken,
} from '../../service/notificationService';

const ROLE_BY_USERTYPE = {
  1: 'Admin',
  2: 'Manager',
  3: 'Employee',
};

const APP_VERSION = Constants?.expoConfig?.version || '';
const YEAR = new Date().getFullYear();

const confirmSwitchDevice = () =>
  new Promise((resolve) => {
    Alert.alert(
      'Notifications on another device',
      'Notifications are currently active on another device. Switch them to this device?',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Switch', onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });

function InfoRow({ icon: Icon, label, value, isLast }) {
  return (
    <View style={[styles.row, isLast && styles.rowLast]}>
      <View style={styles.rowIcon}>
        <Icon size={16} color={Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const company = useAuthStore((s) => s.company);
  const logout = useAuthStore((s) => s.logout);

  const [logoutOpen, setLogoutOpen] = useState(false);

  // Notification state
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [loadingNotif, setLoadingNotif] = useState(false);
  const busyRef = useRef(false);

  const compcd = company?.id;
  const usercd = user?.id ?? user?.usercd;

  const displayName = user?.name || 'User';
  const displayEmail = user?.email || '';
  const displayPhone = user?.phone || '';
  const displayEmployeeId = user?.employeeId || '';
  const displayCompany = company?.name || '';
  const roleLabel = ROLE_BY_USERTYPE[user?.usertypecd] || '—';
  const isAdmin = user?.usernm === 'admin';

  const driveStatus = useDriveStore((s) => s.status);
  const checkDrive = useDriveStore((s) => s.check);
  const isDriveReady = driveStatus === 'ready';

  const departmentLabel = user?.department_name || (user?.departmentcd ? `#${user.departmentcd}` : '');
  const designationLabel = user?.designation_name || (user?.designation_id ? `#${user.designation_id}` : '');

  // Only rows that have a value
  const detailRows = useMemo(
    () => [
      { icon: IdCard, label: 'Employee ID', value: displayEmployeeId },
      { icon: Briefcase, label: 'Designation', value: designationLabel },
      { icon: Building2, label: 'Department', value: departmentLabel },
      { icon: Mail, label: 'Email', value: displayEmail },
      { icon: Phone, label: 'Contact', value: displayPhone },
      { icon: UserCog, label: 'Login ID', value: user?.loginid || user?.usernm || '' },
    ].filter((r) => !!r.value),
    [displayEmployeeId, designationLabel, departmentLabel, displayEmail, displayPhone, user?.loginid, user?.usernm]
  );

  useEffect(() => {
    if (isAdmin) checkDrive(company);
  }, [isAdmin, company?.id]);

  // Looks up what the server has saved for this user
  const fetchSaved = useCallback(async () => {
    const [myId, rows] = await Promise.all([
      getDeviceId(),
      getDeviceTokens({ compcd, usercds: [usercd] }),
    ]);
    const saved = rows.find((r) => r.usercd === String(usercd)) || null;
    // Same rule as checkDeviceOnLogin: no saved deviceid counts as this device
    const isThisDevice =
      !!saved && (!saved.deviceid || !myId || saved.deviceid === myId);
    return { saved, myId, isThisDevice };
  }, [compcd, usercd]);

  // ON only if permission is granted AND this phone's token is saved on the server
  const syncNotificationState = useCallback(async () => {
    if (busyRef.current) return;
    if (!compcd || !usercd) {
      setNotificationsEnabled(false);
      return;
    }
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        setNotificationsEnabled(false);
        return;
      }
      const { saved, isThisDevice } = await fetchSaved();
      setNotificationsEnabled(!!saved?.token && isThisDevice);
    } catch (e) {
      // Network error: keep the current state
      console.warn('[NOTIF SYNC] Failed:', e?.message || e);
    }
  }, [compcd, usercd, fetchSaved]);

  // Sync on mount and every time the app returns to the foreground
  useEffect(() => {
    syncNotificationState();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNotificationState();
    });
    return () => sub.remove();
  }, [syncNotificationState]);

  const handleToggleNotifications = async (value) => {
    if (busyRef.current) return;
    if (!compcd || !usercd) {
      Alert.alert('Error', 'User or company not found. Please log in again.');
      return;
    }

    busyRef.current = true;
    setLoadingNotif(true);

    try {
      if (value) {
        // TURN ON
        const token = await getDevicePushToken(); // requests permission internally

        if (!token) {
          const { status } = await Notifications.getPermissionsAsync();
          if (status !== 'granted') {
            Alert.alert(
              'Notifications Disabled',
              'Please enable notifications in your device settings to receive updates.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings() },
              ],
            );
          } else {
            Alert.alert(
              'Notifications Unavailable',
              'Could not get a push token. Check your internet connection and try again.',
            );
          }
          setNotificationsEnabled(false);
          return;
        }

        // Another phone already holds the registration: ask before taking over
        const { saved, isThisDevice } = await fetchSaved();
        if (saved?.token && !isThisDevice) {
          const ok = await confirmSwitchDevice();
          if (!ok) {
            setNotificationsEnabled(false);
            return;
          }
        }

        await SaveDeviceToken({ compcd, usercd, pushtoken: token });
        setNotificationsEnabled(true);
      } else {
        // TURN OFF: only remove if the saved registration is THIS phone
        const { saved, isThisDevice } = await fetchSaved();
        if (saved && isThisDevice) {
          await removeDeviceToken({ compcd, usercd });
        }
        setNotificationsEnabled(false);
      }
    } catch (error) {
      console.warn('Notification toggle failed:', error);
      Alert.alert('Error', 'Could not update notification settings.');
      busyRef.current = false;
      await syncNotificationState(); // revert the switch to the real state
    } finally {
      busyRef.current = false;
      setLoadingNotif(false);
    }
  };

  const handleLogout = async () => {
    setLogoutOpen(false);
    useDriveStore.getState().reset();

    await Promise.race([
      clearDeviceOnLogout({ compcd, usercd }),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);

    logout();
    router.replace('/login/company');
  };

  const handleSetupDrive = () => {
    router.push('/settings/google-drive');
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={[styles.hero, { paddingTop: insets.top + 24 }]}>
          <View pointerEvents="none" style={styles.heroCircleA} />
          <View pointerEvents="none" style={styles.heroCircleB} />
          <View pointerEvents="none" style={styles.heroCircleC} />
          <View pointerEvents="none" style={styles.heroGloss} />

          <View style={styles.avatarRing}>
            <Avatar name={displayName} size={84} />
          </View>

          <Text style={styles.heroName} numberOfLines={2}>{displayName}</Text>
          {displayCompany ? (
            <Text style={styles.heroCompany} numberOfLines={1}>{displayCompany}</Text>
          ) : null}

          <View style={styles.rolePill}>
            <ShieldCheck size={13} color="#fff" />
            <Text style={styles.rolePillText}>{roleLabel}</Text>
          </View>
        </View>

        {/* Employee Details (overlaps hero) */}
        {detailRows.length > 0 && (
          <View style={[styles.section, { marginTop: -28 }]}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Employee Details</Text>
              {detailRows.map((r, i) => (
                <InfoRow
                  key={r.label}
                  icon={r.icon}
                  label={r.label}
                  value={r.value}
                  isLast={i === detailRows.length - 1}
                />
              ))}
            </View>
          </View>
        )}

        {/* Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <View style={styles.card}>
            <View style={[styles.row, styles.rowLast]}>
              <View style={[styles.rowIcon, { backgroundColor: Colors.primarySoft }]}>
                <BellRing size={16} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowValueStrong}>Push Notifications</Text>
                <Text style={styles.rowLabel}>
                  {notificationsEnabled ? 'On for this device' : 'Receive alerts for new tasks'}
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={handleToggleNotifications}
                disabled={loadingNotif}
                trackColor={{ false: Colors.border, true: Colors.primary }}
                thumbColor="#fff"
              />
            </View>
          </View>
        </View>

        {/* Admin: Google Drive Setup */}
        {isAdmin && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Integrations</Text>
            <TouchableOpacity style={styles.driveCard} onPress={handleSetupDrive} activeOpacity={0.8}>
              <View style={styles.driveIconWrap}>
                <HardDrive size={18} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.driveName}>Google Drive</Text>
                <Text style={styles.driveDesc}>
                  {isDriveReady
                    ? 'Drive is set up - tap to manage'
                    : 'Connect to sync attachments & backups'}
                </Text>
              </View>
              <View
                style={[
                  styles.driveStatusPill,
                  { backgroundColor: isDriveReady ? Colors.successSoft : Colors.warningSoft },
                ]}
              >
                <Text
                  style={[
                    styles.driveStatusText,
                    { color: isDriveReady ? Colors.success : Colors.warning },
                  ]}
                >
                  {isDriveReady ? 'Set up' : driveStatus === 'checking' ? 'Checking…' : 'Not set up'}
                </Text>
              </View>
              <ChevronRight size={16} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        {/* Logout */}
        <View style={[styles.section, { marginTop: Spacing.xl }]}>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => setLogoutOpen(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Logout"
          >
            <LogOut size={18} color={Colors.danger} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>
          TaskPilot{APP_VERSION ? ` v${APP_VERSION}` : ''}
          {'\n'}© {YEAR} Abatech Solutions
        </Text>
      </ScrollView>

      <ConfirmationModal
        visible={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
        title="Logout?"
        message="You will need to sign in again to access TaskPilot."
        confirmLabel="Logout"
        variant="danger"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },

  /* Hero */
  hero: {
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 56,
    overflow: 'hidden',
  },
  heroCircleA: {
    position: 'absolute', top: -90, right: -70,
    width: 260, height: 260, borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  heroCircleB: {
    position: 'absolute', top: 120, left: -90,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: Colors.primaryDark, opacity: 0.35,
  },
  heroCircleC: {
    position: 'absolute', bottom: -60, right: 30,
    width: 150, height: 150, borderRadius: 75,
    backgroundColor: 'rgba(255,180,0,0.22)',
  },
  heroGloss: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '45%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderBottomLeftRadius: 200, borderBottomRightRadius: 200,
  },
  avatarRing: {
    padding: 4,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.55)',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  heroName: {
    marginTop: 14,
    fontSize: 26, lineHeight: 32, fontWeight: '800',
    letterSpacing: -0.4, color: '#fff', textAlign: 'center',
  },
  heroCompany: {
    marginTop: 4,
    fontSize: 13, fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  rolePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 14,
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
  },
  rolePillText: { fontSize: 12, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },

  /* Sections */
  section: { paddingHorizontal: Spacing.lg, marginTop: Spacing.lg },
  sectionTitle: {
    fontSize: 12, fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.8,
    marginBottom: Spacing.sm, marginLeft: 4,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
  },
  cardTitle: {
    fontSize: 12, fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.8,
    paddingTop: Spacing.md, paddingBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  rowLabel: { fontSize: 11, color: Colors.textSecondary },
  rowValue: { fontSize: 14, color: Colors.text, fontWeight: '600', marginTop: 1 },
  rowValueStrong: { fontSize: 14, color: Colors.text, fontWeight: '700' },

  /* Google Drive card */
  driveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  driveIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  driveName: { fontSize: 14, fontWeight: '700', color: Colors.text },
  driveDesc: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  driveStatusPill: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999,
  },
  driveStatusText: { fontSize: 10, fontWeight: '800' },

  /* Logout */
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 54,
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.danger + '30',
  },
  logoutText: { fontSize: 15, fontWeight: '800', color: Colors.danger },

  footer: {
    marginTop: Spacing.xl,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
});