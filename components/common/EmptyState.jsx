import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Inbox } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';

export default function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', subtitle, actionLabel, onAction }) {
    return (
        <View style={styles.wrap}>
            <View style={styles.iconWrap}>
                <Icon size={32} color={Colors.textSecondary} />
            </View>
            <Text style={styles.title}>{title}</Text>
            {subtitle && <Text style={styles.sub}>{subtitle}</Text>}
            {actionLabel && onAction && (
                <TouchableOpacity style={styles.action} onPress={onAction} activeOpacity={0.8}>
                    <Text style={styles.actionText}>{actionLabel}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { alignItems: 'center', padding: 40, gap: 6 },
    iconWrap: {
        width: 64, height: 64, borderRadius: 32,
        backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center',
        marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border,
    },
    title: { fontSize: 15, fontWeight: '600', color: Colors.text },
    sub: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', maxWidth: 260 },
    action: { marginTop: Spacing.md, backgroundColor: Colors.primary, paddingHorizontal: Spacing.lg, paddingVertical: 10, borderRadius: Radius.md },
    actionText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});