import { useEffect, useState, useCallback, Children, cloneElement } from 'react';
import {
    View, Text, ScrollView, StyleSheet, ActivityIndicator,
    TouchableOpacity, RefreshControl, StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import {
    ArrowLeft, User, UserCheck, UserPlus, UserCog, Flag, Clock, CheckCircle2,
    FileText, MapPin, Map, Building, Building2, Layers, LayoutGrid, DoorOpen,
    Package, AlertTriangle, AlertOctagon, ShieldCheck, Phone, Mail, Hash,
    Timer, Globe, Shuffle, BadgeCheck, Lock, Target, MessageCircle, MessageSquare,
    PauseCircle, Hammer, Receipt, IndianRupee, TrendingUp, RotateCcw, Repeat,
    Hourglass, Star, Tag,
} from 'lucide-react-native';

import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import { useComplaintStore } from '../../store/complaintStore';
import { useToastStore } from '../../store/toastStore';
import StatusBadge from '../../components/common/StatusBadge';
import { getSessionCredentials } from '../../service/api';
import { useComplaintActions } from '../../hooks/useComplaintActions';
import TaskActions from '../../components/tasks/TaskActions';
import { notifyComplaintEvent } from '../../service/taskNotify';

const fmtDateTime = (v) => {
    if (!v) return '';
    const d = new Date(String(v).replace(' ', 'T'));
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleString(undefined, {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
};
const fmtMoney = (v) => {
    const n = Number(v || 0);
    if (!n) return '—';
    return `₹ ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const yesNo = (v) => (v === true ? 'Yes' : v === false ? 'No' : '—');

const PRIORITY_COLOR = {
    high: '#DC2626', critical: '#DC2626', urgent: '#DC2626',
    medium: '#F59E0B', low: '#16A34A',
};

// exactly what the backend stores / expects in lstatus
const COMPLAINT_STATUS_OPTIONS = [
    '1. Open',
    '2. Assigned',
    '3. Work-in-Progress',
    '4. Completed',
    '5. Verified and Closed',
];

const CHANNEL_LABEL = {
    web: 'Web',
    mobile_app: 'Mobile App',
    whatsapp: 'WhatsApp',
    walk_in: 'Walk-in',
    email: 'Email',
    qr_code: 'QR Code',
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
                    numberOfLines={4}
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

export default function ComplaintDetails() {
    const { id } = useLocalSearchParams();
    const intno = id;
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const currentComplaint = useComplaintStore((s) => s.currentComplaint);
    const fetchComplaintDetail = useComplaintStore((s) => s.fetchComplaintDetail);
    const isLoading = useComplaintStore((s) => s.isLoading);
    const error = useComplaintStore((s) => s.error);

    const showToast = useToastStore((s) => s.showToast);

    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        if (!intno) return;
        if (String(currentComplaint?.intno) !== String(intno)) fetchComplaintDetail(intno);
    }, [intno, currentComplaint?.intno, fetchComplaintDetail]);

    const onRefresh = useCallback(async () => {
        if (!intno) return;
        setRefreshing(true);
        await fetchComplaintDetail(intno);
        setRefreshing(false);
    }, [intno, fetchComplaintDetail]);

    const c = currentComplaint;

    const session = getSessionCredentials();
    const currentUserCd = session?.userCd ?? session?.usercd ?? session?.userId;

    const onMutated = useCallback(() => {
        fetchComplaintDetail(intno);
    }, [intno, fetchComplaintDetail]);

    const { busy, changeStatus, verifyAndClose } = useComplaintActions({ onSuccess: onMutated });

    // The person who assigned / raised the complaint gets the action bar
    const isCreator =
        !!c &&
        currentUserCd != null &&
        [c.assignedBy, c.assignedByUserId, c.requesterUserCd].some(
            (v) => v != null && v !== '' && String(v) === String(currentUserCd),
        );
    const isClosed = /closed|cancelled/i.test(String(c?.status || ''));

    const handleChangeStatus = useCallback(
        async (lstatus, lremarks) => {
            // Guard: never allow status changes on a closed complaint
            if (/closed|cancelled/i.test(String(c?.status || ''))) {
                showToast('This complaint is closed and cannot be modified', 'error');
                return { ok: false, error: 'Complaint is closed' };
            }
            const res = await changeStatus(intno, lstatus, lremarks);
            if (res.ok) {
                showToast('Status updated successfully', 'success');

                const { compCd, userCd } = getSessionCredentials();
                notifyComplaintEvent({
                    event: 'status',
                    task: { ...c, status: lstatus },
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
        [intno, c, changeStatus, showToast],
    );

    const handleVerifyClose = useCallback(
        async (payload) => {
            // Guard: don't try to verify-close something already closed
            if (/closed|cancelled/i.test(String(c?.status || ''))) {
                showToast('This complaint is already closed', 'error');
                return { ok: false, error: 'Complaint is closed' };
            }
            const res = await verifyAndClose(intno, payload);
            if (res.ok) {
                showToast('Complaint verified & closed', 'success');

                const { compCd, userCd } = getSessionCredentials();
                notifyComplaintEvent({
                    event: 'verify',
                    task: { ...c, status: '5. Verified and Closed' },
                    actorUsercd: userCd,
                    compcd: compCd,
                    note: payload?.lremarks,
                    statusText: 'Verified and Closed',
                });
            } else {
                showToast(res.error || 'Failed to close complaint', 'error');
            }
            return res;
        },
        [intno, c, verifyAndClose, showToast],
    );

    if (isLoading && !c) {
        return (
            <View style={[styles.center, { paddingTop: insets.top }]}>
                <Stack.Screen options={{ headerShown: false }} />
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.muted}>Loading complaint…</Text>
            </View>
        );
    }

    if (!c) {
        return (
            <View style={[styles.center, { paddingTop: insets.top }]}>
                <Stack.Screen options={{ headerShown: false }} />
                <View style={styles.errorIcon}>
                    <AlertTriangle size={28} color={Colors.danger} />
                </View>
                <Text style={styles.muted}>{error || 'Complaint not found'}</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={() => fetchComplaintDetail(intno)} activeOpacity={0.8}>
                    <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 12 }}>
                    <Text style={[styles.muted, { marginTop: 0 }]}>Go back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const priorityColor = PRIORITY_COLOR[String(c.priority || '').toLowerCase()] || Colors.textSecondary;
    const hasSla = !!(c.slaPolicy || c.responseDueAt || c.resolutionDueAt);
    const hasResolution = !!(c.resolutionNotes || c.holdReason || c.closedByName);
    const breachColor = (v) => (v === true ? Colors.danger : undefined);

    return (
        <View style={[styles.root, { paddingBottom: insets.bottom }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            <ScrollView
                // extra bottom padding so the action bar doesn't cover the content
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
                            <StatusBadge status={c.status} />
                        </View>
                    </View>

                    <View style={styles.heroChips}>
                        <View style={styles.idPill}>
                            <Hash size={12} color="#fff" />
                            <Text style={styles.idPillText}>{c.complaintNo || c.intno}</Text>
                        </View>
                        {c.channel ? (
                            <View style={styles.chip}>
                                <Globe size={11} color="rgba(255,255,255,0.9)" />
                                <Text style={styles.chipText}>{CHANNEL_LABEL[c.channel] || c.channel}</Text>
                            </View>
                        ) : null}
                        {c.category ? (
                            <View style={styles.chip}>
                                <Text style={styles.chipText}>{c.category}</Text>
                            </View>
                        ) : null}
                    </View>

                    <Text style={styles.heroTitle} numberOfLines={3}>{c.title}</Text>
                    {c.description ? (
                        <Text style={styles.heroDesc} numberOfLines={4}>{c.description}</Text>
                    ) : null}

                    {c.isOverdue ? (
                        <View style={styles.breachPill}>
                            <AlertTriangle size={12} color="#fff" />
                            <Text style={styles.breachText}>SLA breached</Text>
                        </View>
                    ) : null}
                </View>

                {/* Overview (overlaps hero) */}
                <Section style={{ marginTop: -28 }}>
                    <Text style={styles.cardTitle}>Overview</Text>
                    <InfoRow icon={Flag} label="Priority" value={c.priority} valueColor={c.priority ? priorityColor : undefined} />
                    <InfoRow icon={Tag} label="Category" value={c.category} />
                    <InfoRow icon={Clock} label="Raised On" value={fmtDateTime(c.createdAt)} />
                </Section>

                <Section title="Requester">
                    <InfoRow icon={User} label="Name" value={c.requesterName || c.requesterUserName} />
                    <InfoRow icon={Phone} label="Phone" value={c.requesterPhone} />
                    <InfoRow icon={Mail} label="Email" value={c.requesterEmail} />
                    <InfoRow
                        icon={UserCog}
                        label="Logged By"
                        value={c.requesterUserName || (c.requesterUserCd ? `User #${c.requesterUserCd}` : '')}
                    />
                </Section>

                <Section title="Assignment">
                    <InfoRow
                        icon={UserCheck}
                        label="Assigned To"
                        value={c.assignedToName || 'Unassigned'}
                        muted={!c.assignedToName}
                    />
                    <InfoRow icon={UserPlus} label="Assigned By" value={c.assignedByName} />
                    <InfoRow icon={Shuffle} label="Mode" value={c.assignmentMode} />
                    <InfoRow icon={Building2} label="Department" value={c.department} />
                </Section>

                <Section title="Location & Asset">
                    <InfoRow icon={Map} label="Site" value={c.site} />
                    <InfoRow icon={Building} label="Building" value={c.building} />
                    <InfoRow icon={Layers} label="Floor" value={c.floor} />
                    <InfoRow icon={LayoutGrid} label="Zone" value={c.zone} />
                    <InfoRow icon={DoorOpen} label="Room" value={c.room} />
                    <InfoRow icon={MapPin} label="Location ID" value={c.locationId} />
                    <InfoRow icon={Package} label="Asset" value={c.asset} />
                </Section>

                <Section title="Timeline">
                    <InfoRow icon={Clock} label="Created At" value={fmtDateTime(c.createdAt)} />
                    <InfoRow icon={Timer} label="Started At" value={fmtDateTime(c.startedAt)} />
                    <InfoRow icon={CheckCircle2} label="Completed At" value={fmtDateTime(c.completedAt)} />
                    <InfoRow icon={BadgeCheck} label="Resolved At" value={fmtDateTime(c.resolvedAt)} />
                    <InfoRow icon={Lock} label="Closed At" value={fmtDateTime(c.closedAt)} />
                </Section>

                {hasSla && (
                    <Section title="SLA">
                        <InfoRow icon={ShieldCheck} label="Policy" value={c.slaPolicy} />
                        <InfoRow icon={MessageSquare} label="First Response Due" value={fmtDateTime(c.responseDueAt)} />
                        <InfoRow icon={Target} label="Resolution Due" value={fmtDateTime(c.resolutionDueAt)} />
                        <InfoRow icon={MessageCircle} label="First Response At" value={fmtDateTime(c.firstResponseAt)} />
                        <InfoRow icon={PauseCircle} label="Paused Minutes" value={String(c.slaPausedMinutes ?? 0)} />
                        <InfoRow
                            icon={AlertTriangle}
                            label="Response Breached"
                            value={yesNo(c.responseBreached)}
                            valueColor={breachColor(c.responseBreached)}
                        />
                        <InfoRow
                            icon={AlertOctagon}
                            label="Resolution Breached"
                            value={yesNo(c.resolutionBreached)}
                            valueColor={breachColor(c.resolutionBreached)}
                        />
                    </Section>
                )}

                {hasResolution && (
                    <Section title="Resolution">
                        {c.holdReason ? <InfoRow icon={PauseCircle} label="Hold Reason" value={c.holdReason} /> : null}
                        {c.closedByType ? <InfoRow icon={UserCog} label="Closed By Type" value={c.closedByType} /> : null}
                        {c.closedByName ? <InfoRow icon={UserCheck} label="Closed By" value={c.closedByName} /> : null}
                        {c.resolutionNotes ? (
                            <View style={styles.notesRow}>
                                <View style={styles.rowIcon}>
                                    <FileText size={16} color={Colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.rowLabel}>Notes</Text>
                                    <Text style={styles.notesText}>{c.resolutionNotes}</Text>
                                </View>
                            </View>
                        ) : null}
                    </Section>
                )}

                {c.totalCost > 0 && (
                    <Section title="Costs">
                        <InfoRow icon={Hammer} label="Labour" value={fmtMoney(c.labourCost)} />
                        <InfoRow icon={Layers} label="Material" value={fmtMoney(c.materialCost)} />
                        <InfoRow icon={Receipt} label="Other" value={fmtMoney(c.otherCost)} />
                        <View style={styles.totalRow}>
                            <View style={[styles.rowIcon, { backgroundColor: Colors.primary }]}>
                                <IndianRupee size={16} color="#fff" />
                            </View>
                            <Text style={styles.totalLabel}>Total</Text>
                            <Text style={styles.totalValue}>{fmtMoney(c.totalCost)}</Text>
                        </View>
                    </Section>
                )}

                <Section title="Metrics">
                    <InfoRow icon={TrendingUp} label="Escalation Level" value={String(c.escalationLevel ?? 0)} />
                    <InfoRow icon={RotateCcw} label="Reopen Count" value={String(c.reopenCount ?? 0)} />
                    <InfoRow icon={Repeat} label="Repeat Complaint" value={yesNo(c.isRepeat)} />
                    <InfoRow icon={Hourglass} label="Estimated Minutes" value={String(c.estimatedMinutes ?? 0)} />
                    <InfoRow icon={Timer} label="Minutes Taken" value={String(c.totalMinutesTaken ?? 0)} />
                    {c.ratingOn5 != null ? (
                        <InfoRow icon={Star} label="Rating" value={`${c.ratingOn5} / 5`} />
                    ) : null}
                </Section>
            </ScrollView>

            {/* Action bar: only for the creator AND only while the complaint is NOT closed */}
            {isCreator && !isClosed && (
                <TaskActions
                    visible
                    onClose={() => { }}
                    busy={busy}
                    task={c}
                    entity="Complaint"
                    statusOptions={COMPLAINT_STATUS_OPTIONS}
                    hideVerifyClose={isClosed}
                    onChangeStatus={handleChangeStatus}
                    onVerifyClose={handleVerifyClose}
                />
            )}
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
        flexDirection: 'row', alignItems: 'center', gap: 4,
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
    breachPill: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        marginTop: 14,
        paddingHorizontal: 14, paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(220,38,38,0.85)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
    },
    breachText: { fontSize: 12, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },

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
    notesDivider: { borderTopWidth: 1, borderTopColor: Colors.border },
    notesText: { fontSize: 13, lineHeight: 20, color: Colors.text, marginTop: 2 },
});