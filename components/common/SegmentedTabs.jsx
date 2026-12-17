import { ScrollView, TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Shadow } from '../../constants/theme';

export default function SegmentedTabs({ options, value, onChange }) {
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {options.map((opt) => {
                const active = value === opt;
                return (
                    <TouchableOpacity
                        key={opt}
                        onPress={() => onChange(opt)}
                        style={[styles.tab, active && styles.tabActive]}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.text, active && styles.textActive]}>{opt}</Text>
                    </TouchableOpacity>
                );
            })}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    row: { gap: 8 },
    tab: {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
        borderRadius: Radius.md,
        backgroundColor: Colors.card,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    tabActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    text: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
    textActive: { color: '#fff' },
});