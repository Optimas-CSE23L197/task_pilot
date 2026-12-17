import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Modal, View, Text, StyleSheet, Pressable, ScrollView,
    KeyboardAvoidingView, Platform, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    X, PlusCircle, Pencil, Save, Info, User, MapPin, Timer, AlertCircle,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import Button from '../common/Button';
import FormField from '../forms/FormField';
import Dropdown, { PickerSheet } from '../forms/Dropdown';

const HEADER_BG = '#0B7BFF';
const GRADIENT = ['#1B3B6F', '#2878BE'];

const DEFAULT_OPTIONS = {
    channels: [], priorities: [], categories: [], requesters: [],
    sites: [], buildings: [], floors: [], zones: [], rooms: [],
    assets: [], slaPolicies: [],
};

const pad = (n) => String(n).padStart(2, '0');
const toInput = (v) => {
    const d = v ? new Date(v) : new Date();
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const DATE_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const isValidDateTime = (value) => {
    const text = value.trim();
    if (!DATE_RE.test(text)) return false;
    const [year, month, day, hour, minute] = text.split(/[- :]/).map(Number);
    const date = new Date(year, month - 1, day, hour, minute);
    return date.getFullYear() === year && date.getMonth() === month - 1 &&
        date.getDate() === day && date.getHours() === hour && date.getMinutes() === minute;
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const keepInput = (v) => {
    if (!v) return '';
    const text = String(v).trim();
    if (DATE_RE.test(text)) return text;
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)) return text.slice(0, 16);
    return toInput(v);
};
const toApiDateTime = (v) => v?.trim() ? `${v.trim()}:00` : undefined;

/* ── Empty form — keys match API field names ── */
const makeEmpty = () => ({
    complaintNo: '',
    scheduledAt: toInput(),
    channel: '',
    status: '1. Open',

    prioritycd: '',
    categorycd: '',
    slaPolicycd: '',
    assetcd: '',
    sitecd: '',
    buildingcd: '',
    floorcd: '',
    zonecd: '',
    roomcd: '',
    requesterCd: '',

    title: '',
    description: '',
    requesterName: '',
    requesterPhone: '',
    requesterEmail: '',
    locationId: '',
    responseDueAt: toInput(),
});

/* ── Prefill from the mapped detail object ── */
const fromComplaint = (c) => ({
    ...makeEmpty(),
    complaintNo: c.complaintNo || c.id || '',
    scheduledAt: keepInput(c.scheduledAtRaw || c.scheduledAt) || toInput(),
    channel: c.channel || '',
    status: c.status || '1. Open',

    prioritycd: c.prioritycd ?? '',
    categorycd: c.categorycd ?? '',
    slaPolicycd: c.slaPolicycd ?? '',
    assetcd: c.assetcd ?? '',
    sitecd: c.sitecd ?? '',
    buildingcd: c.buildingcd ?? '',
    floorcd: c.floorcd ?? '',
    zonecd: c.zonecd ?? '',
    roomcd: c.roomcd ?? '',
    requesterCd: c.requesterUserCd ?? '',

    title: c.title || '',
    description: c.description || '',
    requesterName: c.requesterName || c.requesterUserName || '',
    requesterPhone: c.requesterPhone || '',
    requesterEmail: c.requesterEmail || '',
    locationId: c.locationId || '',
    responseDueAt: keepInput(c.responseDueAtRaw || c.responseDueAt) || '',
});

/* ── Small pieces ── */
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

function ReadOnlyField({ label, value }) {
    return (
        <View style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.readOnly}>
                <Text style={styles.readOnlyText} numberOfLines={1}>{value || '-'}</Text>
            </View>
        </View>
    );
}

const Err = ({ text }) => (text ? <Text style={styles.inlineError}>{text}</Text> : null);

/* ── Main ── */
export default function ComplaintFormModal({
    visible,
    onClose,
    complaint,
    onSave,
    options,
    loadingOptions = false,
    saving = false,
}) {
    const insets = useSafeAreaInsets();
    const isEdit = !!complaint;
    const opts = useMemo(() => ({ ...DEFAULT_OPTIONS, ...(options || {}) }), [options]);

    const [form, setForm] = useState(makeEmpty);
    const [errors, setErrors] = useState({});
    const [picker, setPicker] = useState(null);

    useEffect(() => {
        if (visible) {
            setForm(complaint ? fromComplaint(complaint) : makeEmpty());
            setErrors({});
            setPicker(null);
        }
    }, [visible, complaint]);

    const set = useCallback((key, val) => {
        setForm((prev) => ({ ...prev, [key]: val }));
        setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
    }, []);

    const onPick = useCallback((key, val) => {
        set(key, val);

        // Requester auto-fill
        if (key === 'requesterCd') {
            const raw = (opts.requesters || []).find(
                (r) => typeof r === 'object' && String(r.id ?? r.value) === String(val)
            );
            if (raw) {
                setForm((prev) => ({
                    ...prev,
                    requesterName: raw.name || raw.label || prev.requesterName,
                    requesterPhone: String(raw.phone ?? ''),
                    requesterEmail: String(raw.email ?? ''),
                }));
            }
        }

        // Cascade reset on parent change
        if (key === 'sitecd') {
            setForm((prev) => ({ ...prev, buildingcd: '', floorcd: '', zonecd: '', roomcd: '' }));
        }
        if (key === 'buildingcd') {
            setForm((prev) => ({ ...prev, floorcd: '', zonecd: '', roomcd: '' }));
        }
        if (key === 'floorcd') {
            setForm((prev) => ({ ...prev, zonecd: '', roomcd: '' }));
        }
    }, [opts.requesters, set]);

    const openPicker = (key, title, list, extra = {}) => {
        Keyboard.dismiss();
        setPicker({ key, title, options: list, ...extra });
    };

    // ── Cascaded lists (parent codes preserved by masterService) ──
    const filteredBuildings = form.sitecd
        ? opts.buildings.filter((b) => String(b.sitecd) === String(form.sitecd))
        : [];

    const filteredFloors = form.buildingcd
        ? opts.floors.filter((f) => String(f.buildingcd) === String(form.buildingcd))
        : [];

    const filteredZones = form.floorcd
        ? opts.zones.filter((z) => String(z.floorcd) === String(form.floorcd))
        : [];

    const filteredRooms = form.floorcd
        ? opts.rooms.filter((r) => String(r.floorcd) === String(form.floorcd))
        : [];

    const dd = (key, label, list, { required, search = true } = {}) => (
        <Dropdown
            label={label}
            required={required}
            value={form[key]}
            options={list}
            loading={loadingOptions}
            error={errors[key]}
            placeholder="Select"
            onPress={() =>
                openPicker(key, label, list, { searchable: search, allowClear: !required })
            }
        />
    );

    const validate = () => {
        const e = {};
        if (!form.title.trim()) e.title = 'Title is required';
        if (form.scheduledAt && !isValidDateTime(form.scheduledAt)) {
            e.scheduledAt = 'Use YYYY-MM-DD HH:mm';
        }
        if (form.responseDueAt && !isValidDateTime(form.responseDueAt)) {
            e.responseDueAt = 'Use YYYY-MM-DD HH:mm';
        }
        if (form.requesterEmail && !EMAIL_RE.test(form.requesterEmail.trim())) {
            e.requesterEmail = 'Enter a valid email';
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
        if (saving || !validate()) return;
        Keyboard.dismiss();

        const payload = {
            channel: form.channel || undefined,
            prioritycd: form.prioritycd || undefined,
            categorycd: form.categorycd || undefined,
            title: form.title.trim(),
            description: form.description.trim(),
            requesterUserCd: form.requesterCd || undefined,
            requesterName: form.requesterName.trim(),
            requesterPhone: form.requesterPhone.trim(),
            requesterEmail: form.requesterEmail.trim(),
            sitecd: form.sitecd || undefined,
            buildingcd: form.buildingcd || undefined,
            floorcd: form.floorcd || undefined,
            zonecd: form.zonecd || undefined,
            roomcd: form.roomcd || undefined,
            locationId: form.locationId.trim(),
            assetcd: form.assetcd || undefined,
            slaPolicycd: form.slaPolicycd || undefined,
            scheduledAt: toApiDateTime(form.scheduledAt),
            responseDueAt: toApiDateTime(form.responseDueAt),
        };

        try {
            await onSave?.(payload);
        } catch {
            // keep the form open; parent shows its own error
        }
    };

    const hasErrors = Object.values(errors).some(Boolean);

    return (
        <Modal
            visible={visible}
            animationType="slide"
            statusBarTranslucent
            onRequestClose={() => (picker ? setPicker(null) : handleClose())}
        >
            <View style={styles.root}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.flex}
                >
                    <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
                        {isEdit ? <Pencil size={20} color="#fff" /> : <PlusCircle size={22} color="#fff" />}
                        <Text style={styles.headerTitle} numberOfLines={1}>
                            {isEdit ? 'Edit Complaint' : 'Add Complaint'}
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
                        {/* 1. Complaint Information */}
                        <Section icon={<Info size={16} color="#fff" />} title="Complaint Information">
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    <ReadOnlyField label="Complaint No." value={form.complaintNo || 'Auto generated'} />
                                </View>
                                <View style={styles.col}>
                                    <ReadOnlyField label="Complaint Status" value={form.status} />
                                </View>
                            </View>

                            <View style={styles.row}>
                                <View style={styles.col}>
                                    {dd('channel', 'Channel', opts.channels, { search: false })}
                                </View>
                                <View style={styles.col}>
                                    {dd('prioritycd', 'Priority', opts.priorities, { search: false })}
                                </View>
                            </View>

                            {dd('categorycd', 'Complaint Category', opts.categories)}

                            <FormField
                                label="Title"
                                value={form.title}
                                onChangeText={(v) => set('title', v)}
                                placeholder="Short summary of the complaint"
                                error={errors.title}
                            />
                            <Err text={errors.title} />

                            <FormField
                                label="Description"
                                value={form.description}
                                onChangeText={(v) => set('description', v)}
                                multiline
                                placeholder="Enter complaint description"
                            />
                        </Section>

                        {/* 2. Requester Details */}
                        <Section icon={<User size={16} color="#fff" />} title="Requester Details">
                            {dd('requesterCd', 'Requester', opts.requesters)}

                            <FormField
                                label="Requester Name"
                                value={form.requesterName}
                                onChangeText={(v) => set('requesterName', v)}
                                placeholder="Full name"
                                autoCapitalize="words"
                            />
                            <FormField
                                label="Requester Phone No."
                                value={form.requesterPhone}
                                onChangeText={(v) => set('requesterPhone', v.replace(/[^0-9+\-\s]/g, ''))}
                                keyboardType="phone-pad"
                                placeholder="e.g. +91 98765 43210"
                            />
                            <FormField
                                label="Requester Email"
                                value={form.requesterEmail}
                                onChangeText={(v) => set('requesterEmail', v)}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="name@example.com"
                                error={errors.requesterEmail}
                            />
                            <Err text={errors.requesterEmail} />
                        </Section>

                        {/* 3. Asset & Location (cascading) */}
                        <Section icon={<MapPin size={16} color="#fff" />} title="Asset & Location">
                            <View style={styles.row}>
                                <View style={styles.col}>{dd('sitecd', 'Site', opts.sites)}</View>
                                <View style={styles.col}>{dd('buildingcd', 'Building', filteredBuildings)}</View>
                            </View>
                            <View style={styles.row}>
                                <View style={styles.col}>{dd('floorcd', 'Floor', filteredFloors)}</View>
                                <View style={styles.col}>{dd('zonecd', 'Zone', filteredZones)}</View>
                            </View>
                            <View style={styles.row}>
                                <View style={styles.col}>{dd('roomcd', 'Room', filteredRooms)}</View>
                                <View style={styles.col}>
                                    <FormField
                                        label="Location ID"
                                        value={form.locationId}
                                        onChangeText={(v) => set('locationId', v)}
                                        placeholder="e.g. A-2"
                                    />
                                </View>
                            </View>
                            {dd('assetcd', 'Asset', opts.assets)}
                        </Section>

                        {/* 4. SLA & Timings */}
                        <Section icon={<Timer size={16} color="#fff" />} title="SLA & Timings">
                            {dd('slaPolicycd', 'SLA Policy', opts.slaPolicies, { search: false })}

                            <FormField
                                label="Response Due At"
                                value={form.responseDueAt}
                                onChangeText={(v) => set('responseDueAt', v)}
                                placeholder="YYYY-MM-DD HH:mm"
                                error={errors.responseDueAt}
                            />
                            <Err text={errors.responseDueAt} />
                        </Section>
                    </ScrollView>

                    <View style={[styles.footerWrap, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
                        {hasErrors ? (
                            <View style={styles.errorBanner}>
                                <AlertCircle size={14} color={Colors.danger} />
                                <Text style={styles.errorBannerText}>Please fix the highlighted fields</Text>
                            </View>
                        ) : null}
                        <View style={styles.footer}>
                            <Button
                                title="Cancel"
                                variant="secondary"
                                onPress={handleClose}
                                disabled={saving}
                                style={styles.footerBtn}
                            />
                            <Button
                                title={isEdit ? 'Update Complaint' : 'Save Complaint'}
                                icon={<Save size={16} color="#fff" />}
                                onPress={handleSave}
                                loading={saving}
                                style={styles.footerBtn}
                            />
                        </View>
                    </View>
                </KeyboardAvoidingView>

                <PickerSheet
                    visible={!!picker}
                    title={picker?.title}
                    options={picker?.options || []}
                    value={picker ? form[picker.key] : ''}
                    searchable={picker?.searchable}
                    allowClear={picker?.allowClear}
                    onClose={() => setPicker(null)}
                    onSelect={(v) => {
                        onPick(picker.key, v);
                        setPicker(null);
                    }}
                />
            </View>
        </Modal>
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
    footerBtn: { flex: 1 }
});