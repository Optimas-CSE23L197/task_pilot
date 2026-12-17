import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Modal, View, Text, StyleSheet, Pressable, ScrollView,
    KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    X, PlusCircle, Save, ClipboardList, Users, MapPin, ShieldCheck, AlertCircle,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import Button from '../common/Button';
import FormField from '../forms/FormField';
import Dropdown, { PickerSheet } from '../forms/Dropdown';

const HEADER_BG = '#0B7BFF';
const GRADIENT = ['#1B3B6F', '#2878BE'];
const YES_NO = ['No', 'Yes'];

/**
 * options (from backend). Each list: ['A','B'] or [{ id, name, color? }]
 * { types, schedules, priorities, departments, users, complaints, assets, rooms }
 * On edit, `task` is the form-shaped object from taskToForm() (dropdown values are codes).
 */
const DEFAULT_OPTIONS = {
    types: [], schedules: [], priorities: [], departments: [],
    users: [], complaints: [], assets: [], rooms: [],
};

const pad = (n) => String(n).padStart(2, '0');
const formatNow = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const DATE_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const isYes = (v) => v === true || v === 'Yes' || v === 'yes' || v === 1 || v === '1';
const clean = (v) => (v && v !== 'None' ? String(v) : '');

const makeEmpty = (currentUserId) => ({
    taskNo: '',
    scheduledAt: formatNow(),
    createdBy: currentUserId ? String(currentUserId) : '',
    type: 'Regular',
    schedule: '',
    priority: '',
    department: '',
    status: '1. Open',
    estimatedMinutes: '',
    description: '',
    relatedComplaint: '',
    assignedTo: '',
    asset: '',
    room: '',
    locationId: '',
    approvalRequired: 'No',
    approvedBy: '',
    verificationRequired: 'No',
});

const fromTask = (task, currentUserId) => ({
    ...makeEmpty(currentUserId),
    taskNo: task.taskNo || task.task_no || '',
    scheduledAt: task.scheduledAt || formatNow(),
    createdBy: clean(task.createdBy) || (currentUserId ? String(currentUserId) : ''),
    type: task.type || 'Regular',
    schedule: clean(task.schedule),
    priority: clean(task.priority),
    department: clean(task.department),
    status: task.status || '1. Open',
    estimatedMinutes: task.estimatedMinutes != null ? String(task.estimatedMinutes) : '',
    description: task.description || '',
    relatedComplaint: clean(task.relatedComplaint),
    assignedTo: clean(task.assignedTo),
    asset: clean(task.asset),
    room: clean(task.room),
    locationId: task.locationId || '',
    approvalRequired: isYes(task.approvalRequired) ? 'Yes' : 'No',
    approvedBy: clean(task.approvedBy),
    verificationRequired: isYes(task.verificationRequired) ? 'Yes' : 'No',
});

/* ───────── small pieces ───────── */
function Section({ icon, title, children }) {
    return (
        <View style={styles.section}>
            <LinearGradient
                colors={GRADIENT}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.sectionHeader}
            >
                {icon}
                <Text style={styles.sectionTitle}>{title}</Text>
            </LinearGradient>
            <View style={styles.sectionBody}>{children}</View>
        </View>
    );
}

function ReadOnlyField({ label, value, multiline }) {
    return (
        <View style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <View style={[styles.readOnly, multiline && { paddingVertical: 12 }]}>
                <Text style={styles.readOnlyText} numberOfLines={multiline ? undefined : 1}>
                    {value || '—'}
                </Text>
            </View>
        </View>
    );
}

const labelOf = (list, v) => {
    if (v == null || v === '') return '';
    const hit = list.find((o) =>
        typeof o === 'object' ? String(o.id) === String(v) : String(o) === String(v));
    return hit ? (typeof hit === 'object' ? hit.name : hit) : String(v);
};

function TextField({ readOnly, ...props }) {
    return readOnly
        ? <ReadOnlyField label={props.label} value={props.value} multiline={props.multiline} />
        : <FormField {...props} />;
}

const Err = ({ text }) => (text ? <Text style={styles.inlineError}>{text}</Text> : null);

/* ───────── main ───────── */
export default function TaskFormModal({
    visible,
    onClose,
    task,
    onSave,
    options,
    currentUserId,
    loadingOptions = false,
    saving = false,
    readOnly = false,
    loadingDetail = false,
}) {
    const insets = useSafeAreaInsets();
    const isEdit = !!task;
    const opts = useMemo(() => ({ ...DEFAULT_OPTIONS, ...(options || {}) }), [options]);

    const [form, setForm] = useState(() => makeEmpty(currentUserId));
    const [errors, setErrors] = useState({});
    const [picker, setPicker] = useState(null);

    useEffect(() => {
        if (visible && !loadingDetail) {
            setForm(task ? fromTask(task, currentUserId) : makeEmpty(currentUserId));
            setErrors({});
            setPicker(null);
        }
    }, [visible, task, currentUserId, loadingDetail]);

    const set = useCallback((key, val) => {
        setForm((prev) => {
            const next = { ...prev, [key]: val };
            if (key === 'approvalRequired' && val !== 'Yes') next.approvedBy = '';
            return next;
        });
        setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
    }, []);

    // Close keyboard first so the layout is stable before the list opens
    const openPicker = (key, title, list, extra = {}) => {
        Keyboard.dismiss();
        setPicker({ key, title, options: list, ...extra });
    };

    const names = {
        createdBy: task?.createdByName,
        approvedBy: task?.approvedByName,
        assignedTo: task?.assignedToName,
    };

    const dd = (key, label, list, { required, optional, search, disabled, placeholder } = {}) => {
        if (readOnly) {
            return <ReadOnlyField label={label} value={names[key] || labelOf(list, form[key])} />;
        }
        return (
            <Dropdown
                label={label}
                required={required}
                value={form[key]}
                options={list}
                loading={loadingOptions}
                error={errors[key]}
                disabled={disabled}
                placeholder={placeholder || 'Select'}
                onPress={() =>
                    openPicker(key, label, list, { searchable: !!search, allowClear: !!optional })
                }
            />
        );
    };

    const validate = () => {
        const e = {};
        if (!form.type) e.type = 'Required';
        // older tasks have no schedule, so don't block editing them
        if (!form.priority) e.priority = 'Required';
        if (!form.department) e.department = 'Required';
        if (form.scheduledAt && !DATE_RE.test(form.scheduledAt.trim())) {
            e.scheduledAt = 'Use YYYY-MM-DD HH:mm';
        }
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleClose = () => {
        if (saving) return;
        Keyboard.dismiss();
        onClose?.();
    };

    const handleSave = async () => {
        if (readOnly || saving || !validate()) return;
        Keyboard.dismiss();
        const payload = {
            ...form,
            scheduledAt: form.scheduledAt.trim(),
            description: form.description.trim(),
            locationId: form.locationId.trim(),
            estimatedMinutes: form.estimatedMinutes ? Number(form.estimatedMinutes) : '',
        };
        try {
            await onSave?.(payload);
            onClose?.();
        } catch (e) {
            // onSave threw: keep the form open; the parent already showed the error
        }
    };

    const hasErrors = Object.values(errors).some(Boolean);
    const approvalOn = form.approvalRequired === 'Yes';

    return (
        <Modal
            visible={visible}
            animationType="slide"
            statusBarTranslucent
            onRequestClose={() => (picker ? setPicker(null) : handleClose())}
        >
            {/* Full-screen root: the picker overlay lives here, NOT inside KeyboardAvoidingView */}
            <View style={styles.root}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.flex}
                >
                    {/* Blue header */}
                    <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
                        <PlusCircle size={22} color="#fff" />
                        <Text style={styles.headerTitle} numberOfLines={1}>
                            {readOnly ? 'Task Details' : isEdit ? 'Edit Task' : 'Add New Task'}
                        </Text>
                        <Pressable
                            onPress={handleClose}
                            hitSlop={14}
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                        >
                            <X size={22} color="#fff" />
                        </Pressable>
                    </View>

                    <ScrollView
                        style={styles.scroll}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                        automaticallyAdjustKeyboardInsets
                    >
                        {loadingDetail ? (
                            <ActivityIndicator style={{ marginBottom: Spacing.md }} color={Colors.primary} />
                        ) : null}

                        {/* 1. Task Information */}
                        <Section icon={<ClipboardList size={16} color="#fff" />} title="Task Information">
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    <ReadOnlyField label="Task No." value={form.taskNo || 'Auto Generated'} />
                                </View>
                                <View style={styles.col}>
                                    <ReadOnlyField label="Status" value={form.status} />
                                </View>
                            </View>

                            <View style={styles.row}>
                                <View style={styles.col}>
                                    <TextField
                                        readOnly={readOnly}
                                        label="Scheduled At"
                                        value={form.scheduledAt}
                                        onChangeText={(v) => set('scheduledAt', v)}
                                        placeholder="YYYY-MM-DD HH:mm"
                                    />
                                    <Err text={errors.scheduledAt} />
                                </View>
                                <View style={styles.col}>
                                    {dd('createdBy', 'Created By', opts.users, { search: true })}
                                </View>
                            </View>

                            <View style={styles.row}>
                                <View style={styles.col}>
                                    {dd('type', 'Task Type', opts.types, { required: true })}
                                </View>
                                <View style={styles.col}>
                                    {dd('priority', 'Priority', opts.priorities, { required: true })}
                                </View>
                            </View>

                            <View style={styles.row}>
                                {/*     <View style={styles.col}>
                                    {dd('schedule', 'Schedule', opts.schedules, { required: true })}
                                </View>
                                 */}
                                <View style={styles.col}>
                                    {dd('department', 'Department', opts.departments, { required: true, search: true })}
                                </View>
                            </View>

                            <TextField
                                readOnly={readOnly}
                                label="Estimated Minutes Required"
                                value={form.estimatedMinutes}
                                onChangeText={(v) => set('estimatedMinutes', v.replace(/[^0-9]/g, ''))}
                                keyboardType="number-pad"
                                placeholder="e.g. 45"
                            />

                            <TextField
                                readOnly={readOnly}
                                label="Description"
                                value={form.description}
                                onChangeText={(v) => set('description', v)}
                                multiline
                                placeholder="Enter task description"
                            />
                        </Section>

                        {/* 2. Assignment & Related Records */}
                        <Section icon={<Users size={16} color="#fff" />} title="Assignment & Related Records">
                            {dd('relatedComplaint', 'Related Complaint', opts.complaints, {
                                optional: true,
                                search: true,
                            })}
                        </Section>

                        {/* 3. Asset & Location */}
                        <Section icon={<MapPin size={16} color="#fff" />} title="Asset & Location">
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    {dd('asset', 'Asset', opts.assets, { optional: true, search: true })}
                                </View>
                                <View style={styles.col}>
                                    {dd('room', 'Room', opts.rooms, { optional: true, search: true })}
                                </View>
                            </View>
                            <TextField
                                readOnly={readOnly}
                                label="Location Id"
                                value={form.locationId}
                                onChangeText={(v) => set('locationId', v)}
                                placeholder="e.g. Block A, Floor 2"
                            />
                        </Section>

                        {/* 4. Approval & Verification */}
                        <Section icon={<ShieldCheck size={16} color="#fff" />} title="Approval & Verification">
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    {dd('approvalRequired', 'Approval Required', YES_NO)}
                                </View>
                                <View style={styles.col}>
                                    {dd('verificationRequired', 'Verification Required', YES_NO)}
                                </View>
                            </View>
                            {dd('approvedBy', 'Approved By', opts.users, {
                                optional: true,
                                search: true,
                                disabled: !approvalOn,
                            })}
                        </Section>

                        {readOnly ? (
                            <Section icon={<ClipboardList size={16} color="#fff" />} title="Completion">
                                <TextField readOnly label="Completion Notes" value={task?.completionNotes} multiline />
                                <View style={styles.row}>
                                    <View style={styles.col}><ReadOnlyField label="Labour Cost" value={String(task?.labourCost ?? '')} /></View>
                                    <View style={styles.col}><ReadOnlyField label="Material Cost" value={String(task?.materialCost ?? '')} /></View>
                                </View>
                                <View style={styles.row}>
                                    <View style={styles.col}><ReadOnlyField label="Other Cost" value={String(task?.otherCost ?? '')} /></View>
                                    <View style={styles.col}><ReadOnlyField label="Total Cost" value={String(task?.totalCost ?? '')} /></View>
                                </View>
                                <View style={styles.row}>
                                    <View style={styles.col}><ReadOnlyField label="Verified At" value={task?.verifiedAt} /></View>
                                    <View style={styles.col}><ReadOnlyField label="Verified By" value={task?.verifiedByName} /></View>
                                </View>
                            </Section>
                        ) : null}
                    </ScrollView>

                    {/* Footer */}
                    <View style={[styles.footerWrap, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
                        {hasErrors ? (
                            <View style={styles.errorBanner}>
                                <AlertCircle size={14} color={Colors.danger} />
                                <Text style={styles.errorBannerText}>Please fill the required fields</Text>
                            </View>
                        ) : null}
                        <View style={styles.footer}>
                            {readOnly ? (
                                <Button title="Close" variant="secondary" onPress={handleClose} style={styles.footerBtn} />
                            ) : (
                                <>
                                    <Button
                                        title="Cancel"
                                        variant="secondary"
                                        onPress={handleClose}
                                        disabled={saving}
                                        style={styles.footerBtn}
                                    />
                                    <Button
                                        title={isEdit ? 'Update Task' : 'Add Task'}
                                        icon={<Save size={16} color="#fff" />}
                                        onPress={handleSave}
                                        loading={saving}
                                        style={styles.footerBtn}
                                    />
                                </>
                            )}
                        </View>
                    </View>
                </KeyboardAvoidingView>

                {/* Dropdown list: sibling of KeyboardAvoidingView, covers the whole screen */}
                <PickerSheet
                    visible={!!picker}
                    title={picker?.title}
                    options={picker?.options || []}
                    value={picker ? form[picker.key] : ''}
                    searchable={picker?.searchable}
                    allowClear={picker?.allowClear}
                    onClose={() => setPicker(null)}
                    onSelect={(v) => {
                        set(picker.key, v);
                        setPicker(null);
                    }}
                />
            </View>
        </Modal >
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background || '#F4F6FA' },
    flex: { flex: 1 },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: Spacing.lg,
        paddingBottom: 14,
        backgroundColor: HEADER_BG,
    },
    headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: '#fff' },

    scroll: { flex: 1 },
    scrollContent: { padding: Spacing.md, paddingBottom: Spacing.xl },

    section: { marginBottom: Spacing.lg },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 11,
        paddingHorizontal: 14,
        borderRadius: Radius.md,
        overflow: 'hidden',
    },
    sectionTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
    sectionBody: { paddingHorizontal: 4, paddingTop: Spacing.md },

    row: { flexDirection: 'row', gap: Spacing.md },
    col: { flex: 1 },

    field: { marginBottom: Spacing.md },
    label: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
    readOnly: {
        minHeight: 46,
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        backgroundColor: '#E9ECEF',
    },
    readOnlyText: { fontSize: 14, color: Colors.textSecondary },
    inlineError: { fontSize: 11, color: Colors.danger, marginTop: -6, marginBottom: Spacing.md },

    footerWrap: {
        backgroundColor: Colors.card,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        paddingTop: Spacing.md,
        paddingHorizontal: Spacing.lg,
    },
    errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.sm },
    errorBannerText: { fontSize: 12, color: Colors.danger, fontWeight: '600' },
    footer: { flexDirection: 'row', gap: Spacing.md },
    footerBtn: { flex: 1 },
});