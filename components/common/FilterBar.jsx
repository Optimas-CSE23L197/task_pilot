import { useState } from 'react';
import {
    View, TouchableOpacity, Text, StyleSheet, Modal, Pressable,
    KeyboardAvoidingView, Platform, ScrollView
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Shadow } from '../../constants/theme';
import FilterChips from './FilterChips';
import Button from './Button';
import Dropdown, { PickerSheet } from '../forms/Dropdown';

/**
 * Status, Priority and Period are chips.
 * Assigned To / Assigned By are searchable dropdowns (many users don't fit in a chip row).
 * Each group is shown only when its options are passed.
 */
export default function FilterBar({
    open, onClose, statusOptions, status, onStatus,
    priorityOptions, priority, onPriority,
    assignedToOptions, assignedTo, onAssignedTo,
    assignedByOptions, assignedBy, onAssignedBy,
    periodOptions, period, onPeriod,
    onReset, onApply,
}) {
    const insets = useSafeAreaInsets();
    const [picker, setPicker] = useState(null); // 'assignedTo' | 'assignedBy' | null

    const pickers = {
        assignedTo: { title: 'Assigned To', options: assignedToOptions, value: assignedTo, onSelect: onAssignedTo },
        assignedBy: { title: 'Assigned By', options: assignedByOptions, value: assignedBy, onSelect: onAssignedBy },
    };
    const active = picker ? pickers[picker] : null;

    const handleClose = () => {
        setPicker(null);
        onClose?.();
    };

    return (
        <Modal
            visible={open}
            transparent
            animationType="slide"
            onRequestClose={() => (picker ? setPicker(null) : handleClose())}
            statusBarTranslucent
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.overlay}
            >
                <Pressable style={styles.overlayPress} onPress={handleClose}>
                    <Pressable
                        style={[
                            styles.sheet,
                            Shadow.lg,
                            { paddingBottom: Math.max(insets.bottom, Spacing.xl) }
                        ]}
                        onPress={(e) => e.stopPropagation?.()}
                    >
                        <View style={styles.handle} />

                        <View style={styles.header}>
                            <Text style={styles.title}>Filters</Text>
                            <TouchableOpacity onPress={handleClose} hitSlop={12}>
                                <X size={20} color={Colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            style={styles.body}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                        >
                            <Text style={styles.label}>Status</Text>
                            <FilterChips options={statusOptions} value={status} onChange={onStatus} />

                            <Text style={[styles.label, { marginTop: Spacing.lg }]}>Priority</Text>
                            <FilterChips options={priorityOptions} value={priority} onChange={onPriority} />

                            {!!periodOptions && (
                                <>
                                    <Text style={[styles.label, { marginTop: Spacing.lg }]}>Period</Text>
                                    <FilterChips options={periodOptions} value={period} onChange={onPeriod} />
                                </>
                            )}

                            {!!assignedToOptions && (
                                <View style={{ marginTop: Spacing.lg }}>
                                    <Dropdown
                                        label="Assigned To"
                                        value={assignedTo}
                                        options={assignedToOptions}
                                        placeholder="All"
                                        onPress={() => setPicker('assignedTo')}
                                    />
                                </View>
                            )}

                            {!!assignedByOptions && (
                                <View style={{ marginTop: Spacing.lg }}>
                                    <Dropdown
                                        label="Assigned By"
                                        value={assignedBy}
                                        options={assignedByOptions}
                                        placeholder="All"
                                        onPress={() => setPicker('assignedBy')}
                                    />
                                </View>
                            )}
                        </ScrollView>

                        <View style={styles.footer}>
                            <Button title="Reset" variant="secondary" onPress={onReset} style={{ flex: 1 }} />
                            <Button title="Apply" onPress={onApply} style={{ flex: 1 }} />
                        </View>
                    </Pressable>
                </Pressable>

                <PickerSheet
                    visible={!!active}
                    title={active?.title}
                    options={active?.options || []}
                    value={active?.value || ''}
                    searchable
                    onClose={() => setPicker(null)}
                    onSelect={(v) => {
                        active?.onSelect?.(v || 'All');
                        setPicker(null);
                    }}
                />
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: Colors.overlay,
        justifyContent: 'flex-end',
    },
    overlayPress: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: Colors.card,
        borderTopLeftRadius: Radius.xl,
        borderTopRightRadius: Radius.xl,
        padding: Spacing.xl,
        paddingTop: Spacing.md,
        maxHeight: '85%',
    },
    body: { flexGrow: 0 },
    handle: {
        width: 40,
        height: 5,
        backgroundColor: Colors.border,
        borderRadius: 3,
        alignSelf: 'center',
        marginBottom: Spacing.lg,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.lg
    },
    title: { fontSize: 18, fontWeight: '700', color: Colors.text },
    label: { fontSize: 13, fontWeight: '600', color: Colors.text, marginBottom: Spacing.sm },
    footer: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl },
});