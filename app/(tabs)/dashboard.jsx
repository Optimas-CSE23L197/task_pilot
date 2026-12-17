import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, FlatList, RefreshControl,
    ActivityIndicator, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    Bell, Plus, CheckSquare, AlertCircle, Inbox, Sunrise, Sun, Moon,
} from 'lucide-react-native';

import { Colors } from '../../constants/colors';
import { Radius, Spacing, Typography } from '../../constants/theme';

import { useAuthStore } from '../../store/authStore';
import { useTaskStore } from '../../store/taskStore';
import { useComplaintStore } from '../../store/complaintStore';
import { useNotificationStore } from '../../store/notificationStore';
import { useMasterStore } from '../../store/masterStore';

import { useToast } from '../../hooks/useToast';
import { useTaskFormOptions } from '../../hooks/useTaskFormOptions';
import { useTrackItem } from '../../hooks/useTrackItem';
import { taskToForm, formToTaskPayload } from '../../utils/taskForm';
import { adaptTaskLogs } from '../../utils/taskAdapter';
import { writeTaskLog } from '../../service/taskTrackingService';
import { fetchUserTasksService, fetchUserComplaintsService } from '../../service/taskService';
import { getSessionCredentials } from '../../service/api';
import { notifyTaskEvent, notifyComplaintEvent } from '../../service/taskNotify';
import { matchesStatus } from '../../utils/status';

import TaskCard from '../../components/tasks/TaskCard';
import ComplaintCard from '../../components/complaints/ComplaintCard';
import Avatar from '../../components/common/Avatar';
import Toast from '../../components/common/Toast';
import AttendanceButton from '../../components/dashboard/AttendanceButton';
import AttendanceSheet from '../../components/dashboard/AttendanceSheet';

import TaskFormModal from '../../components/tasks/TaskFormModal';
import AssignTaskModal from '../../components/tasks/AssignTaskModal';
import TrackTaskModal from '../../components/tasks/TrackTaskModal';
import ComplaintFormModal from '../../components/complaints/ComplaintFormModal';
import ComplaintTrackModal from '../../components/complaints/ComplaintTrackModal';
import AssignTechnicianModal from '../../components/complaints/AssignTechnicianModal';
import { useRefreshStore } from '../../store/refreshStore';

// Chip definitions — `match` holds UI status labels; matching is done with
// matchesStatus() (normalized), so "3. Work-in-Progress" etc. all match.
const CHIP_DEFS = {
    all: { key: 'all', label: 'All' },
    open: { key: 'open', label: 'Open', match: ['Open'], color: Colors.textSecondary },
    assigned: { key: 'assigned', label: 'Assigned', match: ['Assigned'], color: Colors.warning },
    progress: { key: 'progress', label: 'In Progress', match: ['In Progress'], color: Colors.primaryDark },
    completed: { key: 'completed', label: 'Completed', match: ['Completed'], color: Colors.success },
    closed: { key: 'closed', label: 'Closed', match: ['Closed'], color: Colors.textSecondary },
};

// Per-module, per-tab chip order.
// "Open" only makes sense for items I raised → only on "Assigned by Me".
const CHIPS_BY_TAB = {
    tasks: {
        tome: ['all', 'assigned', 'progress', 'completed', 'closed'],
        byme: ['all', 'open', 'assigned', 'progress', 'completed', 'closed'],
    },
    complaints: {
        tome: ['all', 'assigned', 'progress', 'completed', 'closed'],
        byme: ['all', 'open', 'assigned', 'progress', 'completed', 'closed'],
    },
};

const CHANNEL_OPTIONS = [
    { id: 'email', name: 'Email' },
    { id: 'whatsapp', name: 'WhatsApp' },
    { id: 'qr_code', name: 'QR Code' },
    { id: 'web', name: 'Web' },
    { id: 'mobile_app', name: 'Mobile App' },
];

const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return { text: 'Good morning', Icon: Sunrise };
    if (h < 17) return { text: 'Good afternoon', Icon: Sun };
    return { text: 'Good evening', Icon: Moon };
};

export default function DashboardScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const user = useAuthStore((s) => s.user);
    const hydrated = useAuthStore((s) => s.hydrated);

    // ── Stores ──
    const notifications = useNotificationStore((s) => s.items);

    const fetchTaskDetail = useTaskStore((s) => s.fetchTaskDetail);
    const fetchComplaintDetail = useComplaintStore((s) => s.fetchComplaintDetail);
    const updateTask = useTaskStore((s) => s.updateTask);
    const createTask = useTaskStore((s) => s.createTask);
    const updateComplaint = useComplaintStore((s) => s.updateComplaint);
    const createComplaint = useComplaintStore((s) => s.createComplaint);
    const assignComplaint = useComplaintStore((s) => s.assignComplaint);
    const taskVersion = useRefreshStore((s) => s.taskVersion);
    const complaintVersion = useRefreshStore((s) => s.complaintVersion);

    // ── Master store ──
    const sites = useMasterStore((s) => s.sites);
    const buildings = useMasterStore((s) => s.buildings);
    const floors = useMasterStore((s) => s.floors);
    const zones = useMasterStore((s) => s.zones);
    const rooms = useMasterStore((s) => s.rooms);
    const assets = useMasterStore((s) => s.assets);
    const priorities = useMasterStore((s) => s.priorities);
    const slaPolicies = useMasterStore((s) => s.slaPolicies);
    const categories = useMasterStore((s) => s.categories);
    const users = useMasterStore((s) => s.users);
    const fetchMaster = useMasterStore((s) => s.fetchMaster);
    const masterLoading = useMasterStore((s) => s.isLoading);

    // ── Task form dropdowns ──
    const { options: formOptions, loading: optionsLoading } = useTaskFormOptions();

    // ── Toast ──
    const { toast, showToast, hideToast } = useToast();

    // ── UI state ──
    const [activeModule, setActiveModule] = useState('tasks');
    const [activeTab, setActiveTab] = useState('tome');
    const [statusFilter, setStatusFilter] = useState('all');
    const [attendanceOpen, setAttendanceOpen] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    // ── Server data ──
    const [taskList, setTaskList] = useState([]);
    const [complaintList, setComplaintList] = useState([]);
    const [listLoading, setListLoading] = useState(false);

    const reqIdRef = useRef(0);

    // ── Modal state ──
    const [selectedItem, setSelectedItem] = useState(null);
    const [activeModal, setActiveModal] = useState(null);
    const [loadingIntno, setLoadingIntno] = useState(null);

    // ── Initial master load ──
    useEffect(() => {
        if (!hydrated) return;
        fetchMaster();
    }, [hydrated, fetchMaster]);

    // ── Fetch the FULL list (status filtered on-device so chip counts stay correct) ──
    const loadLists = useCallback(async () => {
        if (!hydrated) return;
        const { compCd, userCd } = getSessionCredentials();
        const tome_by_me = activeTab === 'tome' ? 'tome' : 'byme';

        const reqId = ++reqIdRef.current;
        setListLoading(true);

        try {
            const [tasksRes, complaintsRes] = await Promise.all([
                fetchUserTasksService({
                    compcd: compCd,
                    usercd: userCd,
                    tome_by_me,
                    filter_status: '',
                    filter_prioritycd: 0,
                    filter_assignedtocd: 0,
                    filter_period: '',
                }),
                fetchUserComplaintsService({
                    compcd: compCd,
                    usercd: userCd,
                    tome_by_me,
                    filter_status: '',
                }),
            ]);

            if (reqId !== reqIdRef.current) return;

            setTaskList(tasksRes?.tasks ?? []);
            setComplaintList(complaintsRes?.complaints ?? []);
        } catch (e) {
            if (reqId !== reqIdRef.current) return;
            console.warn('dashboard lists failed:', e?.message || e);
            setTaskList([]);
            setComplaintList([]);
        } finally {
            if (reqId === reqIdRef.current) setListLoading(false);
        }
    }, [hydrated, activeTab]);

    useEffect(() => {
        loadLists();
    }, [loadLists, taskVersion, complaintVersion]);

    // Switching tab/module: keep the chip only if it still exists for the new tab
    useEffect(() => {
        const allowed = (CHIPS_BY_TAB[activeModule]?.[activeTab] ?? []);
        if (!allowed.includes(statusFilter)) setStatusFilter('all');
    }, [activeTab, activeModule, statusFilter]);

    const unreadCount = notifications.filter((n) => n.to === user?.id && !n.read).length;
    const isTask = activeModule === 'tasks';

    const groups = useMemo(() => {
        const keys = CHIPS_BY_TAB[activeModule]?.[activeTab] ?? CHIPS_BY_TAB[activeModule]?.byme ?? [];
        return keys.map((k) => CHIP_DEFS[k]).filter(Boolean);
    }, [activeModule, activeTab]);

    const employees = useMemo(() => formOptions?.users ?? [], [formOptions]);

    const complaintOptions = useMemo(() => ({
        channels: CHANNEL_OPTIONS,
        categories,
        requesters: users || [],
        priorities,
        sites, buildings, floors, zones, rooms, assets, slaPolicies,
    }), [users, categories, priorities, sites, buildings, floors, zones, rooms, assets, slaPolicies]);

    // ── Track modal (task) ──
    const track = useTrackItem('task', selectedItem?.intno, { auto: activeModal === 'track' });
    const { refresh: refreshTrack } = track;

    const liveItem = useMemo(
        () => taskList.find((t) => t.intno === String(selectedItem?.intno)) ?? selectedItem,
        [taskList, selectedItem]
    );

    const trackedTask = useMemo(() => {
        if (!liveItem) return null;
        const { timeline, remarks, extra } = adaptTaskLogs(track.data);
        return { ...liveItem, ...extra, timeline, remarks };
    }, [liveItem, track.data]);

    const handleTrackUpdated = useCallback(() => {
        refreshTrack();
        loadLists();
    }, [refreshTrack, loadLists]);

    // ── Track modal (complaint) ──
    const trackC = useTrackItem('complaint', selectedItem?.intno, { auto: activeModal === 'complaintTrack' });
    const { refresh: refreshTrackC } = trackC;

    const liveComplaint = useMemo(
        () => complaintList.find((c) => c.intno === String(selectedItem?.intno)) ?? selectedItem,
        [complaintList, selectedItem]
    );

    const trackedComplaint = useMemo(() => {
        if (!liveComplaint) return null;
        const { timeline, remarks, extra } = adaptTaskLogs(trackC.data);
        return { ...liveComplaint, ...extra, timeline, remarks };
    }, [liveComplaint, trackC.data]);

    const handleTrackUpdatedComplaint = useCallback(() => {
        refreshTrackC();
        loadLists();
    }, [refreshTrackC, loadLists]);

    const formTask = useMemo(
        () => (activeModal === 'form' && selectedItem ? taskToForm(selectedItem) : null),
        [activeModal, selectedItem]
    );

    // ── Data source: raw server list for the active module ──
    const source = isTask ? taskList : complaintList;

    // All items (including closed) are kept; the "Closed" chip filters them.
    // Closed cards are read-only (enforced in TaskCard / ComplaintCard).
    const visibleSource = source;

    // Counts for ALL chip keys (visible or not) so the hero stats always have values
    const counts = useMemo(() => {
        const c = { all: visibleSource.length };
        Object.values(CHIP_DEFS).forEach((g) => {
            if (!g.match) return;
            c[g.key] = visibleSource.filter((i) =>
                g.match.some((label) => matchesStatus(i, label))
            ).length;
        });
        return c;
    }, [visibleSource]);

    // Filter on-device using the active chip
    const listData = useMemo(() => {
        if (statusFilter === 'all') return visibleSource;
        const g = CHIP_DEFS[statusFilter];
        if (!g?.match) return visibleSource;
        return visibleSource.filter((i) =>
            g.match.some((label) => matchesStatus(i, label))
        );
    }, [visibleSource, statusFilter]);

    // "Done" = Completed + Closed
    const progress = counts.all
        ? Math.round((((counts.completed || 0) + (counts.closed || 0)) / counts.all) * 100)
        : 0;

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadLists();
        setRefreshing(false);
    }, [loadLists]);

    const switchModule = (m) => {
        setActiveModule(m);
        setStatusFilter('all');
    };

    const firstName = (user?.name || 'there').split(' ')[0];
    const today = new Date().toLocaleDateString('en-IN', {
        weekday: 'long', day: 'numeric', month: 'short',
    });
    const { text: greetingText, Icon: GreetingIcon } = getGreeting();

    // ── Card press → detail ──
    const handleCardPress = useCallback(async (intno, isTaskItem) => {
        if (!intno || loadingIntno) return;
        try {
            setLoadingIntno(intno);
            const res = isTaskItem
                ? await fetchTaskDetail(intno, { silent: true })
                : await fetchComplaintDetail(intno);
            if (!res?.success) {
                showToast(res?.error || `Could not load ${isTaskItem ? 'task' : 'complaint'} details`, 'error');
                return;
            }
            router.push({
                pathname: isTaskItem ? '/tasks/[id]' : '/complaints/[id]',
                params: { id: String(intno) },
            });
        } finally {
            setLoadingIntno(null);
        }
    }, [fetchTaskDetail, fetchComplaintDetail, loadingIntno, router, showToast]);

    const openMenu = (item, action) => {
        setSelectedItem(item);
        setActiveModal(action);
    };
    const closeModal = () => {
        setActiveModal(null);
        setSelectedItem(null);
    };

    const handleCreateNew = () => {
        setSelectedItem(null);
        setActiveModal(isTask ? 'form' : 'complaintForm');
    };

    // ── Task create/update ──
    const handleSaveForm = async (form) => {
        const payload = formToTaskPayload(form, user?.id);
        const isEdit = !!selectedItem;
        const res = isEdit
            ? await updateTask(selectedItem.intno, payload, selectedItem.raw)
            : await createTask(payload);

        if (!res?.success) {
            const msg = res?.error || 'Failed to save task';
            showToast(msg, 'error');
            throw new Error(msg);
        }

        const { compCd, userCd } = getSessionCredentials();

        if (!isEdit) {
            const assigned = [].concat(form.assignedTo ?? []);
            const names = assigned
                .map((id) => (formOptions.users || []).find(
                    (u) => String(u.id || u.code || u.usercd) === String(id)
                )?.name)
                .filter(Boolean).join(', ');
            notifyTaskEvent({
                event: 'create',
                task: {
                    intno: res.intno ?? res.task?.intno,
                    taskNo: res.task?.taskNo,
                    createdAt: new Date().toISOString(),
                    createdBy: userCd,
                    assignedTo: assigned,
                },
                actorUsercd: userCd, compcd: compCd, assignedToName: names,
            });
        } else {
            notifyTaskEvent({
                event: 'update',
                task: { ...selectedItem, assignedTo: form.assignedTo || selectedItem.assignedTo },
                actorUsercd: userCd, compcd: compCd, statusText: form.status,
            });
        }

        setActiveModal(null);
        useRefreshStore.getState().refreshTasks();
        showToast(isEdit ? 'Task updated successfully' : 'Task created successfully', 'success');
    };

    // ── Task assign ──
    const handleAssign = async (data) => {
        const { compCd, userCd } = getSessionCredentials();
        const targetId = String(data.assignedTo || '');
        const role = String(data.role || 'assignee').toLowerCase();

        const assignedUser = (formOptions.users || []).find(
            (u) => String(u.id || u.code || u.usercd) === targetId
        );
        const assignedName = assignedUser?.name || `User #${targetId}`;

        if (role === 'assignee') {
            setTaskList((prev) => prev.map((t) =>
                String(t.intno) === String(selectedItem.intno)
                    ? { ...t, assignedTo: targetId, assignedName }
                    : t
            ));
        }

        const res = await writeTaskLog({
            compcd: compCd, usercd: userCd,
            taskintno: selectedItem.intno,
            action: 'Assign', assigntocd: targetId, role,
        });

        if (!res?.success) {
            await loadLists();
            const msg = res?.error || 'Failed to assign task';
            showToast(msg, 'error');
            throw new Error(msg);
        }

        useRefreshStore.getState().refreshTasks();
        notifyTaskEvent({
            event: 'assign',
            task: { ...selectedItem, assignedTo: targetId },
            actorUsercd: userCd, compcd: compCd, assignedToName: assignedName,
            note: role !== 'assignee' ? `Role: ${role}` : undefined,
        });

        setActiveModal(null);
        showToast('Task assigned successfully', 'success');
    };

    // ── Task edit ──
    const openEditTask = useCallback(async (item) => {
        if (!item?.intno || loadingIntno) return;
        try {
            setLoadingIntno(item.intno);
            const res = await fetchTaskDetail(item.intno, { silent: true });
            if (!res?.success) {
                showToast(res?.error || 'Could not load task details', 'error');
                return;
            }
            setSelectedItem(res.task);
            setActiveModal('form');
        } finally {
            setLoadingIntno(null);
        }
    }, [fetchTaskDetail, loadingIntno, showToast]);

    // ── Complaint create/update ──
    const handleSaveComplaint = async (formData) => {
        const isEdit = !!selectedItem;
        const res = isEdit
            ? await updateComplaint(selectedItem.intno, formData)
            : await createComplaint({
                ...formData,
                requesterUserCd: formData.requesterUserCd || user?.id,
                assignedBy: user?.id,
                usercd: user?.id,
            });

        if (res?.success) {
            useRefreshStore.getState().refreshComplaints();

            if (!isEdit) {
                const { compCd, userCd } = getSessionCredentials();
                try {
                    notifyComplaintEvent({
                        event: 'create',
                        task: {
                            intno: res.intno ?? res.complaint?.intno,
                            complaintNo: res.complaint?.id,
                            createdAt: new Date().toISOString(),
                            createdBy: userCd,
                            assignedTo: formData.assignedTo ? [formData.assignedTo] : [],
                        },
                        actorUsercd: userCd, compcd: compCd,
                        assignedToName: (users || []).find(
                            (u) => String(u.id) === String(formData.assignedTo)
                        )?.name,
                    });
                } catch (e) {
                    console.warn('complaint create notify failed:', e?.message || e);
                }
            }

            setActiveModal(null);
            showToast(
                isEdit ? 'Complaint updated successfully' : 'Complaint created successfully',
                'success'
            );
        } else {
            showToast(res?.error || 'Failed to save complaint', 'error');
        }
    };

    const taskFor = (name) => (activeModal === name ? selectedItem : null);

    /* ───────────── Header (scrolls with the list) ───────────── */

    const ListHeader = (
        <View>
            {/* Hero */}
            <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
                <View pointerEvents="none" style={styles.heroCircleA} />
                <View pointerEvents="none" style={styles.heroCircleB} />
                <View pointerEvents="none" style={styles.heroCircleC} />
                <View pointerEvents="none" style={styles.heroGloss} />

                {/* Top row: avatar + actions */}
                <View style={styles.topRow}>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => router.push('/(tabs)/profile')}
                        style={styles.avatarRing}
                        accessibilityRole="button"
                        accessibilityLabel="Open profile"
                    >
                        <Avatar name={user?.name || 'User'} size={40} />
                    </TouchableOpacity>

                    <View style={styles.topActions}>
                        <AttendanceButton onPress={() => setAttendanceOpen(true)} />
                        <TouchableOpacity
                            activeOpacity={0.85}
                            style={styles.glassBtn}
                            onPress={() => router.push('/notifications')}
                            accessibilityRole="button"
                            accessibilityLabel="Notifications"
                        >
                            <Bell size={19} color="#fff" />
                            {unreadCount > 0 && (
                                <View style={styles.badge}>
                                    <Text style={styles.badgeText}>
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Greeting: full width, never hidden */}
                <View style={styles.greetBlock}>
                    <Text style={styles.dateText}>{today.toUpperCase()}</Text>
                    <View style={styles.greetRow}>
                        <GreetingIcon size={18} color="#FFD58A" />
                        <Text style={styles.greetText}>{greetingText}</Text>
                    </View>
                    <Text style={styles.nameText} numberOfLines={2}>
                        {firstName}
                    </Text>
                </View>

                {/* Glass stats — "To Do" = Open + Assigned, regardless of which chips are shown */}
                <View style={styles.statsRow}>
                    <View style={styles.glassCard}>
                        <Text style={styles.statValue}>
                            {(counts.open || 0) + (counts.assigned || 0)}
                        </Text>
                        <Text style={styles.statLabel}>{isTask ? 'To Do' : 'Open'}</Text>
                    </View>
                    <View style={styles.glassCard}>
                        <Text style={styles.statValue}>{counts.progress || 0}</Text>
                        <Text style={styles.statLabel}>In Progress</Text>
                    </View>
                    <View style={[styles.glassCard, styles.solidCard]}>
                        <Text style={[styles.statValue, styles.statValueSolid]}>{progress}%</Text>
                        <Text style={[styles.statLabel, styles.statLabelSolid]}>Done</Text>
                    </View>
                </View>

                <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progress}%` }]} />
                </View>
                <Text style={styles.progressCaption}>
                    {(counts.completed || 0) + (counts.closed || 0)} of {counts.all} {isTask ? 'tasks' : 'complaints'} done
                </Text>
            </View>

            {/* Module switch overlapping hero */}
            <View style={styles.segment}>
                <SegmentBtn
                    active={isTask}
                    icon={<CheckSquare size={16} color={isTask ? '#fff' : Colors.textSecondary} />}
                    label="Tasks"
                    onPress={() => switchModule('tasks')}
                />
                <SegmentBtn
                    active={!isTask}
                    icon={<AlertCircle size={16} color={!isTask ? '#fff' : Colors.textSecondary} />}
                    label="Complaints"
                    onPress={() => switchModule('complaints')}
                />
            </View>

            {/* Owner toggle */}
            <View style={styles.ownerSeg}>
                {[
                    { key: 'tome', label: 'Assigned to me' },
                    { key: 'byme', label: 'Assigned by me' },
                ].map((o) => {
                    const active = activeTab === o.key;
                    return (
                        <TouchableOpacity
                            key={o.key}
                            activeOpacity={0.8}
                            style={[styles.ownerSegBtn, active && styles.ownerSegBtnActive]}
                            onPress={() => setActiveTab(o.key)}
                        >
                            <Text style={[styles.ownerSegText, active && styles.ownerSegTextActive]}>
                                {o.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Status chips */}
            <FlatList
                horizontal
                data={groups}
                keyExtractor={(g) => g.key}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                renderItem={({ item: g }) => {
                    const active = statusFilter === g.key;
                    return (
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => setStatusFilter(g.key)}
                            style={[styles.chip, active && styles.chipActive]}
                        >
                            {g.color && (
                                <View
                                    style={[
                                        styles.chipDot,
                                        { backgroundColor: active ? '#fff' : g.color },
                                    ]}
                                />
                            )}
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                {g.label}
                            </Text>
                            <View style={[styles.chipCount, active && styles.chipCountActive]}>
                                <Text style={[styles.chipCountText, active && styles.chipCountTextActive]}>
                                    {counts[g.key] ?? 0}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    );
                }}
            />

            <View style={styles.sectionHeader}>
                <Text style={Typography.h3}>
                    {isTask ? 'My Tasks' : 'My Complaints'}
                </Text>
                <View style={styles.countPill}>
                    <Text style={styles.sectionCount}>
                        {listData.length} {listData.length === 1 ? 'item' : 'items'}
                    </Text>
                </View>
            </View>
        </View>
    );

    const initialLoading =
        (isTask
            ? (optionsLoading && !formOptions?.users?.length) || (listLoading && !taskList.length)
            : (masterLoading || listLoading) && !complaintList.length
        ) && !listData.length;

    if (initialLoading) {
        return (
            <SafeAreaView style={styles.loadingWrap} edges={['top']}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.loadingText}>Loading your dashboard…</Text>
            </SafeAreaView>
        );
    }

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            <FlatList
                data={listData}
                keyExtractor={(item, index) =>
                    `${activeModule}-${item.intno ?? item.id ?? 'unknown'}-${index}`
                }
                ListHeaderComponent={ListHeader}
                renderItem={({ item }) => (
                    <View style={styles.cardWrap}>
                        {isTask ? (
                            <TaskCard
                                task={item}
                                assigneeName={
                                    (formOptions.users || []).find(
                                        (u) => String(u.id || u.code || u.usercd) === String(item.assignedTo)
                                    )?.name || item.assignedName || 'Unassigned'
                                }
                                loading={loadingIntno === item.intno}
                                onPress={() => handleCardPress(item.intno, true)}
                                onEdit={() => openEditTask(item)}
                                onAssign={() => openMenu(item, 'assign')}
                                onTrack={() => openMenu(item, 'track')}
                                currentTab={activeTab}
                            />
                        ) : (
                            <ComplaintCard
                                complaint={item}
                                assigneeName={
                                    item.assignedToName ||
                                    (users || []).find(
                                        (u) => String(u.id) === String(item.assignedTo)
                                    )?.name ||
                                    'Unassigned'
                                }
                                loading={loadingIntno === item.intno}
                                onPress={() => handleCardPress(item.intno, false)}
                                onEdit={() => openMenu(item, 'complaintForm')}
                                onAssign={() => openMenu(item, 'complaintAssign')}
                                onTrack={() => openMenu(item, 'complaintTrack')}
                                currentTab={activeTab}
                            />
                        )}
                    </View>
                )}
                ListEmptyComponent={
                    listLoading ? (
                        <View style={styles.empty}>
                            <ActivityIndicator color={Colors.primary} />
                        </View>
                    ) : (
                        <View style={styles.empty}>
                            <View style={styles.emptyIcon}>
                                <Inbox size={28} color={Colors.textSecondary} />
                            </View>
                            <Text style={styles.emptyTitle}>Nothing here</Text>
                            <Text style={styles.emptySub}>
                                {statusFilter === 'all'
                                    ? `No ${isTask ? 'tasks' : 'complaints'} yet. Tap the button below to create one.`
                                    : 'No items match this filter.'}
                            </Text>
                        </View>
                    )
                }
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={Colors.primary}
                        colors={[Colors.primary]}
                        progressViewOffset={insets.top}
                    />
                }
                contentContainerStyle={{ paddingBottom: 110 }}
                showsVerticalScrollIndicator={false}
                style={styles.list}
            />

            {/* Floating create button */}
            <TouchableOpacity
                style={styles.fab}
                onPress={handleCreateNew}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={isTask ? 'New Task' : 'New Complaint'}
            >
                <Plus size={20} color="#fff" />
                <Text style={styles.fabText}>{isTask ? 'New Task' : 'New Complaint'}</Text>
            </TouchableOpacity>

            <AttendanceSheet open={attendanceOpen} onClose={() => setAttendanceOpen(false)} />

            <TaskFormModal
                visible={activeModal === 'form'}
                task={formTask}
                options={formOptions}
                loadingOptions={optionsLoading}
                currentUserId={user?.id}
                onClose={closeModal}
                onSave={handleSaveForm}
            />
            <AssignTaskModal
                visible={activeModal === 'assign'}
                task={selectedItem}
                employees={formOptions.users}
                loadingOptions={optionsLoading}
                onClose={closeModal}
                onSave={handleAssign}
            />
            <TrackTaskModal
                visible={activeModal === 'track'}
                task={trackedTask}
                loading={track.loading}
                error={track.error}
                canManageStatus={activeTab === 'byme'}
                onUpdated={handleTrackUpdated}
                onClose={closeModal}
            />

            <ComplaintFormModal
                visible={activeModal === 'complaintForm'}
                complaint={taskFor('complaintForm')}
                readOnly={false}
                onClose={closeModal}
                onSave={handleSaveComplaint}
                options={complaintOptions}
                loadingOptions={masterLoading}
            />
            <AssignTechnicianModal
                visible={activeModal === 'complaintAssign'}
                complaint={selectedItem}
                onClose={closeModal}
                onSave={async (data) => {
                    if (!selectedItem?.intno) return;

                    const res = await assignComplaint(selectedItem.intno, data.assignedTo);

                    if (res?.success) {
                        // Refresh Dashboard and Complaints.
                        useRefreshStore.getState().refreshComplaints();

                        const { compCd, userCd } = getSessionCredentials();

                        notifyComplaintEvent({
                            event: 'assign',
                            task: {
                                ...selectedItem,
                                assignedTo: data.assignedTo,
                            },
                            actorUsercd: userCd,
                            compcd: compCd,
                            assignedToName: (users || []).find(
                                (u) => String(u.id) === String(data.assignedTo)
                            )?.name,
                        });

                        closeModal();
                        showToast('Assigned successfully', 'success');
                    } else {
                        showToast(res?.error || 'Assign failed', 'error');
                    }
                }}
            />
            <ComplaintTrackModal
                visible={activeModal === 'complaintTrack'}
                complaint={trackedComplaint}
                loading={trackC.loading}
                error={trackC.error}
                canManageStatus={activeTab === 'byme'}
                onUpdated={handleTrackUpdatedComplaint}
                onClose={closeModal}
            />

            <Toast
                key={toast?.key}
                visible={!!toast}
                message={toast?.message}
                type={toast?.type}
                onHide={hideToast}
            />
        </View>
    );
}

function SegmentBtn({ active, icon, label, onPress }) {
    return (
        <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            onPress={onPress}
        >
            {icon}
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    list: { flex: 1, backgroundColor: Colors.background },

    loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
    loadingText: { marginTop: 12, color: Colors.textSecondary },

    /* Hero */
    hero: {
        backgroundColor: Colors.primary,
        borderBottomLeftRadius: 34,
        borderBottomRightRadius: 34,
        paddingHorizontal: Spacing.lg,
        paddingBottom: 44,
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
        backgroundColor: Colors.primaryDark,
        opacity: 0.35,
    },
    heroCircleC: {
        position: 'absolute', bottom: -60, right: 30,
        width: 150, height: 150, borderRadius: 75,
        backgroundColor: 'rgba(255,180,0,0.22)',
    },
    heroGloss: {
        position: 'absolute', top: 0, left: 0, right: 0, height: '45%',
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderBottomLeftRadius: 200,
        borderBottomRightRadius: 200,
    },

    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    avatarRing: {
        padding: 2,
        borderRadius: 24,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.55)',
    },
    topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    glassBtn: {
        width: 42, height: 42, borderRadius: 21,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
    },
    badge: {
        position: 'absolute', top: -3, right: -3,
        backgroundColor: Colors.danger,
        minWidth: 17, height: 17, borderRadius: 9,
        paddingHorizontal: 3,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderColor: Colors.primary,
    },
    badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },

    /* Greeting */
    greetBlock: { marginTop: 20 },
    dateText: {
        fontSize: 11, fontWeight: '700', letterSpacing: 1.4,
        color: 'rgba(255,255,255,0.7)',
    },
    greetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
    greetText: { fontSize: 17, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
    nameText: {
        fontSize: 32, lineHeight: 38, fontWeight: '800',
        letterSpacing: -0.5, color: '#fff', marginTop: 2,
    },

    /* Glass stats */
    statsRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 20 },
    glassCard: {
        flex: 1,
        paddingVertical: 14,
        alignItems: 'center',
        borderRadius: Radius.md,
        backgroundColor: 'rgba(255,255,255,0.16)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.28)',
        borderTopColor: 'rgba(255,255,255,0.5)',
    },
    solidCard: {
        backgroundColor: '#fff',
        borderColor: '#fff',
    },
    statValue: { fontSize: 24, fontWeight: '800', color: '#fff' },
    statValueSolid: { color: Colors.primary },
    statLabel: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.8)', marginTop: 2 },
    statLabelSolid: { color: Colors.textSecondary },

    progressTrack: {
        height: 6, borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.25)',
        marginTop: 16, overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: 3, backgroundColor: '#fff' },
    progressCaption: {
        fontSize: 11, fontWeight: '500',
        color: 'rgba(255,255,255,0.8)', marginTop: 6,
    },

    /* Module segment (overlaps hero) */
    segment: {
        flexDirection: 'row',
        backgroundColor: Colors.card,
        borderRadius: Radius.lg,
        padding: 5,
        marginHorizontal: Spacing.lg,
        marginTop: -24,
        borderWidth: 1,
        borderColor: Colors.border,
        elevation: 3,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
    },
    segmentBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 11, borderRadius: Radius.md, gap: 6,
    },
    segmentBtnActive: { backgroundColor: Colors.primary },
    segmentText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
    segmentTextActive: { color: '#fff' },

    /* Owner toggle */
    ownerSeg: {
        flexDirection: 'row',
        gap: Spacing.sm,
        paddingHorizontal: Spacing.lg,
        marginTop: Spacing.lg,
    },
    ownerSegBtn: {
        flex: 1, alignItems: 'center',
        paddingVertical: 10,
        borderRadius: Radius.md,
        borderWidth: 1, borderColor: Colors.border,
        backgroundColor: Colors.card,
    },
    ownerSegBtnActive: {
        backgroundColor: Colors.primarySoft,
        borderColor: Colors.primary,
    },
    ownerSegText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
    ownerSegTextActive: { color: Colors.primary, fontWeight: '700' },

    /* Chips */
    chipRow: {
        paddingHorizontal: Spacing.lg,
        paddingTop: Spacing.md,
        paddingBottom: 4,
        gap: 8,
    },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingVertical: 8, paddingLeft: 12, paddingRight: 8,
        borderRadius: 999,
        backgroundColor: Colors.card,
        borderWidth: 1, borderColor: Colors.border,
    },
    chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    chipDot: { width: 8, height: 8, borderRadius: 4 },
    chipText: { fontSize: 13, fontWeight: '600', color: Colors.text },
    chipTextActive: { color: '#fff' },
    chipCount: {
        minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: Colors.border,
    },
    chipCountActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
    chipCountText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
    chipCountTextActive: { color: '#fff' },

    /* List */
    sectionHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        marginTop: Spacing.lg, marginBottom: Spacing.sm,
    },
    countPill: {
        paddingHorizontal: 10, paddingVertical: 4,
        borderRadius: 999, backgroundColor: Colors.primarySoft,
    },
    sectionCount: { fontSize: 12, fontWeight: '700', color: Colors.primary },
    cardWrap: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.sm },

    empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
    emptyIcon: {
        width: 64, height: 64, borderRadius: 32,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: Colors.border, marginBottom: 12,
    },
    emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
    emptySub: {
        fontSize: 13, color: Colors.textSecondary,
        textAlign: 'center', marginTop: 4,
    },

    /* Floating action button */
    fab: {
        position: 'absolute',
        right: 20,
        bottom: 24,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 54,
        paddingHorizontal: 20,
        borderRadius: 27,
        backgroundColor: Colors.primary,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.35)',
        elevation: 8,
        shadowColor: Colors.primary,
        shadowOpacity: 0.4,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
    },
    fabText: { color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 0.3 },
});