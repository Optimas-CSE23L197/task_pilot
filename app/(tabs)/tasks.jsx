import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
    ScrollView, StatusBar, Animated, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, SlidersHorizontal, Search, X, AlertCircle, RefreshCw } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { useTaskStore } from '../../store/taskStore';
import { useToast } from '../../hooks/useToast';
import { taskToForm, formToTaskPayload } from '../../utils/taskForm';
import { adaptTaskLogs } from '../../utils/taskAdapter';
import { useTaskFormOptions } from '../../hooks/useTaskFormOptions';
import { useTrackItem } from '../../hooks/useTrackItem';
import { writeTaskLog } from '../../service/taskTrackingService';
import { fetchUserTasksService } from '../../service/taskService';
import { getSessionCredentials } from '../../service/api';
import { matchesStatus, uiStatusOf } from '../../utils/status';

import FilterBar from '../../components/common/FilterBar';
import EmptyState from '../../components/common/EmptyState';
import TaskCard from '../../components/tasks/TaskCard';
import TaskFormModal from '../../components/tasks/TaskFormModal';
import AssignTaskModal from '../../components/tasks/AssignTaskModal';
import TrackTaskModal from '../../components/tasks/TrackTaskModal';
import { notifyTaskEvent } from '../../service/taskNotify';
import { useRefreshStore } from '../../store/refreshStore';

const TABS = ['Assigned to Me', 'Assigned by Me'];
const STATUSES = ['All', 'Open', 'Assigned', 'In Progress', 'Completed', 'Closed'];
const PRIORITIES = ['All', 'Low', 'Medium', 'High', 'Critical'];

// "Open" only makes sense for tasks I raised: one assigned to me is at least "Assigned"
const QUICK_BY_TAB = {
    'Assigned to Me': ['All', 'Assigned', 'In Progress', 'Completed', 'Closed'],
    'Assigned by Me': ['All', 'Open', 'Assigned', 'In Progress', 'Completed', 'Closed'],
};

const STATUS_DOT = {
    Open: '#9CA3AF',
    Assigned: '#9CA3AF',
    'In Progress': '#F59E0B',
    Completed: '#16A34A',
    Closed: '#6B7280',
};

const PERIODS = {
    All: '',
    Today: 'T',
    'This Week': 'W',
    'This Month': 'M',
};

/* Skeleton loader (one shared pulse, native driver) */

function SkeletonList() {
    const pulse = useRef(new Animated.Value(0.45)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
                Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [pulse]);

    return (
        <Animated.View style={{ opacity: pulse }}>
            {[0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.skelCard}>
                    <View style={styles.skelRowTop}>
                        <View style={[styles.skelBlock, { width: 70 }]} />
                        <View style={[styles.skelBlock, { width: 80 }]} />
                    </View>
                    <View style={[styles.skelBlock, { width: '85%', height: 14, marginTop: 14 }]} />
                    <View style={[styles.skelBlock, { width: '55%', height: 12, marginTop: 10 }]} />
                    <View style={[styles.skelBlock, { width: 90, height: 22, marginTop: 16, borderRadius: 11 }]} />
                </View>
            ))}
        </Animated.View>
    );
}

export default function TasksScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const params = useLocalSearchParams();

    const user = useAuthStore((s) => s.user);
    const fetchTasks = useTaskStore((s) => s.fetchTasks);
    const updateTask = useTaskStore((s) => s.updateTask);
    const createTask = useTaskStore((s) => s.createTask);
    const fetchTaskDetail = useTaskStore((s) => s.fetchTaskDetail);
    const taskVersion = useRefreshStore((s) => s.taskVersion);

    const { options: formOptions, loading: optionsLoading } = useTaskFormOptions();
    const { showToast } = useToast();

    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [tab, setTab] = useState(TABS.includes(params.tab) ? params.tab : TABS[0]);
    const [status, setStatus] = useState(params.status ? uiStatusOf(params.status) : 'All');
    const [priority, setPriority] = useState('All');
    const [assignedTo, setAssignedTo] = useState('All');
    const [period, setPeriod] = useState('All');

    const [filterOpen, setFilterOpen] = useState(false);
    const [tempStatus, setTempStatus] = useState(status);
    const [tempPriority, setTempPriority] = useState(priority);
    const [tempAssignedTo, setTempAssignedTo] = useState('All');
    const [tempPeriod, setTempPeriod] = useState('All');

    const [selectedItem, setSelectedItem] = useState(null);
    const [activeModal, setActiveModal] = useState(null);
    const [loadingIntno, setLoadingIntno] = useState(null);

    // Server data: null = first load not finished yet
    const [serverTasks, setServerTasks] = useState(null);
    const [listLoading, setListLoading] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const reqIdRef = useRef(0);

    // Chips / filter options depend on the tab
    const quickStatuses = QUICK_BY_TAB[tab] ?? QUICK_BY_TAB['Assigned by Me'];
    const statusOptions = tab === 'Assigned to Me'
        ? STATUSES.filter((s) => s !== 'Open')
        : STATUSES;

    // Apply new params when the screen is already mounted
    useEffect(() => {
        if (params.tab && TABS.includes(params.tab)) setTab(params.tab);
        if (params.status) setStatus(uiStatusOf(params.status));
    }, [params.tab, params.status]);

    // A status that doesn't exist on the other tab goes back to All
    useEffect(() => {
        if (!statusOptions.includes(status)) setStatus('All');
    }, [tab]);

    // Debounce search (250ms)
    useEffect(() => {
        const t = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 250);
        return () => clearTimeout(t);
    }, [query]);

    useEffect(() => { fetchTasks(); }, [fetchTasks, taskVersion]);

    const priorityCd = useMemo(() => {
        if (priority === 'All') return 0;
        const hit = (formOptions.priorities || []).find(
            (p) => String(p.name).toLowerCase() === priority.toLowerCase()
        );
        if (hit) return hit.id ?? hit.code ?? 0;
        const FALLBACK = { low: 1, medium: 2, high: 3, critical: 4 };
        return FALLBACK[priority.toLowerCase()] ?? 0;
    }, [priority, formOptions.priorities]);

    const assignedToCd = useMemo(() => {
        if (assignedTo === 'All') return 0;
        const hit = (formOptions.users || []).find((u) => u.name === assignedTo);
        return hit?.id ?? hit?.code ?? hit?.usercd ?? 0;
    }, [assignedTo, formOptions.users]);

    // Status is filtered on the phone, so chip counts stay correct
    const loadServerTasks = useCallback(async () => {
        const { compCd, userCd } = getSessionCredentials();
        const reqId = ++reqIdRef.current;
        setListLoading(true);
        setLoadError(false);
        try {
            const res = await fetchUserTasksService({
                compcd: compCd,
                usercd: userCd,
                tome_by_me: tab === 'Assigned to Me' ? 'tome' : 'byme',
                filter_status: '',
                filter_prioritycd: priorityCd,
                filter_assignedtocd: assignedToCd,
                filter_period: PERIODS[period] ?? '',
            });
            if (reqId !== reqIdRef.current) return;
            setServerTasks(res?.tasks ?? []);
        } catch (e) {
            if (reqId !== reqIdRef.current) return;
            console.warn('server tasks failed:', e?.message || e);
            setLoadError(true);
            setServerTasks((prev) => prev ?? []);
        } finally {
            if (reqId === reqIdRef.current) setListLoading(false);
        }
    }, [tab, priorityCd, assignedToCd, period]);

    useEffect(() => {
        loadServerTasks();
    }, [loadServerTasks, taskVersion]);

    const refreshAll = useCallback(async () => {
        await Promise.all([loadServerTasks(), fetchTasks()]);
    }, [loadServerTasks, fetchTasks]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await refreshAll();
        setRefreshing(false);
    }, [refreshAll]);

    //  Track modal 
    const track = useTrackItem('task', selectedItem?.intno, { auto: activeModal === 'track' });
    const { refresh: refreshTrack } = track;

    const liveItem = useMemo(
        () => (serverTasks || []).find((t) => String(t.intno) === String(selectedItem?.intno)) ?? selectedItem,
        [serverTasks, selectedItem]
    );

    const trackedTask = useMemo(() => {
        if (!liveItem) return null;
        const { timeline, remarks, extra } = adaptTaskLogs(track.data);
        return { ...liveItem, ...extra, timeline, remarks };
    }, [liveItem, track.data]);

    const handleTrackUpdated = useCallback(() => {
        refreshTrack();
        refreshAll();
    }, [refreshTrack, refreshAll]);

    const formTask = useMemo(
        () => (activeModal === 'form' && selectedItem ? taskToForm(selectedItem) : null),
        [activeModal, selectedItem]
    );

    //  Derived lists 
    // Closed items are kept in the list (shown under the "Closed" chip),
    // but their cards are read-only (see TaskCard).
    const scoped = useMemo(() => {
        const list = (serverTasks || []).filter((t) => {
            if (priority !== 'All' && String(t.priority).toLowerCase() !== priority.toLowerCase()) return false;
            return true;
        });
        if (!debouncedQuery) return list;
        return list.filter(
            (t) =>
                (t.title || '').toLowerCase().includes(debouncedQuery) ||
                (t.taskNo || '').toLowerCase().includes(debouncedQuery)
        );
    }, [serverTasks, debouncedQuery, priority]);

    const statusCounts = useMemo(() => {
        const c = { All: scoped.length };
        STATUSES.slice(1).forEach((s) => { c[s] = scoped.filter((t) => matchesStatus(t, s)).length; });
        return c;
    }, [scoped]);

    const filtered = useMemo(
        () => (status === 'All' ? scoped : scoped.filter((t) => matchesStatus(t, status))),
        [scoped, status]
    );

    const stats = useMemo(() => {
        const todo = (statusCounts.Open || 0) + (statusCounts.Assigned || 0);
        const progress = statusCounts['In Progress'] || 0;
        const done = (statusCounts.Completed || 0) + (statusCounts.Closed || 0);
        const pct = scoped.length ? Math.round((done / scoped.length) * 100) : 0;
        return { todo, progress, pct };
    }, [statusCounts, scoped.length]);

    const activeFilterCount =
        (status !== 'All' ? 1 : 0) + (priority !== 'All' ? 1 : 0) +
        (assignedTo !== 'All' ? 1 : 0) + (period !== 'All' ? 1 : 0);

    const hasAnyFilter = activeFilterCount > 0 || !!query;

    // Removable pills for filters not visible as quick chips
    const pills = useMemo(() => {
        const p = [];
        if (status !== 'All' && !quickStatuses.includes(status)) {
            p.push({ key: 'status', label: `Status: ${status}`, clear: () => setStatus('All') });
        }
        if (priority !== 'All') p.push({ key: 'priority', label: `Priority: ${priority}`, clear: () => setPriority('All') });
        if (assignedTo !== 'All') p.push({ key: 'assigned', label: `To: ${assignedTo}`, clear: () => setAssignedTo('All') });
        if (period !== 'All') p.push({ key: 'period', label: period, clear: () => setPeriod('All') });
        return p;
    }, [status, priority, assignedTo, period, quickStatuses]);

    const openFilters = () => {
        setTempStatus(status);
        setTempPriority(priority);
        setTempAssignedTo(assignedTo);
        setTempPeriod(period);
        setFilterOpen(true);
    };

    const clearAll = () => {
        setStatus('All');
        setPriority('All');
        setAssignedTo('All');
        setPeriod('All');
        setQuery('');
    };

    const openMenu = (item, action) => {
        setSelectedItem(item);
        setActiveModal(action);
    };

    const handleCreateNew = () => {
        setSelectedItem(null);
        setActiveModal('form');
    };

    const handleCardPress = useCallback(async (intno) => {
        if (!intno || loadingIntno) return;
        try {
            setLoadingIntno(intno);
            const res = await fetchTaskDetail(intno, { silent: true });
            if (!res?.success) {
                showToast(res?.error || 'Could not load task details', 'error');
                return;
            }
            router.push({ pathname: '/tasks/[id]', params: { id: String(intno) } });
        } finally {
            setLoadingIntno(null);
        }
    }, [fetchTaskDetail, router, loadingIntno, showToast]);

    const openEdit = useCallback(async (item) => {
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

    // Throws on failure so the form stays open with the user's input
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
                .map((id) => formOptions.users?.find((u) => String(u.id || u.code || u.usercd) === String(id))?.name)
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
                actorUsercd: userCd,
                compcd: compCd,
                assignedToName: names,
            });
        } else {
            notifyTaskEvent({
                event: 'update',
                task: { ...selectedItem, assignedTo: form.assignedTo || selectedItem.assignedTo },
                actorUsercd: userCd,
                compcd: compCd,
                statusText: form.status,
            });
        }

        setActiveModal(null);
        useRefreshStore.getState().refreshTasks();
        showToast(isEdit ? 'Task updated successfully' : 'Task created successfully', 'success');
    };

    const handleAssign = async (data) => {
        const { compCd, userCd } = getSessionCredentials();

        const targetId = String(data.assignedTo || '');
        const role = String(data.role || 'assignee').toLowerCase();

        const assignedUser = formOptions.users?.find(
            (u) =>
                String(u.id || u.code || u.usercd) === targetId
        );

        const assignedName =
            assignedUser?.name || `User #${targetId}`;

        // Optimistic update.
        if (role === 'assignee') {
            setServerTasks((prev) =>
                (prev || []).map((t) =>
                    String(t.intno) === String(selectedItem.intno)
                        ? {
                            ...t,
                            assignedTo: targetId,
                            assignedName,
                        }
                        : t
                )
            );
        }

        const res = await writeTaskLog({
            compcd: compCd,
            usercd: userCd,
            taskintno: selectedItem.intno,
            action: 'Assign',
            assigntocd: targetId,
            role,
        });

        if (!res?.success) {
            // Revert optimistic update.
            await refreshAll();

            const msg = res?.error || 'Failed to assign task';

            showToast(msg, 'error');

            throw new Error(msg);
        }

        // Refresh Dashboard and Tasks screens.
        useRefreshStore.getState().refreshTasks();

        notifyTaskEvent({
            event: 'assign',
            task: {
                ...selectedItem,
                assignedTo: targetId,
            },
            actorUsercd: userCd,
            compcd: compCd,
            assignedToName: assignedName,
            note: role !== 'assignee'
                ? `Role: ${role}`
                : undefined,
        });

        setActiveModal(null);

        showToast(
            'Task assigned successfully',
            'success'
        );
    };

    /* ─ Header (scrolls with the list) ─ */

    const ListHeader = (
        <View>
            {/* Hero */}
            <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
                <View pointerEvents="none" style={styles.heroCircleA} />
                <View pointerEvents="none" style={styles.heroCircleB} />
                <View pointerEvents="none" style={styles.heroCircleC} />
                <View pointerEvents="none" style={styles.heroGloss} />

                <Text style={styles.heroKicker}>YOUR WORK</Text>
                <Text style={styles.heroTitle}>Tasks</Text>
                <Text style={styles.heroSub}>
                    {filtered.length} {filtered.length === 1 ? 'task' : 'tasks'}
                    {hasAnyFilter ? ' (filtered)' : ''}
                </Text>

                <View style={styles.statsRow}>
                    <View style={styles.glassCard}>
                        <Text style={styles.statValue}>{stats.todo}</Text>
                        <Text style={styles.statLabel}>To Do</Text>
                    </View>
                    <View style={styles.glassCard}>
                        <Text style={styles.statValue}>{stats.progress}</Text>
                        <Text style={styles.statLabel}>In Progress</Text>
                    </View>
                    <View style={[styles.glassCard, styles.solidCard]}>
                        <Text style={[styles.statValue, { color: Colors.primary }]}>{stats.pct}%</Text>
                        <Text style={[styles.statLabel, { color: Colors.textSecondary }]}>Done</Text>
                    </View>
                </View>
            </View>

            {/* Search + filter (overlaps hero) */}
            <View style={styles.searchRow}>
                <View style={styles.searchBox}>
                    <Search size={18} color={Colors.textSecondary} />
                    <TextInput
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Search by title or task no."
                        placeholderTextColor={Colors.textSecondary}
                        style={styles.searchInput}
                        returnKeyType="search"
                    />
                    {query.length > 0 && (
                        <TouchableOpacity
                            onPress={() => setQuery('')}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel="Clear search"
                        >
                            <X size={16} color={Colors.textSecondary} />
                        </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity
                    style={styles.filterBtn}
                    onPress={openFilters}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Open filters"
                >
                    <SlidersHorizontal size={18} color={Colors.text} />
                    {activeFilterCount > 0 && (
                        <View style={styles.filterBadge}>
                            <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            {/* Segmented tabs */}
            <View style={styles.seg}>
                {TABS.map((t) => {
                    const active = tab === t;
                    return (
                        <TouchableOpacity
                            key={t}
                            onPress={() => setTab(t)}
                            activeOpacity={0.85}
                            style={[styles.segBtn, active && styles.segBtnActive]}
                        >
                            <Text style={[styles.segText, active && styles.segTextActive]}>{t}</Text>
                            {active && serverTasks !== null && (
                                <View style={styles.segCount}>
                                    <Text style={styles.segCountText}>{scoped.length}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Quick status chips */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
            >
                {quickStatuses.map((s) => {
                    const active = status === s;
                    return (
                        <TouchableOpacity
                            key={s}
                            onPress={() => setStatus(s)}
                            activeOpacity={0.8}
                            style={[styles.chip, active && styles.chipActive]}
                        >
                            {s !== 'All' && (
                                <View
                                    style={[
                                        styles.chipDot,
                                        { backgroundColor: active ? '#fff' : STATUS_DOT[s] },
                                    ]}
                                />
                            )}
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
                            <View style={[styles.chipCount, active && styles.chipCountActive]}>
                                <Text style={[styles.chipCountText, active && styles.chipCountTextActive]}>
                                    {statusCounts[s] ?? 0}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            {/* Active filter pills */}
            {pills.length > 0 && (
                <View style={styles.pillsRow}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.pillsScroll}
                    >
                        {pills.map((p) => (
                            <View key={p.key} style={styles.activePill}>
                                <Text style={styles.activePillText}>{p.label}</Text>
                                <TouchableOpacity
                                    onPress={p.clear}
                                    hitSlop={10}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Remove ${p.label}`}
                                >
                                    <X size={13} color={Colors.primary} />
                                </TouchableOpacity>
                            </View>
                        ))}
                    </ScrollView>
                    <TouchableOpacity onPress={clearAll}>
                        <Text style={styles.clearText}>Clear all</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Error banner */}
            {loadError && (
                <View style={styles.errorBanner}>
                    <AlertCircle size={16} color={Colors.danger} />
                    <Text style={styles.errorText}>Could not load tasks.</Text>
                    <TouchableOpacity
                        onPress={loadServerTasks}
                        style={styles.retryBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Retry"
                    >
                        <RefreshCw size={13} color={Colors.danger} />
                        <Text style={styles.retryText}>Retry</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );

    const dimList = listLoading && serverTasks !== null;

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            <FlatList
                data={serverTasks === null ? [] : filtered}
                keyExtractor={(item) => String(item.intno ?? item.id)}
                ListHeaderComponent={ListHeader}
                style={[styles.list, dimList && { opacity: 0.55 }]}
                contentContainerStyle={styles.listContent}
                ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
                renderItem={({ item }) => {
                    const assignee = (formOptions.users || []).find(
                        (u) => String(u.id || u.code || u.usercd) === String(item.assignedTo)
                    );
                    return (
                        <View style={styles.cardWrap}>
                            <TaskCard
                                task={item}
                                assigneeName={assignee?.name || item.assignedName || 'Unassigned'}
                                loading={loadingIntno === item.intno}
                                onPress={handleCardPress}
                                onEdit={openEdit}
                                onAssign={(t) => openMenu(t, 'assign')}
                                onTrack={(t) => openMenu(t, 'track')}
                                currentTab={tab === 'Assigned to Me' ? 'tome' : 'byme'}
                            />
                        </View>
                    );
                }}
                ListEmptyComponent={
                    serverTasks === null ? (
                        <View style={styles.cardWrap}>
                            <SkeletonList />
                        </View>
                    ) : (
                        <EmptyState
                            title={hasAnyFilter ? 'No matching tasks' : 'No tasks yet'}
                            subtitle={
                                hasAnyFilter
                                    ? 'Try changing or clearing your filters.'
                                    : tab === 'Assigned to Me'
                                        ? 'Nothing is assigned to you right now.'
                                        : 'You have not assigned any tasks yet.'
                            }
                            actionLabel={hasAnyFilter ? 'Clear filters' : 'Create Task'}
                            onAction={hasAnyFilter ? clearAll : handleCreateNew}
                        />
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
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            />

            {/* Floating create button */}
            <TouchableOpacity
                style={styles.fab}
                onPress={handleCreateNew}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="New Task"
            >
                <Plus size={20} color="#fff" />
                <Text style={styles.fabText}>New Task</Text>
            </TouchableOpacity>

            <FilterBar
                open={filterOpen}
                onClose={() => setFilterOpen(false)}
                statusOptions={statusOptions}
                status={tempStatus}
                onStatus={setTempStatus}
                priorityOptions={PRIORITIES}
                priority={tempPriority}
                onPriority={setTempPriority}
                assignedToOptions={['All', ...(formOptions.users || []).map((u) => u.name)]}
                assignedTo={tempAssignedTo}
                onAssignedTo={setTempAssignedTo}
                periodOptions={Object.keys(PERIODS)}
                period={tempPeriod}
                onPeriod={setTempPeriod}
                onReset={() => {
                    setTempStatus('All'); setTempPriority('All');
                    setTempAssignedTo('All'); setTempPeriod('All');
                }}
                onApply={() => {
                    setStatus(tempStatus); setPriority(tempPriority);
                    setAssignedTo(tempAssignedTo); setPeriod(tempPeriod);
                    setFilterOpen(false);
                }}
            />

            <TaskFormModal
                visible={activeModal === 'form'}
                task={formTask}
                options={formOptions}
                loadingOptions={optionsLoading}
                currentUserId={user?.id}
                onClose={() => setActiveModal(null)}
                onSave={handleSaveForm}
            />

            <AssignTaskModal
                visible={activeModal === 'assign'}
                task={selectedItem}
                employees={formOptions.users}
                loadingOptions={optionsLoading}
                onClose={() => setActiveModal(null)}
                onSave={handleAssign}
            />

            <TrackTaskModal
                visible={activeModal === 'track'}
                task={trackedTask}
                loading={track.loading}
                error={track.error}
                canManageStatus={tab === 'Assigned by Me'}
                onUpdated={handleTrackUpdated}
                onClose={() => setActiveModal(null)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    list: { flex: 1, backgroundColor: Colors.background },
    listContent: { paddingBottom: 110 },
    cardWrap: { paddingHorizontal: Spacing.lg },

    /* Hero */
    hero: {
        backgroundColor: Colors.primary,
        borderBottomLeftRadius: 34,
        borderBottomRightRadius: 34,
        paddingHorizontal: Spacing.lg,
        paddingBottom: 48,
        overflow: 'hidden',
    },
    heroCircleA: {
        position: 'absolute', top: -90, right: -70,
        width: 260, height: 260, borderRadius: 130,
        backgroundColor: 'rgba(255,255,255,0.10)',
    },
    heroCircleB: {
        position: 'absolute', top: 110, left: -90,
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
    heroKicker: {
        fontSize: 11, fontWeight: '700', letterSpacing: 1.4,
        color: 'rgba(255,255,255,0.7)',
    },
    heroTitle: {
        fontSize: 32, lineHeight: 38, fontWeight: '800',
        letterSpacing: -0.5, color: '#fff', marginTop: 4,
    },
    heroSub: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)', marginTop: 2 },

    statsRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 18 },
    glassCard: {
        flex: 1, paddingVertical: 13, alignItems: 'center',
        borderRadius: Radius.md,
        backgroundColor: 'rgba(255,255,255,0.16)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
        borderTopColor: 'rgba(255,255,255,0.5)',
    },
    solidCard: { backgroundColor: '#fff', borderColor: '#fff' },
    statValue: { fontSize: 22, fontWeight: '800', color: '#fff' },
    statLabel: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.8)', marginTop: 2 },

    /* Search */
    searchRow: {
        flexDirection: 'row', gap: 10,
        paddingHorizontal: Spacing.lg, marginTop: -26,
    },
    searchBox: {
        flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
        height: 50, paddingHorizontal: 14, borderRadius: 16,
        backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
    },
    searchInput: { flex: 1, fontSize: 14, color: Colors.text, paddingVertical: 0 },
    filterBtn: {
        width: 50, height: 50, borderRadius: 16,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
    },
    filterBadge: {
        position: 'absolute', top: -5, right: -5,
        minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: Colors.primary, borderWidth: 2, borderColor: Colors.background,
    },
    filterBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },

    /* Segmented tabs */
    seg: {
        flexDirection: 'row', gap: Spacing.sm,
        paddingHorizontal: Spacing.lg, marginTop: Spacing.lg,
    },
    segBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        paddingVertical: 11, borderRadius: Radius.md,
        borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.card,
    },
    segBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    segText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
    segTextActive: { color: '#fff' },
    segCount: {
        minWidth: 22, height: 20, borderRadius: 10, paddingHorizontal: 6,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.25)',
    },
    segCountText: { fontSize: 11, fontWeight: '800', color: '#fff' },

    /* Chips */
    chips: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.sm, gap: 8 },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingVertical: 8, paddingLeft: 12, paddingRight: 8, borderRadius: 999,
        backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
    },
    chipActive: { backgroundColor: Colors.text, borderColor: Colors.text },
    chipDot: { width: 8, height: 8, borderRadius: 4 },
    chipText: { fontSize: 13, fontWeight: '600', color: Colors.text },
    chipTextActive: { color: '#fff' },
    chipCount: {
        minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
        alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.border,
    },
    chipCountActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
    chipCountText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
    chipCountTextActive: { color: '#fff' },

    /* Active pills */
    pillsRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingLeft: Spacing.lg, paddingRight: Spacing.lg, paddingBottom: Spacing.sm,
    },
    pillsScroll: { gap: 8, paddingRight: 12 },
    activePill: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999,
        backgroundColor: Colors.primarySoft,
    },
    activePillText: { fontSize: 12, fontWeight: '600', color: Colors.primary },
    clearText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },

    /* Error banner */
    errorBanner: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        marginHorizontal: Spacing.lg, marginBottom: Spacing.sm,
        paddingVertical: 10, paddingHorizontal: 12, borderRadius: Radius.md,
        backgroundColor: Colors.dangerSoft || '#FEE2E2',
    },
    errorText: { flex: 1, fontSize: 12, fontWeight: '600', color: Colors.danger },
    retryBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    retryText: { fontSize: 12, fontWeight: '800', color: Colors.danger },

    /* Skeleton */
    skelCard: {
        padding: Spacing.md, borderRadius: 16, marginBottom: Spacing.sm,
        backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
    },
    skelRowTop: { flexDirection: 'row', justifyContent: 'space-between' },
    skelBlock: { height: 18, borderRadius: 6, backgroundColor: Colors.border },

    /* FAB */
    fab: {
        position: 'absolute', right: 20, bottom: 24,
        flexDirection: 'row', alignItems: 'center', gap: 8,
        height: 54, paddingHorizontal: 20, borderRadius: 27,
        backgroundColor: Colors.primary,
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
        elevation: 8, shadowColor: Colors.primary,
        shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
    },
    fabText: { color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 0.3 },
});