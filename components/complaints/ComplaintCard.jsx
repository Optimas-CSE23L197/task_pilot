import { memo, useRef, useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, Pressable, Modal, Animated,
    useWindowDimensions, ActivityIndicator,
} from 'react-native';
import {
    MoreVertical, Calendar, Building2, Pencil, Activity, UserPlus, Flag, Globe, ChevronRight, Eye, User
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/theme';
import StatusBadge from '../common/StatusBadge';

const STATUS_THEME = {
    gray: { bg: '#F6F7F9', border: '#E5E7EB', accent: '#9CA3AF' },
    yellow: { bg: '#FEF9E7', border: '#FBE8A6', accent: '#F59E0B' },
    green: { bg: '#ECFDF3', border: '#B7EBCB', accent: '#16A34A' },
    red: { bg: '#FEF2F2', border: '#FECACA', accent: '#DC2626' },
};

const getTheme = (status = '', isOverdue = false) => {
    if (isOverdue) return STATUS_THEME.red;
    const s = String(status).toLowerCase();
    if (s === 'in progress') return STATUS_THEME.yellow;
    if (['completed', 'closed', 'resolved'].includes(s)) return STATUS_THEME.green;
    if (['cancelled', 'canceled'].includes(s)) return STATUS_THEME.red;
    return STATUS_THEME.gray;
};

const PRIORITY_COLOR = {
    critical: '#B91C1C', urgent: '#DC2626', high: '#DC2626', medium: '#F59E0B', low: '#16A34A',
};

const CHANNEL_LABEL = {
    web: 'Web', mobile_app: 'Mobile App', whatsapp: 'WhatsApp',
    walk_in: 'Walk-in', email: 'Email', qr_code: 'QR Code',
};

const MENU_WIDTH = 150;
const ITEM_H = 40;
const MENU_PAD = 4;
const EDGE = 12;

function ComplaintCard({
    complaint,
    assigneeName,
    onPress,
    onEdit,
    onTrack,
    onAssign,
    loading = false,
    currentTab = 'tome',
}) {
    const { width: screenW, height: screenH } = useWindowDimensions();
    const theme = getTheme(complaint.status, complaint.isOverdue);
    const btnRef = useRef(null);
    const [menu, setMenu] = useState(null);
    const anim = useRef(new Animated.Value(0)).current;

    const priority = complaint.priority || 'Normal';
    const priorityKey = String(priority).toLowerCase();
    const priorityColor = PRIORITY_COLOR[priorityKey] || Colors.textSecondary;
    const number = complaint.complaintNo || complaint.id;
    const canOpen = Boolean(complaint.intno);

    const s = String(complaint.status).toLowerCase();
    const isCreator = currentTab === 'byme';
    const isFinished = ['completed', 'closed', 'resolved', 'cancelled'].includes(s);
    const isClosed = s === 'closed' || s === 'cancelled';

    // Assignee: prefer the prop from the screen, then any name already on the complaint
    const resolvedAssignee =
        assigneeName ||
        complaint.assignedToName ||
        complaint.assignedName ||
        complaint.assigneeName ||
        (typeof complaint.assignedTo === 'string' && !/^\d+$/.test(complaint.assignedTo) ? complaint.assignedTo : null) ||
        'Unassigned';

    const canEdit = isCreator && !isFinished;
    const canAssign = isCreator && !isFinished;
    const canTrack = !isFinished;
    // Closed items are read-only everywhere: no actions at all
    const actionsEnabled = !isClosed;

    // Menu items (dividers only between items)
    const items = [];
    if (actionsEnabled && canEdit) items.push({ key: 'edit', icon: Pencil, label: 'Edit', color: Colors.primary, fn: () => onEdit?.(complaint) });
    if (actionsEnabled && canTrack) items.push({ key: 'track', icon: Activity, label: 'Track', color: '#7C3AED', fn: () => onTrack?.(complaint) });
    if (actionsEnabled && canAssign) items.push({ key: 'assign', icon: UserPlus, label: 'Assign', color: '#16A34A', fn: () => onAssign?.(complaint) });
    if (!items.length && canOpen && !isClosed) {
        items.push({ key: 'view', icon: Eye, label: 'View Details', color: Colors.textSecondary, fn: () => onPress?.(complaint.intno) });
    }
    const menuHeight = ITEM_H * items.length + MENU_PAD * 2 + Math.max(items.length - 1, 0);

    useEffect(() => {
        if (menu) {
            anim.setValue(0);
            Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 9, tension: 120 }).start();
        }
    }, [menu, anim]);

    const openMenu = () => {
        if (!items.length) return;
        btnRef.current?.measureInWindow((x, y, w, h) => {
            const left = Math.min(Math.max(EDGE, x + w - MENU_WIDTH), screenW - MENU_WIDTH - EDGE);
            const below = y + h + 6;
            const top = below + menuHeight + EDGE > screenH ? Math.max(EDGE, y - menuHeight - 6) : below;
            setMenu({ top, left });
        });
    };
    const closeMenu = () => setMenu(null);
    const run = (fn) => () => {
        closeMenu();
        fn?.();
    };

    const handleCardPress = () => {
        if (!canOpen || isClosed) return;
        onPress?.(complaint.intno);
    };

    const showOverdue = complaint.isOverdue === true;

    return (
        <>
            <Pressable
                onPress={handleCardPress}
                disabled={loading || !canOpen || isClosed}
                android_ripple={canOpen && !isClosed ? { color: 'rgba(0,0,0,0.06)' } : undefined}
                accessibilityRole={canOpen && !isClosed ? 'button' : 'none'}
                accessibilityState={{ disabled: !canOpen || isClosed, busy: loading }}
                accessibilityLabel={`Complaint ${number}, ${complaint.title}${canOpen && !isClosed ? '. Tap to view details.' : ''}`}
                style={({ pressed }) => [
                    styles.card,
                    { backgroundColor: theme.bg, borderColor: theme.border },
                    pressed && canOpen && !isClosed && styles.cardPressed,
                    !canOpen && styles.cardDisabled,
                ]}
            >
                {/* Priority strip */}
                <View
                    style={[
                        styles.accent,
                        { backgroundColor: PRIORITY_COLOR[priorityKey] || theme.accent },
                    ]}
                />

                <View style={styles.body}>
                    <View style={styles.topRow}>
                        <View style={styles.idRow}>
                            <View style={styles.idChip}>
                                <Text style={styles.idText} numberOfLines={1}>#{number}</Text>
                            </View>
                            <View style={styles.typeChip}>
                                <Globe size={10} color={Colors.textSecondary} />
                                <Text style={styles.typeText} numberOfLines={1}>
                                    {CHANNEL_LABEL[complaint.channel] || complaint.channel || '—'}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.headerActions}>
                            {loading
                                ? <ActivityIndicator size="small" color={Colors.primary} />
                                : <StatusBadge status={complaint.status} />}

                            {items.length > 0 && (
                                <Pressable
                                    ref={btnRef}
                                    collapsable={false}
                                    onPress={(e) => {
                                        e?.stopPropagation?.();
                                        openMenu();
                                    }}
                                    hitSlop={12}
                                    accessibilityRole="button"
                                    accessibilityLabel="Complaint options"
                                    style={({ pressed }) => [styles.menuBtn, pressed && styles.menuBtnPressed]}
                                >
                                    <MoreVertical size={16} color={Colors.textSecondary} />
                                </Pressable>
                            )}
                        </View>
                    </View>

                    <Text style={styles.title} numberOfLines={2}>{complaint.title}</Text>

                    <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                            <Building2 size={13} color={Colors.textSecondary} />
                            <Text style={styles.metaText} numberOfLines={1}>
                                {complaint.category || 'General'}
                            </Text>
                        </View>
                        <View style={styles.metaItem}>
                            <Calendar size={13} color={Colors.textSecondary} />
                            <Text style={styles.metaText} numberOfLines={1}>
                                {complaint.createdAt ? formatShortDate(complaint.createdAt) : 'No date'}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.assigneeRow}>
                        <User size={13} color={Colors.textSecondary} />
                        <Text
                            style={[
                                styles.assigneeText,
                                resolvedAssignee === 'Unassigned' && styles.assigneeUnassigned,
                            ]}
                            numberOfLines={1}
                        >
                            {resolvedAssignee}
                        </Text>
                    </View>

                    <View style={[styles.footer, { borderTopColor: theme.border }]}>
                        <View style={styles.footerLeft}>
                            <View style={styles.priorityPill}>
                                <Flag size={11} color={priorityColor} fill={priorityColor} />
                                <Text style={styles.priorityText}>{priority}</Text>
                            </View>
                            {showOverdue ? (
                                <View style={styles.overduePill}>
                                    <Text style={styles.overdueText}>Overdue</Text>
                                </View>
                            ) : null}
                        </View>

                        {isClosed ? (
                            <Text style={styles.disabledHint}>Closed</Text>
                        ) : canOpen && !loading ? (
                            <View style={styles.cta}>
                                <Text style={styles.ctaText}>View details</Text>
                                <ChevronRight size={14} color={Colors.primary} />
                            </View>
                        ) : !canOpen && !loading ? (
                            <Text style={styles.disabledHint}>No details available</Text>
                        ) : null}
                    </View>
                </View>
            </Pressable>

            <Modal
                visible={!!menu}
                transparent
                animationType="none"
                statusBarTranslucent
                onRequestClose={closeMenu}
            >
                <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} accessibilityLabel="Close menu">
                    {menu ? (
                        <Animated.View
                            style={[
                                styles.menu,
                                {
                                    top: menu.top,
                                    left: menu.left,
                                    opacity: anim,
                                    transform: [
                                        { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                                    ],
                                },
                            ]}
                        >
                            {items.map((it, i) => (
                                <View key={it.key}>
                                    {i > 0 && <View style={styles.menuDivider} />}
                                    <MenuItem icon={it.icon} label={it.label} color={it.color} onPress={run(it.fn)} />
                                </View>
                            ))}
                        </Animated.View>
                    ) : null}
                </Pressable>
            </Modal>
        </>
    );
}

export default memo(ComplaintCard);

function formatShortDate(v) {
    if (!v) return '';
    const d = new Date(String(v).replace(' ', 'T'));
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function MenuItem({ icon: Icon, label, color, onPress }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="menuitem"
            accessibilityLabel={label}
            style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: Colors.primarySoft }]}
        >
            <View style={[styles.menuIcon, { backgroundColor: `${color}1A` }]}>
                <Icon size={14} color={color} />
            </View>
            <Text style={styles.menuLabel} numberOfLines={1}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row', borderRadius: 16, borderWidth: 1, overflow: 'hidden',
    },
    cardPressed: {
        opacity: 0.94, transform: [{ scale: 0.985 }], borderColor: Colors.primary,
    },
    cardDisabled: { opacity: 0.85 },
    accent: { width: 5 },
    body: { flex: 1, padding: Spacing.md },

    topRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        gap: 8, marginBottom: 10,
    },
    idRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
    idChip: { backgroundColor: '#fff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, flexShrink: 1 },
    idText: { fontSize: 12, fontWeight: '800', color: Colors.primary },
    typeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.06)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    typeText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },

    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    menuBtn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    menuBtnPressed: { backgroundColor: 'rgba(0,0,0,0.06)' },

    title: { fontSize: 15, fontWeight: '700', color: Colors.text, lineHeight: 21, marginBottom: 10 },

    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
    metaText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500', flexShrink: 1 },

    assigneeRow: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        marginBottom: 12,
    },
    assigneeText: { fontSize: 12, color: Colors.text, fontWeight: '600', flexShrink: 1 },
    assigneeUnassigned: { color: Colors.textSecondary, fontStyle: 'italic', fontWeight: '500' },

    footer: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderTopWidth: 1, paddingTop: 10,
    },
    footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    priorityPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    priorityText: { fontSize: 12, fontWeight: '700', color: Colors.text },
    overduePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: '#FEE2E2' },
    overdueText: { fontSize: 10, fontWeight: '800', color: '#DC2626', letterSpacing: 0.2 },

    cta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    ctaText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
    disabledHint: { fontSize: 11, fontStyle: 'italic', color: Colors.textSecondary },

    menu: {
        position: 'absolute', width: MENU_WIDTH, backgroundColor: Colors.card,
        borderRadius: 12, paddingVertical: MENU_PAD, borderWidth: 1, borderColor: Colors.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.16, shadowRadius: 12, elevation: 10,
    },
    menuItem: { height: ITEM_H, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10 },
    menuIcon: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
    menuLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.text },
    menuDivider: { height: 1, backgroundColor: Colors.border, marginHorizontal: 10 },
});