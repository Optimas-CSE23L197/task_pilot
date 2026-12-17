import { useState } from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { Send } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';

export default function RemarkInput({ onSubmit, placeholder = 'Add a remark...' }) {
    const [text, setText] = useState('');

    const handle = () => {
        if (!text.trim()) return;
        onSubmit?.(text.trim());
        setText('');
    };

    return (
        <View style={styles.row}>
            <TextInput
                value={text}
                onChangeText={setText}
                placeholder={placeholder}
                placeholderTextColor={Colors.textSecondary}
                style={styles.input}
                multiline
            />
            <TouchableOpacity onPress={handle} style={styles.send} activeOpacity={0.8}>
                <Send size={16} color="#fff" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: Spacing.sm,
        backgroundColor: Colors.card,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        padding: Spacing.sm,
    },
    input: { flex: 1, fontSize: 14, color: Colors.text, minHeight: 36, maxHeight: 100, paddingHorizontal: 6, paddingVertical: 4 },
    send: {
        width: 36, height: 36, borderRadius: 18,
        backgroundColor: Colors.primary,
        alignItems: 'center', justifyContent: 'center',
    },
});