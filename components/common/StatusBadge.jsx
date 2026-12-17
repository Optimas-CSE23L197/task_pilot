import { View, Text, StyleSheet } from 'react-native';
import { Radius, STATUS_COLORS } from '../../constants/theme';

export default function StatusBadge({ status, style }) {
    const s = STATUS_COLORS[status] || STATUS_COLORS.Open;
    return (
        <View style={[styles.badge, { backgroundColor: s.bg }, style]}>
            <View style={[styles.dot, { backgroundColor: s.fg }]} />
            <Text style={[styles.text, { color: s.fg }]} numberOfLines={1}>
                {status}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: Radius.pill,
        alignSelf: 'flex-start',
    },
    dot: { width: 5, height: 5, borderRadius: 3, marginRight: 5 },
    text: { fontSize: 11, fontWeight: '600' },
});