import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Typography } from '../../constants/theme';

export default function DatePickerField({ label, value, onChange, mode = 'date' }) {
    const [open, setOpen] = useState(false);
    const date = value ? new Date(value) : new Date();

    return (
        <View style={{ flex: 1 }}>
            {label && <Text style={Typography.label}>{label}</Text>}
            <TouchableOpacity style={styles.trigger} onPress={() => setOpen(true)} activeOpacity={0.7}>
                <Calendar size={16} color={Colors.textSecondary} />
                <Text style={styles.text}>
                    {date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                </Text>
            </TouchableOpacity>
            {open && (
                <DateTimePicker
                    value={date}
                    mode={mode}
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(_, d) => { setOpen(Platform.OS === 'ios'); if (d) onChange?.(d.toISOString()); }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    trigger: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        paddingHorizontal: Spacing.md,
        height: 46,
        marginTop: 6,
        backgroundColor: Colors.card,
    },
    text: { fontSize: 14, color: Colors.text },
});