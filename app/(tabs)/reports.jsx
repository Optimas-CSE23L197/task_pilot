import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/theme';

export default function ReportsScreen() {
    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.iconWrap}>
                <Lock size={32} color={Colors.textSecondary} />
            </View>
            <Text style={styles.title}>Reports Coming Soon</Text>
            <Text style={styles.subtitle}>
                Advanced analytics, SLA tracking, and team performance reports will be available here in the next update.
            </Text>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: Spacing.xxl,
    },
    iconWrap: {
        width: 80, height: 80, borderRadius: 40,
        backgroundColor: Colors.card,
        alignItems: 'center', justifyContent: 'center',
        marginBottom: Spacing.lg,
        borderWidth: 1, borderColor: Colors.border,
    },
    title: { fontSize: 20, fontWeight: '700', color: Colors.text, marginBottom: Spacing.sm },
    subtitle: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
});