import { useEffect, useState, useCallback, Children, cloneElement } from 'react';
import {
    View, Text, ScrollView, StyleSheet, ActivityIndicator,
    TouchableOpacity, RefreshControl, StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import {
    ArrowLeft, Calendar, Building2, User, UserCheck, Flag, CheckCircle2,
    FileText, MapPin, Package, AlertTriangle, ShieldCheck, BadgeCheck,
    ClipboardList, Timer, Hash, DoorOpen, Hammer, Receipt, IndianRupee,
    TrendingUp, Layers,
} from 'lucide-react-native';

import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import { useTaskStore } from '../../store/taskStore';
import StatusBadge from '../../components/common/StatusBadge';
import { getSessionCredentials } from '../../service/api';
import Toast from '../../components/common/Toast';
import { useToast } from '../../hooks/useToast';
import { useTaskActions } from '../../hooks/useTaskActions';
import TaskActions from '../../components/tasks/TaskActions';
import { notifyTaskEvent } from '../../service/taskNotify';

const fmtDateTime = (v) => {
    if (!v) return '';
    const d = new Date(String(v).replace(' ', 'T'));
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleString(undefined, {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
};
const fmtMoney = (v) => {
    const n = Number(v || 0);
    if (!n) return '—';
    return `₹ ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const yesNo = (v) => (v === 'Y' || v === true ? 'Yes' : v === 'N' || v === false ? 'No' : '—');

const PRIORITY_COLOR = {
    high: '#DC2626', critical: '#DC2626', urgent: '#DC2626',
    medium: '#F59E0B', low: '#16A34A',
};

const TASK_STATUS_OPTIONS = [
    '1. Open',
    '2. Assigned',
    '3. Work-in-Progress',
    '4. Completed',
    '5. Verified and Closed',
];

const formatTaskId = (rawId) => {
    if (!rawId) return '—';
    if (/^\d+$/.test(String(rawId))) return `TASK-${String(rawId).padStart(6, '0')}`;
    return String(rawId);
};

/* ---------- Building blocks (same look as Profile) ---------- */

function InfoRow({ icon: Icon, label, value, muted, valueColor, isLast }) {
    const empty = value == null || value === '';
    return (
        <View style={[styles.row, isLast && styles.rowLast]}>
            <View style={styles.rowIcon}>
                <Icon size={16} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{label}</Text>
                <Text
                    style={[
                        styles.rowValue,
                        (muted || empty) && styles.rowValueMuted,
                        valueColor && { color: valueColor },
                    ]}
                    numberOfLines={3}
                >
                    {empty ? '—' : value}
                </Text>
            </View>
        </View>
    );
}

// Section title outside, rows inside a card; last row loses its divider
function Section({ title, children, style }) {
    const rows = Children.toArray(children);
    return (
        <View style={[styles.section, style]}>
            {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
            <View style={styles.card}>
                {rows.map((child, i) =>
                    child.type === InfoRow
                        ? cloneElement(child, { isLast: i === rows.length - 1 })
                        : child,
                )}
            </View>
        </View>
    );
}

export default function TaskDetails() {
    const { id } = useLocalSearchParams();
    const intno = id;
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const currentTask = useTaskStore((s) => s.currentTask);
    const fetchTaskDetail = useTaskStore((s) => s.fetchTaskDetail);
    const isLoading = useTaskStore((s) => s.isLoading);
    const error = useTaskStore((s) => s.error);

    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        if (!intno) return;
        if (String(currentTask?.intno) !== String(intno)) fetchTaskDetail(intno);
    }, [intno, currentTask?.intno, fetchTaskDetail]);

    const onRefresh = useCallback(async () => {
        if (!intno) return;
        setRefreshing(true);
        await fetchTaskDetail(intno);
        setRefreshing(false);
    }, [intno, fetchTaskDetail]);

    const t = currentTask;
    const { toast, showToast, hideToast } = useToast();

    const session = getSessionCredentials();
    const currentUserCd = session?.userCd ?? session?.usercd ?? session?.userId;

    const onMutated = useCallback(() => {
        fetchTaskDetail(intno);
    }, [intno, fetchTaskDetail]);

    const { busy, changeStatus, verifyAndClose } = useTaskActions({ onSuccess: onMutated });

    const isCreator = t && currentUserCd != null && String(t.createdBy) === String(currentUserCd);
    const isClosed = /closed|cancelled/i.test(String(t?.status || ''));

    const handleChangeStatus = useCallback(
        async (lstatus, lremarks) => {
            // Guard: never allow status changes on a closed task
            if (/closed|cancelled/i.test(String(t?.status || ''))) {
                showToast('This task is closed and cannot be modified', 'error');
                return { ok: false, error: 'Task is closed' };
            }
            const res = await changeStatus(intno, lstatus, lremarks);
            if (res.ok) {
                showToast('Status updated successfully', 'success');

                const { compCd, userCd } = getSessionCredentials();
                notifyTaskEvent({
                    event: 'status',
                    task: { ...t, status: lstatus },
                    actorUsercd: userCd,
                    compcd: compCd,
                    note: lremarks,
                    statusText: String(lstatus).replace(/^\d+\.\s*/, ''),
                });
            } else {
                showToast(res.error || 'Failed to update status', 'error');
            }
            return res;
        },
        [intno, t, changeStatus, showToast],
    );

    const handleVerifyClose = useCallback(
        async (payload) => {
            // Guard: don't try to verify-close something already closed
            if (/closed|cancelled/i.test(String(t?.status || ''))) {
                showToast('This task is already closed', 'error');
                return { ok: false, error: 'Task is closed' };
            }
            const res = await verifyAndClose(intno, payload);
            if (res.ok) {
                showToast('Task verified & closed', 'success');

                const { compCd, userCd } = getSessionCredentials();
                notifyTaskEvent({
                    event: 'verify',
                    task: { ...t, status: '5. Verified and Closed' },
                    actorUsercd: userCd,
                    compcd: compCd,
                    note: payload?.lremarks,
                    statusText: 'Verified and Closed',
                });
            } else {
                showToast(res.error || 'Failed to close task', 'error');
            }
            return res;
        },
        [intno, t, verifyAndClose, showToast],
    );

    if (isLoading && !t) {
        return (
            <View style={[styles.center, { paddingTop: insets.top }]}>
                <Stack.Screen options={{ headerShown: false }} />
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.muted}>Loading task…</Text>
            </View>
        );
    }

    if (!t) {
        return (
            <View style={[styles.center, { paddingTop: insets.top }]}>
                <Stack.Screen options={{ headerShown: false }} />
                <View style={styles.errorIcon}>
                    <AlertTriangle size={28} color={Colors.danger} />
                </View>
                <Text style={styles.muted}>{error || 'Task not found'}</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={() => fetchTaskDetail(intno)} activeOpacity={0.8}>
                    <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 12 }}>
                    <Text style={[styles.muted, { marginTop: 0 }]}>Go back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const priorityColor = PRIORITY_COLOR[String(t.priority || '').toLowerCase()] || Colors.textSecondary;
    const totalCost = Number(t.labourCost || 0) + Number(t.materialCost || 0) + Number(t.otherCost || 0);
    const hasCosts = totalCost > 0;
    const showDesc = t.description && t.description !== t.title;

    return (
        <View style={[styles.root, { paddingBottom: insets.bottom }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            <ScrollView
                contentContainerStyle={{ paddingBottom: isCreator && !isClosed ? 130 : 40 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[Colors.primary]}
                        tintColor={Colors.primary}
                        progressViewOffset={insets.top}
                    />
                }
            >
                {/* Hero */}
                <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
                    <View pointerEvents="none" style={styles.heroCircleA} />
                    <View pointerEvents="none" style={styles.heroCircleB} />
                    <View pointerEvents="none" style={styles.heroCircleC} />
                    <View pointerEvents="none" style={styles.heroGloss} />

                    <View style={styles.heroTopBar}>
                        <TouchableOpacity
                            onPress={() => router.back()}
                            style={styles.backBtn}
                            hitSlop={10}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel="Go back"
                        >
                            <ArrowLeft size={18} color="#fff" />
                        </TouchableOpacity>
                        <View style={styles.statusWrap}>
                            <StatusBadge status={t.status} />
                        </View>
                    </View>

                    <View style={styles.heroChips}>
                        <View style={styles.idPill}>
                            <Hash size={12} color="#fff" />
                            <Text style={styles.idPillText}>{formatTaskId(t.taskNo || t.intno)}</Text>
                        </View>
                        <View style={styles.chip}>
                            <Text style={styles.chipText}>{t.type || 'Regular'}</Text>
                        </View>
                        {t.schedule && t.schedule !== 'None' ? (
                            <View style={styles.chip}>
                                <Text style={styles.chipText}>{t.schedule}</Text>
                            </View>
                        ) : null}
                    </View>

                    <Text style={styles.heroTitle} numberOfLines={3}>{t.title}</Text>
                    {showDesc ? (
                        <Text style={styles.heroDesc} numberOfLines={4}>{t.description}</Text>
                    ) : null}
                </View>

                {/* Overview (overlaps hero) */}
                <Section style={{ marginTop: -28 }}>
                    <Text style={styles.cardTitle}>Overview</Text>
                    <InfoRow icon={Flag} label="Priority" value={t.priority || 'Medium'} valueColor={priorityColor} />
                    <InfoRow icon={Building2} label="Department" value={t.department || 'General'} />
                    <InfoRow icon={Calendar} label="Scheduled" value={fmtDateTime(t.scheduledAt)} />
                </Section>

                <Section title="People">
                    <InfoRow icon={User} label="Created By" value={t.createdByName || `User #${t.createdBy}`} />
                    <InfoRow
                        icon={UserCheck}
                        label="Assigned To"
                        value={t.assignedToName || 'Unassigned'}
                        muted={!t.assignedToName}
                    />
                    {t.approvalRequired === 'Yes' && (
                        <InfoRow
                            icon={BadgeCheck}
                            label="Approved By"
                            value={t.approvedByName || (t.approvedBy ? `User #${t.approvedBy}` : 'Pending')}
                            muted={!t.approvedByName}
                        />
                    )}
                    {t.verificationRequired === 'Yes' && (
                        <InfoRow icon={ShieldCheck} label="Verified By" value={t.verifiedByName} />
                    )}
                </Section>

                <Section title="Timeline">
                    <InfoRow icon={Calendar} label="Scheduled Start" value={fmtDateTime(t.scheduledAt)} />
                    <InfoRow icon={Timer} label="Started At" value={fmtDateTime(t.startedAt)} />
                    <InfoRow icon={CheckCircle2} label="Completed At" value={fmtDateTime(t.completedAt)} />
                    <InfoRow icon={ShieldCheck} label="Verified At" value={fmtDateTime(t.verifiedAt)} />
                </Section>

                <Section title="Location & Asset">
                    <InfoRow icon={MapPin} label="Location ID" value={t.locationId} />
                    <InfoRow icon={DoorOpen} label="Room" value={t.room} />
                    <InfoRow icon={Package} label="Asset" value={t.asset} />
                </Section>

                {t.relatedComplaint ? (
                    <Section title="Related Complaint">
                        <InfoRow icon={ClipboardList} label="Complaint" value={t.relatedComplaint} />
                    </Section>
                ) : null}

                {hasCosts && (
                    <Section title="Costs">
                        <InfoRow icon={Hammer} label="Labour" value={fmtMoney(t.labourCost)} />
                        <InfoRow icon={Layers} label="Material" value={fmtMoney(t.materialCost)} />
                        <InfoRow icon={Receipt} label="Other" value={fmtMoney(t.otherCost)} />
                        <View style={styles.totalRow}>
                            <View style={[styles.rowIcon, { backgroundColor: Colors.primary }]}>
                                <IndianRupee size={16} color="#fff" />
                            </View>
                            <Text style={styles.totalLabel}>Total</Text>
                            <Text style={styles.totalValue}>{fmtMoney(totalCost)}</Text>
                        </View>
                    </Section>
                )}

                {t.completionNotes ? (
                    <Section title="Completion Notes">
                        <View style={styles.notesRow}>
                            <View style={styles.rowIcon}>
                                <FileText size={16} color={Colors.primary} />
                            </View>
                            <Text style={styles.notesText}>{t.completionNotes}</Text>
                        </View>
                    </Section>
                ) : null}

                <Section title="Requirements">
                    <InfoRow icon={BadgeCheck} label="Approval Required" value={t.approvalRequired} />
                    <InfoRow icon={ShieldCheck} label="Verification Required" value={t.verificationRequired} />
                    <InfoRow
                        icon={AlertTriangle}
                        label="Overdue"
                        value={yesNo(t.is_overdue_yn)}
                        valueColor={yesNo(t.is_overdue_yn) === 'Yes' ? Colors.danger : undefined}
                    />
                    <InfoRow icon={TrendingUp} label="Escalation Level" value={String(t.escalation_level ?? '0')} />
                </Section>
            </ScrollView>

            {/* Action bar: only for the creator AND only while the task is NOT closed */}
            {isCreator && !isClosed && (
                <TaskActions
                    visible
                    onClose={() => { }}
                    busy={busy}
                    task={t}
                    statusOptions={TASK_STATUS_OPTIONS}
                    hideVerifyClose={isClosed}
                    onChangeStatus={handleChangeStatus}
                    onVerifyClose={handleVerifyClose}
                />
            )}

            <Toast
                visible={!!toast}
                message={toast?.message}
                type={toast?.type}
                onHide={hideToast}
                key={toast?.key}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },

    center: {
        flex: 1, alignItems: 'center', justifyContent: 'center',
        backgroundColor: Colors.background, padding: 24,
    },
    muted: { color: Colors.textSecondary, fontSize: 13, marginTop: 10, textAlign: 'center' },
    errorIcon: {
        width: 56, height: 56, borderRadius: 16,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: Colors.dangerSoft,
    },
    retryBtn: {
        marginTop: 16, paddingHorizontal: 22, height: 44, justifyContent: 'center',
        backgroundColor: Colors.primary, borderRadius: Radius.lg,
    },
    retryText: { color: '#fff', fontWeight: '800', fontSize: 14 },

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
    heroTopBar: {
        alignSelf: 'stretch',
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 18,
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
    },
    statusWrap: {
        padding: 3, borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.92)',
    },
    heroChips: {
        flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8,
    },
    idPill: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 12, paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
    },
    idPillText: { fontSize: 12, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },
    chip: {
        paddingHorizontal: 12, paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.10)',
    },
    chipText: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.9)' },
    heroTitle: {
        marginTop: 14,
        fontSize: 24, lineHeight: 30, fontWeight: '800',
        letterSpacing: -0.4, color: '#fff', textAlign: 'center',
    },
    heroDesc: {
        marginTop: 6,
        fontSize: 13, lineHeight: 19, fontWeight: '500',
        color: 'rgba(255,255,255,0.85)', textAlign: 'center',
    },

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
    rowValueMuted: { color: Colors.textSecondary, fontWeight: '500', fontStyle: 'italic' },

    /* Costs total */
    totalRow: {
        flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
        paddingVertical: Spacing.md,
        borderTopWidth: 1, borderTopColor: Colors.border,
    },
    totalLabel: { flex: 1, fontSize: 14, fontWeight: '800', color: Colors.text },
    totalValue: { fontSize: 16, fontWeight: '800', color: Colors.primary },

    /* Notes */
    notesRow: {
        flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md,
        paddingVertical: Spacing.md,
    },
    notesText: { flex: 1, fontSize: 13, lineHeight: 20, color: Colors.text },
});