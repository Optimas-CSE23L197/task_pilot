import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Typography } from '../../constants/theme';

export default function OptionPicker({ label, options, value, onChange }) {
    return (
        <View style={{ marginBottom: Spacing.md }}>
            {label && <Text style={Typography.label}>{label}</Text>}
            <View style={styles.row}>
                {options.map((opt) => {
                    const active = value === opt;
                    return (
                        <TouchableOpacity
                            key={opt}
                            onPress={() => onChange?.(opt)}
                            activeOpacity={0.7}
                            style={[styles.chip, active && styles.chipActive]}
                        >
                            <Text style={[styles.text, active && styles.textActive]}>{opt}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
    chip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: 8,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: Colors.border,
        backgroundColor: Colors.card,
    },
    chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    text: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
    textActive: { color: '#fff', fontWeight: '600' },
});