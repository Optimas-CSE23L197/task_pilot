import { View, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Shadow } from '../../constants/theme';

export default function SearchBar({ value, onChangeText, placeholder = 'Search...', style }) {
    return (
        <View style={[styles.wrap, Shadow.sm, style]}>
            <Search size={18} color={Colors.textSecondary} />
            <TextInput
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={Colors.textSecondary}
                style={styles.input}
                returnKeyType="search"
            />
            {value?.length > 0 && (
                <TouchableOpacity onPress={() => onChangeText('')} hitSlop={10}>
                    <X size={16} color={Colors.textSecondary} />
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: Colors.card,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        paddingHorizontal: Spacing.md,
        height: 46,
    },
    input: { flex: 1, color: Colors.text, fontSize: 14, padding: 0 },
});