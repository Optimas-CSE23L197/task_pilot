import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Shadow, Spacing } from '../../constants/theme';

export default function QuickAction({ icon, label, color = Colors.primary, onPress }) {
    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [styles.tile, Shadow.sm, pressed && { opacity: 0.85 }]}
        >
            <View style={[styles.iconWrap, { backgroundColor: color + '20' }]}>{icon}</View>
            <Text style={styles.label} numberOfLines={2}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    tile: {
        flex: 1,
        backgroundColor: Colors.card,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: Colors.border,
        alignItems: 'center',
        paddingVertical: Spacing.md,
        paddingHorizontal: 6,
        gap: 6,
        minHeight: 92,
    },
    iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    label: { fontSize: 11, color: Colors.text, fontWeight: '600', textAlign: 'center' },
});