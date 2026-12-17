import { memo, useEffect, useRef } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Animated, Platform } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Shadow } from '../../constants/theme';
import Button from './Button';

function ConfirmationModal({
    visible,
    onClose,
    onConfirm,
    title = 'Confirm Action',
    message = 'Are you sure you want to continue?',
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    variant = 'primary', // primary | danger
    loading = false,
}) {
    const isDanger = variant === 'danger';
    const scale = useRef(new Animated.Value(0.94)).current;

    // Subtle pop-in on open
    useEffect(() => {
        if (visible) {
            scale.setValue(0.94);
            Animated.spring(scale, {
                toValue: 1,
                useNativeDriver: true,
                friction: 8,
                tension: 90,
            }).start();
        }
    }, [visible, scale]);

    // Block dismiss (backdrop tap / Android back) while an action is in progress
    const handleClose = () => {
        if (loading) return;
        onClose?.();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={handleClose}
        >
            <Pressable
                style={styles.overlay}
                onPress={handleClose}
                accessibilityLabel="Dismiss dialog"
            >
                {/* Inner Pressable swallows taps so the card never closes the modal */}
                <Animated.View style={[styles.cardWrap, { transform: [{ scale }] }]}>
                    <Pressable
                        accessible
                        accessibilityViewIsModal
                        style={[styles.card, Shadow?.lg]}
                        onPress={() => { }}
                    >
                        <View
                            style={[
                                styles.iconWrap,
                                { backgroundColor: isDanger ? Colors.dangerSoft || '#FEE2E2' : Colors.primarySoft },
                            ]}
                        >
                            <AlertTriangle size={22} color={isDanger ? Colors.danger : Colors.primary} />
                        </View>

                        <Text style={styles.title} accessibilityRole="header">
                            {title}
                        </Text>
                        <Text style={styles.message}>{message}</Text>

                        <View style={styles.footer}>
                            <Button
                                title={cancelLabel}
                                variant="secondary"
                                onPress={handleClose}
                                disabled={loading}
                                style={styles.footerBtn}
                            />
                            <Button
                                title={confirmLabel}
                                variant={variant}
                                onPress={onConfirm}
                                loading={loading}
                                style={styles.footerBtn}
                            />
                        </View>
                    </Pressable>
                </Animated.View>
            </Pressable>
        </Modal>
    );
}

export default memo(ConfirmationModal);

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: Colors.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    cardWrap: {
        width: '100%',
        maxWidth: 400,
    },
    card: {
        backgroundColor: Colors.card,
        borderRadius: Radius.lg,
        padding: Spacing.xl,
        width: '100%',
        ...Platform.select({ android: { elevation: 8 } }),
    },
    iconWrap: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        marginBottom: Spacing.md,
    },
    title: {
        fontSize: 17,
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center',
        marginBottom: 6,
    },
    message: {
        fontSize: 13,
        color: Colors.textSecondary,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: Spacing.xl,
    },
    footer: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    footerBtn: {
        flex: 1,
    },
});