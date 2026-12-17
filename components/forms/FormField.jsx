import { View, Text, TextInput, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Typography } from '../../constants/theme';

export default function FormField({ label, error, multiline, style, ...props }) {
    return (
        <View style={{ marginBottom: Spacing.md }}>
            {label && <Text style={Typography.label}>{label}</Text>}
            <TextInput
                placeholderTextColor={Colors.textSecondary}
                style={[
                    styles.input,
                    multiline && { height: 110, textAlignVertical: 'top', paddingTop: Spacing.md },
                    error && { borderColor: Colors.danger },
                    style,
                ]}
                multiline={multiline}
                {...props}
            />
            {error && <Text style={styles.error}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    input: {
        borderWidth: 1,
        borderColor: Colors.border,
        backgroundColor: Colors.card,
        borderRadius: Radius.md,
        paddingHorizontal: Spacing.md,
        height: 46,
        fontSize: 14,
        color: Colors.text,
        marginTop: 6,
    },
    error: { fontSize: 11, color: Colors.danger, marginTop: 4 },
});