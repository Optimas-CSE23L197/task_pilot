import { useState } from "react";
import {
    View, Text, StyleSheet, Modal, Pressable, TextInput,
    ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, RefreshCw, X } from "lucide-react-native";
import { Colors } from "../../constants/colors";
import { Spacing } from "../../constants/theme";

const DEFAULT_STATUS_OPTIONS = [
    "1. Open",
    "2. In Progress",
    "3. On Hold",
    "4. Completed",
    "5. Verified and Closed",
];

export default function TaskActions({
    visible,
    onClose,
    onChangeStatus,
    onVerifyClose,
    busy,
    task,
    // NEW: hide the Verify & Close button (e.g. when the item is already closed)
    hideVerifyClose = false,
    // NEW: override the status list and wording (used by complaints)
    statusOptions = DEFAULT_STATUS_OPTIONS,
    entity = "Task",
}) {
    const insets = useSafeAreaInsets();
    const [mode, setMode] = useState(null); // null | "status" | "verify"

    // Status State
    const [pickedStatus, setPickedStatus] = useState("");
    const [statusRemarks, setStatusRemarks] = useState("");

    // Verify & Close State
    const [closeRemarks, setCloseRemarks] = useState("");
    const [labourCost, setLabourCost] = useState("");
    const [materialCost, setMaterialCost] = useState("");
    const [otherCost, setOtherCost] = useState("");
    const [validationError, setValidationError] = useState("");

    const close = () => {
        setMode(null);
        setValidationError("");
        onClose?.();
    };

    const submitStatus = async () => {
        if (!pickedStatus) return;
        const res = await onChangeStatus(pickedStatus, statusRemarks.trim());
        if (res?.ok) {
            setPickedStatus("");
            setStatusRemarks("");
            close();
        }
    };

    const submitVerifyClose = async () => {

        if (!closeRemarks.trim()) {
            setValidationError("Completion remarks are required.");
            return;
        }

        setValidationError("");

        const res = await onVerifyClose({
            lremarks: closeRemarks.trim(),
            llabour_cost: Number(labourCost) || 0,
            lmaterial_cost: Number(materialCost) || 0,
            lother_cost: Number(otherCost) || 0,
        });

        if (res?.ok) {
            setCloseRemarks("");
            setLabourCost("");
            setMaterialCost("");
            setOtherCost("");
            close();
        }
    };

    if (!visible) return null;

    return (
        <>
            {/* Sticky Bottom Action Bar (Only visible to creator) */}
            <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
                <Pressable
                    onPress={() => setMode("status")}
                    disabled={busy}
                    style={({ pressed }) => [styles.actionBtn, styles.secondaryBtn, pressed && styles.pressed]}
                >
                    <RefreshCw size={16} color={Colors.primary} />
                    <Text style={[styles.actionText, { color: Colors.primary }]}>Change Status</Text>
                </Pressable>

                {!hideVerifyClose && (
                    <Pressable
                        onPress={() => setMode("verify")}
                        disabled={busy}
                        style={({ pressed }) => [styles.actionBtn, styles.primaryBtn, pressed && styles.pressed]}
                    >
                        <CheckCircle2 size={16} color="#fff" />
                        <Text style={[styles.actionText, { color: "#fff" }]}>Verify & Close</Text>
                    </Pressable>
                )}
            </View>

            {/* Modals */}
            <Modal
                visible={!!mode}
                transparent
                animationType="slide"
                statusBarTranslucent
                onRequestClose={close}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={styles.sheetWrap}
                >
                    <Pressable style={styles.backdrop} onPress={close} />
                    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>
                                {mode === "status" ? "Change Status" : `Close ${entity} With Remark`}
                            </Text>
                            <Pressable onPress={close} hitSlop={10} style={styles.closeBtn}>
                                <X size={18} color={Colors.text} />
                            </Pressable>
                        </View>

                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={{ paddingBottom: 8 }}
                        >
                            {mode === "status" ? (
                                <>
                                    {statusOptions.map((s) => {
                                        const active = pickedStatus === s;
                                        return (
                                            <Pressable
                                                key={s}
                                                onPress={() => setPickedStatus(s)}
                                                style={[styles.option, active && styles.optionActive]}
                                            >
                                                <View style={[styles.radio, active && styles.radioActive]}>
                                                    {active ? <View style={styles.radioDot} /> : null}
                                                </View>
                                                <Text style={[styles.optionText, active && { color: Colors.primary }]}>{s}</Text>
                                            </Pressable>
                                        );
                                    })}
                                    <Text style={styles.fieldLabel}>Remarks (optional)</Text>
                                    <TextInput
                                        value={statusRemarks}
                                        onChangeText={setStatusRemarks}
                                        placeholder="Add a note…"
                                        placeholderTextColor={Colors.textSecondary}
                                        style={[styles.input, styles.multiline]}
                                        multiline
                                    />
                                </>
                            ) : (
                                <>
                                    <Text style={styles.fieldLabel}>Completion remarks <Text style={{ color: 'red' }}>*</Text></Text>
                                    <TextInput
                                        value={closeRemarks}
                                        onChangeText={setCloseRemarks}
                                        placeholder="What was done?"
                                        placeholderTextColor={Colors.textSecondary}
                                        style={[styles.input, styles.multiline]}
                                        multiline
                                    />

                                    <Text style={styles.fieldLabel}>Costs (optional)</Text>
                                    <View style={styles.costRow}>
                                        <View style={styles.costCell}>
                                            <Text style={styles.costLabel}>Labour Cost</Text>
                                            <TextInput
                                                value={labourCost}
                                                onChangeText={setLabourCost}
                                                keyboardType="numeric"
                                                placeholder="0"
                                                placeholderTextColor={Colors.textSecondary}
                                                style={styles.input}
                                            />
                                        </View>
                                        <View style={styles.costCell}>
                                            <Text style={styles.costLabel}>Material Cost</Text>
                                            <TextInput
                                                value={materialCost}
                                                onChangeText={setMaterialCost}
                                                keyboardType="numeric"
                                                placeholder="0"
                                                placeholderTextColor={Colors.textSecondary}
                                                style={styles.input}
                                            />
                                        </View>
                                    </View>

                                    <View style={[styles.costRow, { marginTop: 10 }]}>
                                        <View style={styles.costCell}>
                                            <Text style={styles.costLabel}>Other Cost</Text>
                                            <TextInput
                                                value={otherCost}
                                                onChangeText={setOtherCost}
                                                keyboardType="numeric"
                                                placeholder="0"
                                                placeholderTextColor={Colors.textSecondary}
                                                style={styles.input}
                                            />
                                        </View>
                                        <View style={{ flex: 1 }} />
                                    </View>

                                    {validationError ? (
                                        <Text style={{ color: 'red', fontSize: 12, marginTop: 10, fontWeight: '600' }}>
                                            {validationError}
                                        </Text>
                                    ) : null}
                                </>
                            )}

                            <Pressable
                                onPress={mode === "status" ? submitStatus : submitVerifyClose}
                                disabled={busy || (mode === "status" && !pickedStatus)}
                                style={({ pressed }) => [
                                    styles.submitBtn,
                                    (busy || (mode === "status" && !pickedStatus)) && styles.submitDisabled,
                                    pressed && styles.pressed,
                                ]}
                            >
                                {busy ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.submitText}>
                                        {mode === "status" ? "Update Status" : "Verify & Close"}
                                    </Text>
                                )}
                            </Pressable>
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    bar: {
        position: "absolute",
        left: 0, right: 0, bottom: 0,
        flexDirection: "row",
        gap: 10,
        paddingHorizontal: Spacing.lg,
        paddingTop: 12,
        backgroundColor: Colors.card,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 12,
    },
    actionBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 13,
        borderRadius: 12,
    },
    secondaryBtn: { backgroundColor: Colors.primarySoft || "#E8F1FF", borderWidth: 1, borderColor: Colors.primary },
    primaryBtn: { backgroundColor: Colors.primary },
    actionText: { fontSize: 13, fontWeight: "800" },
    pressed: { opacity: 0.85 },

    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.35)" },
    sheetWrap: { flex: 1, justifyContent: "flex-end" },
    sheet: {
        backgroundColor: Colors.card,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingHorizontal: Spacing.lg,
        paddingTop: 16,
        maxHeight: "90%",
    },
    sheetHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 16,
    },
    sheetTitle: { fontSize: 16, fontWeight: "800", color: Colors.text },
    closeBtn: {
        width: 30, height: 30, borderRadius: 15,
        alignItems: "center", justifyContent: "center",
        backgroundColor: Colors.background,
    },

    option: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Colors.border,
        marginBottom: 8,
    },
    optionActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft || "#E8F1FF" },
    radio: {
        width: 18, height: 18, borderRadius: 9,
        borderWidth: 2, borderColor: Colors.border,
        alignItems: "center", justifyContent: "center",
    },
    radioActive: { borderColor: Colors.primary },
    radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
    optionText: { fontSize: 13, fontWeight: "600", color: Colors.text },

    fieldLabel: {
        fontSize: 12, fontWeight: "700", color: Colors.textSecondary,
        textTransform: "uppercase", letterSpacing: 0.4,
        marginTop: 12, marginBottom: 6,
    },
    input: {
        borderWidth: 1, borderColor: Colors.border,
        borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
        fontSize: 13, color: Colors.text, backgroundColor: Colors.background,
    },
    multiline: { minHeight: 80, textAlignVertical: "top" },
    costRow: { flexDirection: "row", gap: 12 },
    costCell: { flex: 1 },
    costLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: "600", marginBottom: 4 },

    submitBtn: {
        marginTop: 24, marginBottom: 8,
        backgroundColor: Colors.primary,
        paddingVertical: 14, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
    },
    submitDisabled: { opacity: 0.5 },
    submitText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});