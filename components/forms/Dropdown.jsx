import { memo, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, Pressable, FlatList, TextInput, ActivityIndicator,
    useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, Check, Search } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';

// Accepts ['A','B'] or [{ id/value, name/label, color }]
export const normalizeOptions = (options = []) =>
    (options || [])
        .map((o) =>
            typeof o === 'string' || typeof o === 'number'
                ? { label: String(o), value: String(o) }
                : {
                    label: String(o.label ?? o.name ?? ''),
                    value: String(o.value ?? o.id ?? o.name ?? ''),
                    color: o.color,
                }
        )
        .filter((o) => o.label);

/* ───────────── Trigger field ───────────── */
function DropdownBase({
    label, required, value, options, placeholder = 'Select', onPress,
    error, disabled, loading,
}) {
    const selected = useMemo(
        () => normalizeOptions(options).find((o) => o.value === String(value ?? '')),
        [options, value]
    );
    const isDisabled = disabled || loading;

    return (
        <View style={styles.field}>
            {label ? (
                <Text style={styles.label} numberOfLines={1}>
                    {label}
                    {required ? <Text style={styles.required}> *</Text> : null}
                </Text>
            ) : null}

            <Pressable
                onPress={onPress}
                disabled={isDisabled}
                accessibilityRole="button"
                accessibilityLabel={`${label || 'Dropdown'}, ${selected ? selected.label : placeholder}`}
                style={({ pressed }) => [
                    styles.trigger,
                    error && styles.triggerError,
                    isDisabled && { opacity: 0.55 },
                    pressed && { backgroundColor: Colors.primarySoft },
                ]}
            >
                {selected?.color ? <View style={[styles.dot, { backgroundColor: selected.color }]} /> : null}
                <Text
                    numberOfLines={1}
                    style={[styles.triggerText, !selected && styles.placeholder]}
                >
                    {selected ? selected.label : placeholder}
                </Text>
                {loading ? (
                    <ActivityIndicator size="small" color={Colors.textSecondary} />
                ) : (
                    <ChevronDown size={18} color={Colors.textSecondary} />
                )}
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
    );
}
export const Dropdown = memo(DropdownBase);
export default Dropdown;

/* ─────────────────────────────────────────────────────────────
   PickerSheet
   Render this as a SIBLING of the KeyboardAvoidingView, directly
   inside a full-screen root <View style={{ flex: 1 }}>.
   ───────────────────────────────────────────────────────────── */
function PickerSheetBase({
    visible, title, options, value, onSelect, onClose,
    searchable = false, allowClear = false, clearLabel = 'None',
}) {
    const insets = useSafeAreaInsets();
    const { height: screenH } = useWindowDimensions();
    const [query, setQuery] = useState('');

    const list = useMemo(() => normalizeOptions(options), [options]);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? list.filter((o) => o.label.toLowerCase().includes(q)) : list;
    }, [list, query]);

    if (!visible) return null;

    const sheetHeight = Math.min(screenH * 0.6, 120 + (filtered.length + (allowClear ? 1 : 0)) * 48 + (searchable ? 56 : 0) + insets.bottom);

    const close = () => {
        setQuery('');
        onClose?.();
    };
    const pick = (v) => {
        setQuery('');
        onSelect?.(v);
    };

    return (
        <View style={styles.overlay} accessibilityViewIsModal>
            <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close picker" />

            <View style={[styles.sheet, { height: sheetHeight, paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
                <View style={styles.grabber} />
                <Text style={styles.sheetTitle}>{title}</Text>

                {searchable ? (
                    <View style={styles.searchBox}>
                        <Search size={16} color={Colors.textSecondary} />
                        <TextInput
                            value={query}
                            onChangeText={setQuery}
                            placeholder="Search"
                            placeholderTextColor={Colors.textSecondary}
                            style={styles.searchInput}
                            autoCorrect={false}
                        />
                    </View>
                ) : null}

                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item.value}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    style={styles.list}
                    ListHeaderComponent={
                        allowClear ? (
                            <Pressable
                                onPress={() => pick('')}
                                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                            >
                                <Text style={[styles.optionText, styles.clearText]}>{clearLabel}</Text>
                                {!value ? <Check size={18} color={Colors.primary} /> : null}
                            </Pressable>
                        ) : null
                    }
                    ListEmptyComponent={<Text style={styles.empty}>No options found</Text>}
                    renderItem={({ item }) => {
                        const active = item.value === String(value ?? '');
                        return (
                            <Pressable
                                onPress={() => pick(item.value)}
                                accessibilityRole="menuitem"
                                accessibilityState={{ selected: active }}
                                style={({ pressed }) => [
                                    styles.option,
                                    active && styles.optionActive,
                                    pressed && styles.optionPressed,
                                ]}
                            >
                                {item.color ? <View style={[styles.dot, { backgroundColor: item.color }]} /> : null}
                                <Text
                                    numberOfLines={1}
                                    style={[styles.optionText, active && styles.optionTextActive]}
                                >
                                    {item.label}
                                </Text>
                                {active ? <Check size={18} color={Colors.primary} /> : null}
                            </Pressable>
                        );
                    }}
                />
            </View>
        </View>
    );
}
export const PickerSheet = memo(PickerSheetBase);

const styles = StyleSheet.create({
    field: { marginBottom: Spacing.md },
    label: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
    required: { color: Colors.danger },
    trigger: {
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        backgroundColor: Colors.card,
    },
    triggerError: { borderColor: Colors.danger },
    triggerText: { flex: 1, fontSize: 14, color: Colors.text },
    placeholder: { color: Colors.textSecondary },
    error: { fontSize: 11, color: Colors.danger, marginTop: 4 },
    dot: { width: 8, height: 8, borderRadius: 4 },

    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'flex-end',
        zIndex: 999,
        elevation: 999,
    },
    sheet: {
        backgroundColor: Colors.card,
        borderTopLeftRadius: Radius.xl,
        borderTopRightRadius: Radius.xl,
        paddingHorizontal: Spacing.lg,
        paddingTop: 8,
    },
    grabber: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: Colors.border,
        marginBottom: Spacing.md,
    },
    sheetTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        height: 42,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: Radius.md,
        marginBottom: Spacing.sm,
    },
    searchInput: { flex: 1, fontSize: 14, color: Colors.text, paddingVertical: 0 },
    list: { flex: 1 },
    option: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 12,
        borderRadius: Radius.md,
    },
    optionActive: { backgroundColor: Colors.primarySoft },
    optionPressed: { opacity: 0.7 },
    optionText: { flex: 1, fontSize: 14, color: Colors.text },
    optionTextActive: { color: Colors.primary, fontWeight: '600' },
    clearText: { color: Colors.textSecondary },
    empty: { textAlign: 'center', color: Colors.textSecondary, paddingVertical: Spacing.xl, fontSize: 13 },
});