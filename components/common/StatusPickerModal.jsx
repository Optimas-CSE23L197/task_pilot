import { Modal, View, Text, StyleSheet, Pressable, TouchableOpacity, ScrollView } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Shadow, STATUS_COLORS } from '../../constants/theme';

export default function StatusPickerModal({ visible, onClose, options, value, onSelect }) {
    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <Pressable style={styles.overlay} onPress={onClose}>
                <Pressable style={[styles.sheet, Shadow.lg]}>
                    <View style={styles.header}>
                        <Text style={styles.title}>Update Status</Text>
                        <TouchableOpacity onPress={onClose} hitSlop={12}>
                            <X size={20} color={Colors.text} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView style={{ maxHeight: 400 }}>
                        {options.map((opt) => {
                            const active = value === opt;
                            const c = STATUS_COLORS[opt] || STATUS_COLORS.Open;
                            return (
                                <TouchableOpacity
                                    key={opt}
                                    onPress={() => { onSelect(opt); onClose(); }}
                                    style={[styles.row, active && styles.rowActive]}
                                    activeOpacity={0.7}
                                >
                                    <View style={[styles.dot, { backgroundColor: c.fg }]} />
                                    <Text style={[styles.rowText, active && { color: Colors.primary, fontWeight: '600' }]}>{opt}</Text>
                                    {active && <Check size={18} color={Colors.primary} />}
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </Pressable>
            </Pressable>
        </Modal>
    );
}

const styles = StyleSheet.create({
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
    row: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingVertical: Spacing.md, paddingHorizontal: Spacing.sm,
        borderRadius: Radius.md,
    },
    rowActive: { backgroundColor: Colors.primarySoft },
    rowText: { flex: 1, fontSize: 15, color: Colors.text },
    dot: { width: 10, height: 10, borderRadius: 5 },
});