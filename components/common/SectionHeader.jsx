import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/theme';

export default function SectionHeader({ title, action, onAction }) {
    return (
        <View style={styles.row}>
            <Text style={styles.title}>{title}</Text>
            {action && (
                <TouchableOpacity onPress={onAction} style={styles.action} activeOpacity={0.6}>
                    <Text style={styles.actionText}>{action}</Text>
                    <ChevronRight size={14} color={Colors.primary} />
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
    title: { fontSize: 16, fontWeight: '700', color: Colors.text },
    action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    actionText: { fontSize: 12, color: Colors.primary, fontWeight: '600' },
});