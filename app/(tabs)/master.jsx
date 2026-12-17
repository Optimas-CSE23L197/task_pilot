import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    ClipboardList, Tags, Layers, CheckSquare, PlusCircle, UserPlus,
    AlertTriangle, FolderTree, ListChecks, Inbox, ShieldAlert,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Shadow, Spacing, Typography } from '../../constants/theme';
import { useUserStore } from '../../store/userStore';

function MasterGroup({ title, icon: Icon, accent, items }) {
    const router = useRouter();
    return (
        <View style={[styles.group, Shadow.sm]}>
            <View style={styles.groupHeader}>
                <View style={[styles.groupIcon, { backgroundColor: accent + '20' }]}>
                    <Icon size={18} color={accent} />
                </View>
                <Text style={styles.groupTitle}>{title}</Text>
            </View>
            <View style={styles.grid}>
                {items.map((it) => (
                    <TouchableOpacity
                        key={it.label}
                        style={styles.tile}
                        activeOpacity={0.75}
                        onPress={() => router.push(it.route)}
                    >
                        <View style={[styles.tileIcon, { backgroundColor: accent + '15' }]}>
                            <it.icon size={18} color={accent} />
                        </View>
                        <Text style={styles.tileLabel} numberOfLines={2}>{it.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

export default function MasterScreen() {
    const user = useUserStore((s) => s.user);
    const isAdminOrManager = user.role === 'Admin' || user.role === 'Manager';

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['top']}>
            <ScrollView contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 40 }}>
                <View style={styles.header}>
                    <Text style={Typography.h2}>Master</Text>
                    <Text style={Typography.caption}>Configure categories, types & records</Text>
                </View>

                <MasterGroup
                    title="Task Master"
                    icon={ClipboardList}
                    accent={Colors.primary}
                    items={[
                        { label: 'Task Categories', icon: Tags, route: '/master/task-categories' },
                        { label: 'Task Types', icon: Layers, route: '/master/task-types' },
                        { label: 'Task Records', icon: CheckSquare, route: '/tasks' },
                        { label: 'Create Task', icon: PlusCircle, route: '/tasks/create' },
                        ...(isAdminOrManager ? [{ label: 'Assign Tasks', icon: UserPlus, route: '/tasks' }] : []),
                    ]}
                />

                <MasterGroup
                    title="Complaint Master"
                    icon={AlertTriangle}
                    accent={Colors.danger}
                    items={[
                        { label: 'Complaint Categories', icon: FolderTree, route: '/master/complaint-categories' },
                        { label: 'Complaint Types', icon: ListChecks, route: '/master/complaint-types' },
                        { label: 'Complaint Records', icon: Inbox, route: '/complaints' },
                        { label: 'Create Complaint', icon: ShieldAlert, route: '/complaints/create' },
                        ...(isAdminOrManager ? [{ label: 'Assign Complaints', icon: UserPlus, route: '/complaints' }] : []),
                    ]}
                />

                {!isAdminOrManager && (
                    <View style={styles.notice}>
                        <Text style={styles.noticeText}>Some master operations are restricted to Admin and Manager roles.</Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    header: { marginBottom: Spacing.lg },
    group: {
        backgroundColor: Colors.card,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: Colors.border,
        padding: Spacing.md,
        marginBottom: Spacing.lg,
    },
    groupHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md },
    groupIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    groupTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    tile: {
        width: '31%',
        backgroundColor: Colors.background,
        borderRadius: Radius.md,
        padding: Spacing.sm,
        alignItems: 'flex-start',
        gap: 6,
        borderWidth: 1,
        borderColor: Colors.border,
        minHeight: 90,
    },
    tileIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    tileLabel: { fontSize: 11, fontWeight: '600', color: Colors.text, lineHeight: 14 },
    notice: {
        backgroundColor: Colors.warningSoft,
        borderRadius: Radius.md,
        padding: Spacing.md,
        borderLeftWidth: 3,
        borderLeftColor: Colors.warning,
    },
    noticeText: { fontSize: 12, color: Colors.text, lineHeight: 18 },
});