import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import { useToastStore } from '../../store/toastStore'; // 👈 Import store

const VARIANTS = {
    success: { bg: '#16A34A', icon: CheckCircle2 },
    error: { bg: Colors.danger || '#DC2626', icon: AlertCircle },
    info: { bg: Colors.primary || '#0B7BFF', icon: Info },
};

export default function Toast() {
    const insets = useSafeAreaInsets();
    const translateY = useRef(new Animated.Value(-120)).current;
    const opacity = useRef(new Animated.Value(0)).current;

    // Read directly from the store!
    const toast = useToastStore((s) => s.toast);
    const hideToast = useToastStore((s) => s.hideToast);

    const visible = !!toast;
    const message = toast?.message;
    const type = toast?.type || 'success';
    const toastKey = toast?.key; // used to re-trigger animation

    useEffect(() => {
        if (!visible) return;

        // Reset animations when a new toast fires
        translateY.setValue(-120);
        opacity.setValue(0);

        Animated.parallel([
            Animated.timing(translateY, {
                toValue: 0,
                duration: 220,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: 1,
                duration: 180,
                useNativeDriver: true,
            }),
        ]).start();

        const t = setTimeout(() => {
            Animated.parallel([
                Animated.timing(translateY, {
                    toValue: -120,
                    duration: 200,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 0,
                    duration: 160,
                    useNativeDriver: true,
                }),
            ]).start(() => hideToast());
        }, 3000); // 3 seconds duration

        return () => clearTimeout(t);
    }, [visible, toastKey, translateY, opacity, hideToast]);

    if (!visible) return null;

    const variant = VARIANTS[type] || VARIANTS.success;
    const Icon = variant.icon;

    return (
        <Animated.View
            pointerEvents="none"
            style={[
                styles.wrap,
                {
                    top: insets.top + 8,
                    backgroundColor: variant.bg,
                    opacity,
                    transform: [{ translateY }],
                },
            ]}
        >
            <Icon size={18} color="#fff" />
            <Text style={styles.text} numberOfLines={3}>{message}</Text>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        position: 'absolute',
        left: Spacing.lg,
        right: Spacing.lg,
        zIndex: 9999,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: Radius.md,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 10,
        elevation: 8,
    },
    text: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '600' },
});