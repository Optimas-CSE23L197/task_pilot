import { useState, useEffect, useMemo } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { X, UserCheck, Save } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import Button from '../common/Button';
import Dropdown, { PickerSheet } from '../forms/Dropdown';
import { mockEmployees } from '../../data/mockEmployees';

const HEADER_BG = '#0B7BFF';

const DEFAULT_ROLES = ['Assignee', 'Reviewer', 'Approver', 'Observer'];

export default function AssignTaskModal({
    visible,
    onClose,
    task,
    onSave,
    employees,
    roles = DEFAULT_ROLES,
    loadingOptions = false,
    saving = false,
}) {
    const [assignee, setAssignee] = useState('');
    const [role, setRole] = useState('');
    const [errors, setErrors] = useState({});
    const [picker, setPicker] = useState(null); // 'assignee' | 'role' | null

    const employeeList = useMemo(
        () => (employees && employees.length ? employees : mockEmployees || []),
        [employees]
    );
    const employeeOptions = useMemo(
        () => employeeList.map((e) => ({ id: String(e.id), name: e.name })),
        [employeeList]
    );

    useEffect(() => {
        if (visible) {
            setAssignee(task?.assignedTo ? String(task.assignedTo) : '');
            setRole('');
            setErrors({});
            setPicker(null);
        }
    }, [visible, task]);

    const handleClose = () => {
        if (saving) return;
        onClose?.();
    };

    const handleSave = async () => {
        if (saving) return;
        const e = {};
        if (!assignee) e.assignee = 'Required';
        if (!role) e.role = 'Required';
        setErrors(e);
        if (Object.keys(e).length) return;

        // Send back the original id type (number or string)
        const emp = employeeList.find((x) => String(x.id) === assignee);
        try {
            await onSave?.({ assignedTo: emp ? emp.id : assignee, role });
            onClose?.();
        } catch (err) {
            // keep open; parent shows its own error
        }
    };

    const pickerConfig =
        picker === 'assignee'
            ? { title: 'Assigned To', options: employeeOptions, value: assignee, search: true }
            : picker === 'role'
                ? { title: 'Role', options: roles, value: role, search: false }
                : null;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => (picker ? setPicker(null) : handleClose())}
        >
            {/* Full-screen root: picker overlay is a sibling of the card */}
            <View style={styles.root}>
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={handleClose}
                    accessibilityLabel="Close dialog"
                />

                <View style={styles.card}>
                    {/* Blue header */}
                    <View style={styles.header}>
                        <UserCheck size={22} color="#fff" />
                        <Text style={styles.headerTitle} numberOfLines={1}>Assign Task</Text>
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
                        {/* Task No (read-only) */}
                        <View style={styles.field}>
                            <Text style={styles.label}>
                                Task No.<Text style={styles.required}> *</Text>
                            </Text>
                            <View style={styles.readOnly}>
                                <Text style={styles.readOnlyText} numberOfLines={1}>
                                    {task?.taskNo || task?.id || 'Auto-generated'}
                                </Text>
                            </View>
                        </View>

                        <Dropdown
                            label="Assigned To"
                            required
                            value={assignee}
                            options={employeeOptions}
                            loading={loadingOptions}
                            error={errors.assignee}
                            placeholder="Select employee"
                            onPress={() => setPicker('assignee')}
                        />

                        <Dropdown
                            label="Role"
                            required
                            value={role}
                            options={roles}
                            error={errors.role}
                            placeholder="Select"
                            onPress={() => setPicker('role')}
                        />
                    </ScrollView>

                    {/* Footer */}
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
                    visible={!!picker}
                    title={pickerConfig?.title}
                    options={pickerConfig?.options || []}
                    value={pickerConfig?.value || ''}
                    searchable={pickerConfig?.search}
                    onClose={() => setPicker(null)}
                    onSelect={(v) => {
                        if (picker === 'assignee') {
                            setAssignee(v);
                            setErrors((p) => ({ ...p, assignee: undefined }));
                        } else {
                            setRole(v);
                            setErrors((p) => ({ ...p, role: undefined }));
                        }
                        setPicker(null);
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
    required: { color: Colors.danger },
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