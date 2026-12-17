import { memo, useRef, useState, useEffect, useMemo } from 'react';
import {
    View, Text, StyleSheet, Pressable, Modal, Animated, useWindowDimensions, ActivityIndicator,
} from 'react-native';
import {
    MoreVertical, Calendar, Building2, Pencil, Activity, UserPlus, Flag, ChevronRight, Eye, Clock, User,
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

const getTheme = (status = '') => {
    const s = String(status).toLowerCase();
    if (s === 'in progress' || s === 'on hold') return STATUS_THEME.yellow;
    if (['completed', 'closed', 'resolved'].includes(s)) return STATUS_THEME.green;
    if (['cancelled', 'canceled'].includes(s)) return STATUS_THEME.red;
    return STATUS_THEME.gray;
};

const PRIORITY_COLOR = {
    critical: '#B91C1C', urgent: '#DC2626', high: '#DC2626', medium: '#F59E0B', low: '#16A34A',
};

// Reads the due date from the usual field names; returns null if none/invalid
const parseDue = (task) => {
    const raw =
        task.dueDate ?? task.endDate ?? task.raw?.enddate ?? task.raw?.duedate ?? task.raw?.end_date;
    if (!raw) return null;
    const str = String(raw).trim();
    const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/); // dd-mm-yyyy or dd/mm/yyyy
    const d = dmy ? new Date(+dmy[3], +dmy[2] - 1, +dmy[1]) : new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const MENU_WIDTH = 150;
const ITEM_H = 40;
const MENU_PAD = 4;
const EDGE = 12;

function TaskCard({ task, assigneeName, onPress, onEdit, onTrack, onAssign, loading = false, currentTab = 'tome' }) {
    const { width: screenW, height: screenH } = useWindowDimensions();
    const theme = getTheme(task.status);
    const btnRef = useRef(null);
    const [menu, setMenu] = useState(null);
    const anim = useRef(new Animated.Value(0)).current;

    const priority = task.priority || 'Normal';
    const priorityColor = PRIORITY_COLOR[String(priority).toLowerCase()] || Colors.textSecondary;
    const number = task.taskNo || task.id;
    const canOpen = Boolean(task.intno);

    const s = String(task.status).toLowerCase();
    const isCreator = currentTab === 'byme';
    const isFinished = ['completed', 'closed', 'cancelled'].includes(s);
    const isClosed = s === 'closed' || s === 'cancelled';

    // Assignee: prefer the prop from the screen, then any name already on the task
    const resolvedAssignee =
        assigneeName ||
        task.assignedName ||
        task.assignedToName ||
        task.assigneeName ||
        (typeof task.assignedTo === 'string' && !/^\d+$/.test(task.assignedTo) ? task.assignedTo : null) ||
        'Unassigned';

    // "Assigned by me": Edit + Assign (until finished). Track is allowed on both tabs,
    // but on "Assigned to Me" the assignee must NOT change status manually — Track there
    // is view-only (the modal's canManageStatus gates the buttons).
    const canEdit = isCreator && !isFinished;
    const canAssign = isCreator && !isFinished;
    const canTrack = !isFinished;
    // Closed items are read-only everywhere: no actions at all
    const actionsEnabled = !isClosed;

    // Overdue / due today
    const dueState = useMemo(() => {
        if (isFinished) return null;
        const due = parseDue(task);
        if (!due) return null;
        const today = startOfDay(new Date());
        const dueDay = startOfDay(due);
        if (dueDay < today) return 'overdue';
        if (dueDay === today) return 'today';
        return null;
    }, [task, isFinished]);

    // Menu items (dividers only between items)
    const items = [];
    if (actionsEnabled && canEdit) items.push({ key: 'edit', icon: Pencil, label: 'Edit', color: Colors.primary, fn: () => onEdit?.(task) });
    if (actionsEnabled && canTrack) items.push({ key: 'track', icon: Activity, label: 'Track', color: '#7C3AED', fn: () => onTrack?.(task) });
    if (actionsEnabled && canAssign) items.push({ key: 'assign', icon: UserPlus, label: 'Assign', color: '#16A34A', fn: () => onAssign?.(task) });
    if (!items.length && canOpen && !isClosed) {
        items.push({ key: 'view', icon: Eye, label: 'View Details', color: Colors.textSecondary, fn: () => onPress?.(task.intno) });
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
        onPress?.(task.intno);
    };

    return (
        <>
            <Pressable
                onPress={handleCardPress}
                disabled={loading || !canOpen || isClosed}
                android_ripple={canOpen && !isClosed ? { color: 'rgba(0,0,0,0.06)' } : undefined}
                accessibilityRole={canOpen && !isClosed ? 'button' : 'none'}
                accessibilityState={{ disabled: !canOpen || isClosed, busy: loading }}
                accessibilityLabel={`Task ${number}, ${task.title}${canOpen && !isClosed ? '. Tap to view details.' : ''}`}
                style={({ pressed }) => [
                    styles.card,
                    { backgroundColor: theme.bg, borderColor: theme.border },
                    pressed && canOpen && styles.cardPressed,
                    !canOpen && styles.cardDisabled,
                ]}
            >
                {/* Priority strip */}
                <View
                    style={[
                        styles.accent,
                        { backgroundColor: PRIORITY_COLOR[String(priority).toLowerCase()] || theme.accent },
                    ]}
                />

                <View style={styles.body}>
                    <View style={styles.topRow}>
                        <View style={styles.idRow}>
                            <View style={styles.idChip}>
                                <Text style={styles.idText} numberOfLines={1}>#{number}</Text>
                            </View>
                            <View style={styles.typeChip}>
                                <Text style={styles.typeText} numberOfLines={1}>{task.type || 'Regular'}</Text>
                            </View>
                        </View>

                        <View style={styles.headerActions}>
                            {loading
                                ? <ActivityIndicator size="small" color={Colors.primary} />
                                : <StatusBadge status={task.status} />}

                            {items.length > 0 && (
                                <Pressable
                                    ref={btnRef}
                                    collapsable={false}
                                    onPress={(e) => { e?.stopPropagation?.(); openMenu(); }}
                                    hitSlop={12}
                                    accessibilityRole="button"
                                    accessibilityLabel="Task options"
                                    style={({ pressed }) => [styles.menuBtn, pressed && styles.menuBtnPressed]}
                                >
                                    <MoreVertical size={16} color={Colors.textSecondary} />
                                </Pressable>
                            )}
                        </View>
                    </View>

                    <Text style={styles.title} numberOfLines={2}>{task.title}</Text>

                    <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                            <Building2 size={13} color={Colors.textSecondary} />
                            <Text style={styles.metaText} numberOfLines={1}>{task.department || 'General'}</Text>
                        </View>
                        {/* <View style={styles.metaItem}>
                            <Calendar size={13} color={Colors.textSecondary} />
                            <Text style={styles.metaText} numberOfLines={1}>{task.schedule || 'No schedule'}</Text>
                        </View> */}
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

                            {dueState && (
                                <View
                                    style={[
                                        styles.duePill,
                                        dueState === 'overdue' ? styles.dueOverdue : styles.dueToday,
                                    ]}
                                >
                                    <Clock size={11} color={dueState === 'overdue' ? '#B91C1C' : '#B45309'} />
                                    <Text
                                        style={[
                                            styles.dueText,
                                            { color: dueState === 'overdue' ? '#B91C1C' : '#B45309' },
                                        ]}
                                    >
                                        {dueState === 'overdue' ? 'Overdue' : 'Due today'}
                                    </Text>
                                </View>
                            )}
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

            <Modal visible={!!menu} transparent animationType="none" statusBarTranslucent onRequestClose={closeMenu}>
                <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} accessibilityLabel="Close menu">
                    {menu ? (
                        <Animated.View
                            style={[
                                styles.menu,
                                {
                                    top: menu.top, left: menu.left,
                                    opacity: anim,
                                    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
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

export default memo(TaskCard);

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
        opacity: 0.94,
        transform: [{ scale: 0.985 }],
        borderColor: Colors.primary,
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
    typeChip: { backgroundColor: 'rgba(0,0,0,0.06)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    typeText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },

    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },

    menuBtn: {
        width: 26, height: 26, borderRadius: 13,
        alignItems: 'center', justifyContent: 'center',
    },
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
    footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    priorityPill: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    },
    priorityText: { fontSize: 12, fontWeight: '700', color: Colors.text },

    duePill: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
    },
    dueOverdue: { backgroundColor: '#FEE2E2' },
    dueToday: { backgroundColor: '#FEF3C7' },
    dueText: { fontSize: 11, fontWeight: '800' },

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