import { useState, useEffect, useMemo } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { X, UserCheck, Save } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import Button from '../common/Button';
import Dropdown, { PickerSheet } from '../forms/Dropdown';
import { useMasterStore } from '../../store/masterStore';

const HEADER_BG = '#0B7BFF';

export default function AssignTechnicianModal({
    visible,
    onClose,
    complaint,
    onSave,
    technicians,
    loadingOptions = false,
    saving = false,
}) {
    const [tech, setTech] = useState('');
    const [error, setError] = useState('');
    const [pickerOpen, setPickerOpen] = useState(false);
    const users = useMasterStore((s) => s.users);

    const list = useMemo(() => {
        const base = technicians && technicians.length ? technicians : users || [];
        return base.filter(
            (e) => String(e.name).toLowerCase() !== 'superadmin' && e.activeyn !== 'N'
        );
    }, [technicians, users]);

    const options = useMemo(
        () => list.map((e) => ({ id: String(e.id), name: e.name })),
        [list]
    );

    useEffect(() => {
        if (visible) {
            setTech(complaint?.assignedTo ? String(complaint.assignedTo) : '');
            setError('');
            setPickerOpen(false);
        }
    }, [visible, complaint]);

    const handleClose = () => {
        if (saving) return;
        onClose?.();
    };

    const handleSave = async () => {
        if (saving) return;
        if (!tech) {
            setError('Required');
            return;
        }
        // send back the original id type (number or string)
        const emp = list.find((x) => String(x.id) === tech);
        try {
            await onSave?.({ assignedTo: emp ? emp.id : tech });
            onClose?.();
        } catch (e) {
            // keep open; parent shows its own error
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => (pickerOpen ? setPickerOpen(false) : handleClose())}
        >
            <View style={styles.root}>
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={handleClose}
                    accessibilityLabel="Close dialog"
                />

                <View style={styles.card}>
                    <View style={styles.header}>
                        <UserCheck size={22} color="#fff" />
                        <Text style={styles.headerTitle} numberOfLines={1}>Assign Technician</Text>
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
                        style={styles.body}
                        contentContainerStyle={styles.bodyContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.field}>
                            <Text style={styles.label}>Complaint</Text>
                            <View style={styles.readOnly}>
                                <Text style={styles.readOnlyText} numberOfLines={1}>
                                    {complaint?.complaintNo || complaint?.id || ''}
                                </Text>
                            </View>
                        </View>

                        <Dropdown
                            label="Technician"
                            required
                            value={tech}
                            options={options}
                            loading={loadingOptions}
                            error={error}
                            placeholder="Select"
                            onPress={() => setPickerOpen(true)}
                        />
                    </ScrollView>

                    <View style={styles.footer}>
                        <Button
                            title="Cancel"
                            variant="secondary"
                            onPress={handleClose}
                            disabled={saving}
                            style={styles.footerBtn}
                        />
                        <Button
                            title="Save Assignment"
                            icon={<Save size={16} color="#fff" />}
                            onPress={handleSave}
                            loading={saving}
                            style={styles.footerBtn}
                        />
                    </View>
                </View>

                <PickerSheet
                    visible={pickerOpen}
                    title="Technician"
                    options={options}
                    value={tech}
                    searchable
                    onClose={() => setPickerOpen(false)}
                    onSelect={(v) => {
                        setTech(v);
                        setError('');
                        setPickerOpen(false);
                    }}
                />
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.lg,
    },
    card: {
        width: '100%',
        maxWidth: 480,
        maxHeight: '90%',
        backgroundColor: Colors.card,
        borderRadius: Radius.lg,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: Spacing.lg,
        paddingVertical: 14,
        backgroundColor: HEADER_BG,
    },
    headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: '#fff' },

    body: { flexGrow: 0 },
    bodyContent: { padding: Spacing.lg, paddingBottom: Spacing.sm },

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

    footer: {
        flexDirection: 'row',
        gap: Spacing.md,
        padding: Spacing.lg,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
    },
    footerBtn: { flex: 1 },
});