import { ScrollView, TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';

export default function FilterChips({ options = [], value, onChange, style, scrollable = true }) {
    const chips = options.map((opt) => {
        const active = value === opt;
        return (
            <TouchableOpacity
                key={opt}
                activeOpacity={0.7}
                onPress={() => onChange(opt)}
                style={[styles.chip, active && styles.chipActive, style]}
            >
                <Text style={[styles.text, active && styles.textActive]}>{opt}</Text>
            </TouchableOpacity>
        );
    });

    if (!scrollable) {
        return <View style={styles.rowWrap}>{chips}</View>;
    }

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
            // Force the scroll view to a single-line height
            style={styles.scroll}
        >
            {chips}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flexGrow: 0,   // <- critical: prevents vertical expansion inside modal
        flexShrink: 0,
    },
    rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        paddingVertical: 2,
    },
    chip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: 7,
        borderRadius: Radius.pill,
        borderWidth: 1,
        borderColor: Colors.border,
        backgroundColor: Colors.card,
    },
    chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    text: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
    textActive: { color: '#fff', fontWeight: '600' },
});