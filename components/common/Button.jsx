import { memo } from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';

const SIZES = {
    sm: { height: 36, fontSize: 13, iconGap: 6 },
    md: { height: 46, fontSize: 14, iconGap: 8 },
    lg: { height: 52, fontSize: 16, iconGap: 8 },
};

const getVariantStyle = (variant) => {
    switch (variant) {
        case 'primary':
            return { bg: Colors.primary, fg: '#fff', border: 'transparent', pressedBg: Colors.primary };
        case 'danger':
            return { bg: Colors.danger, fg: '#fff', border: 'transparent', pressedBg: Colors.danger };
        case 'outline':
            return { bg: 'transparent', fg: Colors.primary, border: Colors.border, pressedBg: Colors.primarySoft };
        case 'ghost':
            return { bg: 'transparent', fg: Colors.primary, border: 'transparent', pressedBg: Colors.primarySoft };
        case 'secondary':
        default:
            return { bg: Colors.primarySoft, fg: Colors.primary, border: 'transparent', pressedBg: Colors.primarySoft };
    }
};

function Button({
    title,
    onPress,
    variant = 'primary', // primary | secondary | outline | danger | ghost
    size = 'md', // sm | md | lg
    icon,
    disabled = false,
    loading = false,
    fullWidth = false,
    style,
    textStyle,
    accessibilityLabel,
}) {
    const v = getVariantStyle(variant);
    const s = SIZES[size] || SIZES.md;
    const isInactive = disabled || loading;

    return (
        <Pressable
            onPress={onPress}
            disabled={isInactive}
            hitSlop={size === 'sm' ? { top: 8, bottom: 8, left: 8, right: 8 } : undefined}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel || title}
            accessibilityState={{ disabled: isInactive, busy: loading }}
            style={({ pressed }) => [
                styles.btn,
                {
                    minHeight: s.height,
                    backgroundColor: pressed && !isInactive ? v.pressedBg : v.bg,
                    borderColor: v.border,
                    borderWidth: variant === 'outline' ? 1 : 0,
                    opacity: disabled ? 0.5 : pressed && (variant === 'primary' || variant === 'danger') ? 0.85 : 1,
                    alignSelf: fullWidth ? 'stretch' : undefined,
                },
                style,
            ]}
        >
            <View style={[styles.content, { gap: s.iconGap }]}>
                {loading || icon ? (
                    <View style={styles.icon}>
                        {loading ? (
                            <ActivityIndicator color={v.fg} size="small" />
                        ) : (
                            icon
                        )}
                    </View>
                ) : null}
                {title ? (
                    <Text
                        numberOfLines={1}
                        allowFontScaling={false}
                        style={[styles.text, { color: v.fg, fontSize: s.fontSize }, textStyle]}
                    >
                        {title}
                    </Text>
                ) : null}
            </View>
        </Pressable>
    );
}

export default memo(Button);

const styles = StyleSheet.create({
    btn: {
        borderRadius: Radius.md,
        paddingHorizontal: Spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        overflow: 'hidden',
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 1,
    },
    icon: {
        width: 20,
        height: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    text: {
        fontWeight: '600',
        textAlign: 'center',
        includeFontPadding: false,
        flexShrink: 1,
    },
});