import { useState, useRef } from 'react';
import {
    Modal,
    View,
    Text,
    StyleSheet,
    Pressable,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { LogIn, LogOut, X, Clock, CheckCircle2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Radius, Shadow, Spacing } from '../../constants/theme';
import { useAttendanceStore } from '../../store/attendanceStore';
import { useAuthStore } from '../../store/authStore';
import {
    localDateKey,
    markAttendanceIn,
    markAttendanceOut,
    notifyAdminAttendance,
} from '../../service/attendanceService';
import useTodayAttendance from '../../hooks/useTodayAttendance';
import Button from '../common/Button';

export default function AttendanceSheet({ open, onClose }) {

    const {
        key,
        date,
        ready,
        inTime,
        outTime,
        punchedIn,
        punchedOut,
    } = useTodayAttendance();

    const markIn = useAttendanceStore((s) => s.markIn);
    const markOut = useAttendanceStore((s) => s.markOut);
    const user = useAuthStore((s) => s.user);
    const company = useAuthStore((s) => s.company);
    const insets = useSafeAreaInsets();
    const [busy, setBusy] = useState(null);

    // Prevent duplicate API calls from rapid taps.
    const requestLock = useRef(false);

    const compCd = user?.compcd ?? company?.id;
    const userCd = user?.usercd ?? user?.id;

    // ==========================================
    // CLOSE ATTENDANCE SHEET
    // ==========================================
    const handleClose = () => {
        if (requestLock.current) {
            return;
        }
        onClose?.();
    };

    // ==========================================
    // VALIDATE ATTENDANCE SESSION
    // ==========================================
    const validateSession = () => {
        if (!ready || !key) {
            Alert.alert('Attendance', 'Attendance is still loading. Please wait.');
            return false;
        }

        if (!compCd || !userCd) {
            Alert.alert('Attendance', 'Invalid login session. Please login again.');
            return false;
        }

        // Prevent attendance against yesterday's date if the sheet remains open overnight.
        if (date !== localDateKey()) {
            Alert.alert('Attendance', 'The date has changed. Please try again.');
            return false;
        }

        return true;
    };

    // ==========================================
    // ADMIN NOTIFICATION
    // ==========================================
    const sendAdminNotification = (kind) => {
        // Notification failure must not cause a successful attendance request to fail.
        Promise.resolve()
            .then(() =>
                notifyAdminAttendance({
                    compcd: compCd,
                    actorUsercd: userCd,
                    name: user?.name,
                    kind,
                })
            )
            .catch((error) => {
                console.warn('Attendance notification failed:', error);
            });
    };

    // ==========================================
    // MARK ATTENDANCE IN
    // ==========================================
    const handleIn = async () => {
        if (requestLock.current || busy || punchedIn || punchedOut) {
            return;
        }

        if (!validateSession()) {
            return;
        }

        // Read the latest Zustand state before sending another attendance request.
        const current = useAttendanceStore.getState().records[key];

        if (current?.inTime || current?.outTime) {
            Alert.alert('Attendance', 'You have already marked attendance today.');
            return;
        }

        requestLock.current = true;
        setBusy('in');

        try {
            // Step 1: Save attendance on server.
            const res = await markAttendanceIn({
                usercd: userCd,
                compcd: compCd,
                date,
            });

            if (!res?.success) {
                Alert.alert(
                    'Attendance',
                    res?.error || 'Could not mark attendance. Please try again.'
                );
                return;
            }

            // Step 2: Save attendance in persistent Zustand storage.
            markIn(key);

            // Step 3: Notify administrator.
            sendAdminNotification('in');
        } catch (error) {
            console.error('Attendance Punch In failed:', error);
            Alert.alert(
                'Attendance',
                error?.message || 'Could not mark attendance. Please try again.'
            );
        } finally {
            requestLock.current = false;
            setBusy(null);
        }
    };

    // ==========================================
    // MARK ATTENDANCE OUT
    // ==========================================
    const handleOut = async () => {
        if (requestLock.current || busy || !punchedIn || punchedOut) {
            return;
        }

        if (!validateSession()) {
            return;
        }

        // Check the latest persisted attendance.
        const current = useAttendanceStore.getState().records[key];

        if (!current?.inTime) {
            Alert.alert('Attendance', 'Please mark Punch In first.');
            return;
        }

        if (current?.outTime) {
            Alert.alert('Attendance', 'Your attendance is already completed for today.');
            return;
        }

        requestLock.current = true;
        setBusy('out');

        try {
            // Step 1: Save Punch Out on server.
            const res = await markAttendanceOut({
                usercd: userCd,
                compcd: compCd,
                date,
            });

            if (!res?.success) {
                Alert.alert(
                    'Attendance',
                    res?.error || 'Could not mark out. Please try again.'
                );
                return;
            }

            // Step 2: Persist Punch Out locally.
            markOut(key);

            // Step 3: Notify administrator.
            sendAdminNotification('out');

            // Step 4: Close attendance sheet.
            onClose?.();
        } catch (error) {
            console.error('Attendance Punch Out failed:', error);
            Alert.alert(
                'Attendance',
                error?.message || 'Could not mark out. Please try again.'
            );
        } finally {
            requestLock.current = false;
            setBusy(null);
        }
    };

    // ==========================================
    // ATTENDANCE SUMMARY
    // ==========================================
    const summaryMessage = !ready
        ? 'Loading your attendance...'
        : punchedOut
            ? 'Day complete. Have a great evening!'
            : punchedIn
                ? 'You are currently checked in.'
                : 'You have not marked attendance yet.';

    // ==========================================
    // ATTENDANCE UI
    // ==========================================
    return (
        <Modal
            visible={open}
            transparent
            animationType="slide"
            onRequestClose={handleClose}
            statusBarTranslucent
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.overlay}
            >
                <Pressable
                    style={styles.overlayPress}
                    onPress={busy ? undefined : handleClose}
                >
                    <Pressable
                        onPress={() => { }}
                        style={[
                            styles.sheet,
                            Shadow.lg,
                            { paddingBottom: Math.max(insets.bottom, Spacing.xl) },
                        ]}
                    >
                        {/* Bottom sheet handle */}
                        <View style={styles.handle} />

                        {/* Header */}
                        <View style={styles.header}>
                            <Text style={styles.title}>Attendance</Text>
                            <TouchableOpacity
                                onPress={handleClose}
                                hitSlop={12}
                                disabled={!!busy}
                            >
                                <X size={20} color={Colors.text} />
                            </TouchableOpacity>
                        </View>

                        {/* Current date */}
                        <Text style={styles.date}>
                            {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
                                weekday: 'long',
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                            })}
                        </Text>

                        {/* Punch In / Punch Out cards */}
                        <View style={styles.statusRow}>
                            {/* Punch In card */}
                            <View
                                style={[
                                    styles.statusCard,
                                    { backgroundColor: Colors.successSoft },
                                ]}
                            >
                                <LogIn size={18} color={Colors.success} />
                                <Text style={styles.statusLabel}>Punch In</Text>
                                <Text style={[styles.statusTime, { color: Colors.success }]}>
                                    {inTime || '--:--'}
                                </Text>
                            </View>

                            {/* Punch Out card */}
                            <View
                                style={[
                                    styles.statusCard,
                                    { backgroundColor: Colors.dangerSoft },
                                ]}
                            >
                                <LogOut size={18} color={Colors.danger} />
                                <Text style={styles.statusLabel}>Punch Out</Text>
                                <Text style={[styles.statusTime, { color: Colors.danger }]}>
                                    {outTime || '--:--'}
                                </Text>
                            </View>
                        </View>

                        {/* Attendance summary */}
                        <View style={styles.summary}>
                            <Clock size={14} color={Colors.textSecondary} />
                            <Text style={styles.summaryText}>{summaryMessage}</Text>
                        </View>

                        {/* Attendance action buttons */}
                        <View style={styles.actions}>
                            {!ready ? (
                                // Wait for persisted attendance to load.
                                <View style={styles.loadingCard}>
                                    <ActivityIndicator size="small" color={Colors.primary} />
                                    <Text style={styles.loadingText}>
                                        Loading attendance...
                                    </Text>
                                </View>
                            ) : (
                                <>
                                    {/* Punch In button */}
                                    {!punchedIn && !punchedOut && (
                                        <Button
                                            title="Mark In"
                                            onPress={handleIn}
                                            loading={busy === 'in'}
                                            disabled={!!busy || !ready}
                                            icon={<LogIn size={16} color="#fff" />}
                                            style={{ flex: 1 }}
                                        />
                                    )}

                                    {/* Punch Out button */}
                                    {punchedIn && !punchedOut && (
                                        <Button
                                            title="Mark Out"
                                            variant="danger"
                                            onPress={handleOut}
                                            loading={busy === 'out'}
                                            disabled={!!busy || !ready}
                                            icon={<LogOut size={16} color="#fff" />}
                                            style={{ flex: 1 }}
                                        />
                                    )}

                                    {/* Attendance completed */}
                                    {punchedOut && (
                                        <View style={styles.doneCard}>
                                            <CheckCircle2
                                                size={18}
                                                color={Colors.success}
                                            />
                                            <Text style={styles.doneText}>
                                                Attendance marked for today
                                            </Text>
                                        </View>
                                    )}
                                </>
                            )}
                        </View>
                    </Pressable>
                </Pressable>
            </KeyboardAvoidingView>
        </Modal>
    );
}

// ==========================================
// STYLES
// ==========================================
const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: Colors.overlay,
        justifyContent: 'flex-end',
    },
    overlayPress: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: Colors.card,
        borderTopLeftRadius: Radius.xl,
        borderTopRightRadius: Radius.xl,
        padding: Spacing.xl,
        paddingTop: Spacing.md,
    },
    handle: {
        width: 40,
        height: 5,
        backgroundColor: Colors.border,
        borderRadius: 3,
        alignSelf: 'center',
        marginBottom: Spacing.lg,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.xs,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: Colors.text,
    },
    date: {
        fontSize: 12,
        color: Colors.textSecondary,
        marginBottom: Spacing.lg,
    },
    statusRow: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    statusCard: {
        flex: 1,
        borderRadius: Radius.md,
        padding: Spacing.md,
        alignItems: 'flex-start',
        gap: 6,
    },
    statusLabel: {
        fontSize: 12,
        color: Colors.textSecondary,
        fontWeight: '600',
    },
    statusTime: {
        fontSize: 22,
        fontWeight: '700',
    },
    summary: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: Spacing.lg,
        padding: Spacing.md,
        backgroundColor: Colors.background,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    summaryText: {
        fontSize: 12,
        color: Colors.text,
        flex: 1,
    },
    actions: {
        flexDirection: 'row',
        gap: Spacing.md,
        marginTop: Spacing.xl,
    },
    doneCard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: Spacing.md,
        borderRadius: Radius.md,
        backgroundColor: Colors.successSoft,
        borderWidth: 1,
        borderColor: Colors.success + '30',
    },
    doneText: {
        fontSize: 13,
        color: Colors.success,
        fontWeight: '600',
    },
    loadingCard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: Spacing.md,
        borderRadius: Radius.md,
        backgroundColor: Colors.background,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    loadingText: {
        fontSize: 13,
        color: Colors.textSecondary,
        fontWeight: '600',
    },
});