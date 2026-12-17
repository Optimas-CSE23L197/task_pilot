import { memo, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';

// All colors keep readable contrast with white text
const PALETTE = ['#2563EB', '#7C3AED', '#16A34A', '#D97706', '#DC2626', '#0891B2'];

const getInitials = (name) => {
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) return '?';
    const letters = clean
        .split(/\s+/)
        .map((p) => Array.from(p)[0]) // emoji/unicode safe
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase();
    return letters || '?';
};

const getColor = (name) => {
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) return Colors?.primary || PALETTE[0];
    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
        hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
    }
    return PALETTE[hash % PALETTE.length];
};

function Avatar({ name, size = 36, style }) {
    const initials = useMemo(() => getInitials(name), [name]);
    const color = useMemo(() => getColor(name), [name]);

    return (
        <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={typeof name === 'string' && name.trim() ? name : 'User avatar'}
            style={[
                styles.avatar,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    backgroundColor: color,
                },
                style,
            ]}
        >
            <Text
                allowFontScaling={false}
                numberOfLines={1}
                style={[
                    styles.text,
                    { fontSize: size * 0.4, lineHeight: size * 0.5 },
                ]}
            >
                {initials}
            </Text>
        </View>
    );
}

export default memo(Avatar);

const styles = StyleSheet.create({
    avatar: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    text: {
        color: '#fff',
        fontWeight: '700',
        textAlign: 'center',
        includeFontPadding: false,
        textAlignVertical: 'center',
    },
});