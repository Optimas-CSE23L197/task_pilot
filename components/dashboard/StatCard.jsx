import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Shadow, Spacing } from '../../constants/theme';

export default function StatCard({ label, value, color = Colors.primary, icon, onPress, style }) {
    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [
                styles.card,
                Shadow.sm,
                { width: '48%' },
                pressed && { opacity: 0.85 },
                style,
            ]}
        >
            <View style={styles.topRow}>
                {icon && (
                    <View style={[styles.iconWrap, { backgroundColor: color + '20' }]}>
                        {icon}
                    </View>
                )}
                <Text style={[styles.value, { color }]}>{value}</Text>
            </View>
            <Text style={styles.label}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: Colors.card,
        borderRadius: Radius.md,
        padding: Spacing.md,
        borderWidth: 1,
        borderColor: Colors.border,
        minHeight: 82,
        justifyContent: 'space-between',
    },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    iconWrap: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    value: { fontSize: 22, fontWeight: '700' },
    label: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
});