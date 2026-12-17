import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import Avatar from '../common/Avatar';
import StatusBadge from '../common/StatusBadge';

export default function ActivityItem({ actorName, action, target, status, createdAt, type = 'task' }) {
    return (
        <View style={styles.row}>
            <Avatar name={actorName} size={36} />
            <View style={{ flex: 1 }}>
                <Text style={styles.text} numberOfLines={2}>
                    <Text style={styles.name}>{actorName}</Text> {action}{' '}
                    <Text style={styles.target}>{target}</Text>
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    {status && <StatusBadge status={status} />}
                    <Text style={styles.time}>{new Date(createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</Text>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        gap: Spacing.md,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    text: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
    name: { color: Colors.text, fontWeight: '600' },
    target: { color: Colors.primary, fontWeight: '600' },
    time: { fontSize: 11, color: Colors.textSecondary },
});