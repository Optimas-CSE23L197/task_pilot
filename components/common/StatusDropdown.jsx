import { Modal, View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { Check, X } from "lucide-react-native";
// Import helpers and the master list of statuses
import { BRAND, INK, MUTED, LINE, SURFACE, ALL_STATUSES } from "../../utils/taskHelpers";

export default function StatusDropdown({
    visible,
    onClose,
    onSelect,
    currentStatus,
    options = ALL_STATUSES, // <-- Default to the master list
    disabledStatuses = ["Completed"], // <-- "Completed" is disabled by default
    title = "Select Status",
}) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <Pressable style={styles.backdrop} onPress={onClose} />

                <View style={styles.dialogBox}>
                    <View style={styles.header}>
                        <Text style={styles.title}>{title}</Text>
                        <Pressable onPress={onClose} hitSlop={10}>
                            <X size={20} color={MUTED} />
                        </Pressable>
                    </View>

                    <ScrollView style={styles.list}>
                        {options.map((item) => {
                            // Handle both string arrays and object arrays
                            const itemId = typeof item === 'string' ? item : item.id;
                            const itemName = typeof item === 'string' ? item : item.name;

                            const isSelected = currentStatus === itemId;
                            const isDisabled = disabledStatuses.includes(itemId);

                            return (
                                <Pressable
                                    key={itemId}
                                    style={[
                                        styles.optionRow,
                                        isSelected && styles.optionRowSelected,
                                        isDisabled && styles.optionRowDisabled
                                    ]}
                                    onPress={() => {
                                        if (!isDisabled) {
                                            onSelect(itemId);
                                            onClose();
                                        }
                                    }}
                                    disabled={isDisabled}
                                >
                                    <Text style={[
                                        styles.optionText,
                                        isSelected && styles.optionTextSelected,
                                        isDisabled && styles.optionTextDisabled
                                    ]}>
                                        {itemName}
                                    </Text>
                                    {isSelected && <Check size={18} color={BRAND} />}
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.65)",
    },
    dialogBox: {
        width: "100%",
        maxWidth: 400,
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 8,
        maxHeight: "80%",
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
        paddingHorizontal: 4,
    },
    title: { fontSize: 16, fontWeight: "700", color: INK },
    list: { maxHeight: 350 },
    optionRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 10,
        marginBottom: 4,
    },
    optionRowSelected: {
        backgroundColor: SURFACE,
    },
    optionRowDisabled: {
        opacity: 0.4,
    },
    optionText: {
        fontSize: 15,
        color: INK,
        fontWeight: "500",
    },
    optionTextSelected: {
        fontWeight: "700",
        color: BRAND,
    },
    optionTextDisabled: {
        color: MUTED,
    },
});