import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/theme';

export default function ActivityTimeline({ items = [] }) {
    return (
        <View>
            {items.map((item, idx) => {
                const isLast = idx === items.length - 1;
                return (
                    <View key={item.id} style={styles.row}>
                        <View style={styles.rail}>
                            <View style={[styles.dot, isLast && styles.dotLast]} />
                            {!isLast && <View style={styles.line} />}
                        </View>
                        <View style={{ flex: 1, paddingBottom: isLast ? 0 : Spacing.lg }}>
                            <Text style={styles.action}>{item.action}</Text>
                            <Text style={styles.meta}>
                                {item.actorName || item.actor} · {new Date(item.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </Text>
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: Spacing.md },
    rail: { alignItems: 'center', width: 16 },
    dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.primary, marginTop: 3 },
    dotLast: { backgroundColor: Colors.success },
    line: { flex: 1, width: 2, backgroundColor: Colors.border, marginTop: 4 },
    action: { fontSize: 13, fontWeight: '600', color: Colors.text },
    meta: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
});