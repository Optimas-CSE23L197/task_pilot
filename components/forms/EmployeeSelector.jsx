import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Pressable, ScrollView } from 'react-native';
import { UserPlus, X, Check } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Shadow, Typography } from '../../constants/theme';
import Avatar from '../common/Avatar';
import { mockEmployees } from '../../data/mockEmployees';

export default function EmployeeSelector({ label = 'Assign to', value, onChange, employees = mockEmployees }) {
    const [open, setOpen] = useState(false);
    const selected = employees.find((e) => e.id === value);

    return (
        <View>
            <Text style={Typography.label}>{label}</Text>
            <TouchableOpacity style={styles.trigger} onPress={() => setOpen(true)} activeOpacity={0.7}>
                {selected ? (
                    <View style={styles.selected}>
                        <Avatar name={selected.name} size={28} />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.selectedName}>{selected.name}</Text>
                            <Text style={styles.selectedSub}>{selected.designation}</Text>
                        </View>
                    </View>
                ) : (
                    <View style={styles.placeholder}>
                        <UserPlus size={16} color={Colors.textSecondary} />
                        <Text style={styles.placeholderText}>Select employee</Text>
                    </View>
                )}
            </TouchableOpacity>

            <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
                <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
                    <Pressable style={[styles.sheet, Shadow.lg]}>
                        <View style={styles.header}>
                            <Text style={styles.title}>Select Employee</Text>
                            <TouchableOpacity onPress={() => setOpen(false)} hitSlop={12}>
                                <X size={20} color={Colors.text} />
                            </TouchableOpacity>
                        </View>
                        <ScrollView style={{ maxHeight: 400 }}>
                            {employees.map((e) => {
                                const active = e.id === value;
                                return (
                                    <TouchableOpacity
                                        key={e.id}
                                        style={[styles.row, active && styles.rowActive]}
                                        onPress={() => { onChange?.(e.id); setOpen(false); }}
                                        activeOpacity={0.7}
                                    >
                                        <Avatar name={e.name} size={36} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.name}>{e.name}</Text>
                                            <Text style={styles.sub}>{e.designation} · {e.department}</Text>
                                        </View>
                                        {active && <Check size={18} color={Colors.primary} />}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    trigger: {
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        padding: Spacing.sm + 2,
        marginTop: 6,
        backgroundColor: Colors.card,
    },
    selected: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    selectedName: { fontSize: 14, fontWeight: '600', color: Colors.text },
    selectedSub: { fontSize: 11, color: Colors.textSecondary },
    placeholder: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
    placeholderText: { fontSize: 14, color: Colors.textSecondary },
    overlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
    sheet: {
        backgroundColor: Colors.card,
        borderTopLeftRadius: Radius.xl,
        borderTopRightRadius: Radius.xl,
        padding: Spacing.xl,
        paddingBottom: 32,
    },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
    title: { fontSize: 18, fontWeight: '700', color: Colors.text },
    row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.sm, borderRadius: Radius.md },
    rowActive: { backgroundColor: Colors.primarySoft },
    name: { fontSize: 14, fontWeight: '600', color: Colors.text },
    sub: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
});