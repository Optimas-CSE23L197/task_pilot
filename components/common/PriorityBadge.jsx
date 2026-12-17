import { View, Text, StyleSheet } from 'react-native';
import { Flag } from 'lucide-react-native';
import { PRIORITY_COLORS, Radius } from '../../constants/theme';

export default function PriorityBadge({ priority, showIcon = true, style }) {
    const s = PRIORITY_COLORS[priority] || PRIORITY_COLORS.Low;
    return (
        <View style={[styles.badge, { backgroundColor: s.bg }, style]}>
            {showIcon && <Flag size={11} color={s.fg} style={{ marginRight: 4 }} />}
            <Text style={[styles.text, { color: s.fg }]}>{priority}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: Radius.sm,
        alignSelf: 'flex-start',
    },
    text: { fontSize: 11, fontWeight: '600' },
});