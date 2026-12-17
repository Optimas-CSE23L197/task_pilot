import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, CheckCheck, CheckSquare, AlertCircle } from 'lucide-react-native';
import { Colors } from '../constants/colors';
import { Radius, Spacing } from '../constants/theme';
import { useNotificationStore } from '../store/notificationStore';
import { useAuthStore } from '../store/authStore';
import { getEmployeeName } from '../store/mockData';
import EmptyState from '../components/common/EmptyState';
import IconButton from '../components/common/IconButton';

const timeAgo = (date) => {
    const diff = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

export default function NotificationsScreen() {
    const router = useRouter();
    const user = useAuthStore((s) => s.user);

    const items = useNotificationStore((s) => s.items);
    const markAllRead = useNotificationStore((s) => s.markAllRead);
    const markRead = useNotificationStore((s) => s.markRead);

    const myNotifications = items.filter((n) => n.to === user?.id);
    const unreadCount = myNotifications.filter((n) => !n.read).length;

    const handlePress = (notification) => {
        markRead(notification.id);

        if (notification.entityType === 'task') {
            router.push(`/tasks/${notification.entityId}`);
        } else if (notification.entityType === 'complaint') {
            router.push(`/complaints/${notification.entityId}`);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['top']}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <IconButton
                        icon={<ArrowLeft size={20} color={Colors.text} />}
                        onPress={() => router.back()}
                    />
                    <Text style={styles.headerTitle}>Notifications</Text>
                    {unreadCount > 0 && (
                        <View style={styles.countBadge}>
                            <Text style={styles.countText}>{unreadCount}</Text>
                        </View>
                    )}
                </View>

                {unreadCount > 0 && (
                    <TouchableOpacity
                        style={styles.markAllBtn}
                        onPress={() => markAllRead(user.id)}
                        activeOpacity={0.7}
                    >
                        <CheckCheck size={16} color={Colors.primary} />
                        <Text style={styles.markAllText}>Mark all read</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* List */}
            <FlatList
                data={myNotifications}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <EmptyState
                        icon={Bell}
                        title="You're all caught up!"
                        subtitle="No new notifications at the moment."
                    />
                }
                renderItem={({ item }) => {
                    const isTask = item.entityType === 'task';
                    const accent = isTask ? Colors.primary : Colors.danger;
                    const accentSoft = isTask ? Colors.primarySoft : Colors.dangerSoft;

                    return (
                        <TouchableOpacity
                            style={[styles.card, !item.read && styles.cardUnread]}
                            onPress={() => handlePress(item)}
                            activeOpacity={0.75}
                        >
                            {/* Unread accent bar */}
                            {!item.read && <View style={[styles.accentBar, { backgroundColor: accent }]} />}

                            {/* Icon */}
                            <View style={[styles.iconWrap, { backgroundColor: accentSoft }]}>
                                {isTask ? (
                                    <CheckSquare size={20} color={accent} />
                                ) : (
                                    <AlertCircle size={20} color={accent} />
                                )}
                            </View>

                            {/* Content */}
                            <View style={styles.contentWrap}>
                                <View style={styles.titleRow}>
                                    <Text
                                        style={[styles.title, !item.read && styles.titleUnread]}
                                        numberOfLines={1}
                                    >
                                        {item.title}
                                    </Text>
                                    <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
                                </View>

                                <Text style={[styles.body, item.read && styles.bodyRead]} numberOfLines={2}>
                                    {item.body}
                                </Text>

                                <View style={styles.metaRow}>
                                    <Text style={styles.from}>From {getEmployeeName(item.from)}</Text>
                                    <View style={[styles.typePill, { backgroundColor: accentSoft }]}>
                                        <Text style={[styles.typeText, { color: accent }]}>
                                            {isTask ? 'Task' : 'Complaint'}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </TouchableOpacity>
                    );
                }}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        backgroundColor: Colors.card,
    },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, letterSpacing: -0.3 },

    countBadge: {
        minWidth: 22,
        height: 22,
        paddingHorizontal: 6,
        borderRadius: 11,
        backgroundColor: Colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    countText: { fontSize: 11, fontWeight: '700', color: '#fff' },

    markAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 7,
        paddingHorizontal: 12,
        backgroundColor: Colors.primarySoft,
        borderRadius: 999,
    },
    markAllText: { fontSize: 12, fontWeight: '700', color: Colors.primary },

    listContent: { padding: Spacing.lg, paddingBottom: 40 },

    card: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: Colors.card,
        borderRadius: Radius.lg ?? 16,
        padding: Spacing.md,
        marginBottom: Spacing.md,
        gap: Spacing.md,
        overflow: 'hidden',
    },
    cardUnread: {
        backgroundColor: Colors.primarySoft + '55',
    },
    accentBar: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 4,
    },

    iconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },

    contentWrap: { flex: 1 },

    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 3,
    },
    title: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.text },
    titleUnread: { fontWeight: '800' },
    time: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },

    body: { fontSize: 13, color: Colors.text, lineHeight: 19, marginBottom: 8 },
    bodyRead: { color: Colors.textSecondary },

    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    from: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },
    typePill: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
    },
    typeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
});