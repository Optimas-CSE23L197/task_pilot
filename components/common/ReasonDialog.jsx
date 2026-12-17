import { useState, useEffect } from "react";
import { Modal, View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { X } from "lucide-react-native";
import Button from "./Button";
import { BRAND, INK, MUTED, LINE, SURFACE } from "../../utils/taskHelpers";

export default function ReasonDialog({
    visible,
    title = "Provide Reason",
    placeholder = "Type your reason here...",
    isRequired = false,
    showCosts = false, // <-- New prop for Verify & Close
    onClose,
    onSubmit,
    loading = false,
}) {
    const [reason, setReason] = useState("");
    const [labour, setLabour] = useState("");
    const [material, setMaterial] = useState("");
    const [other, setOther] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        if (visible) {
            setReason("");
            setLabour("");
            setMaterial("");
            setOther("");
            setError("");
        }
    }, [visible]);

    const handleSubmit = () => {
        const text = reason.trim();

        // 1. Minimum 10 characters validation
        if (isRequired || showCosts) {
            if (!text) {
                setError("Reason is required to proceed.");
                return;
            }
            if (text.length < 10) {
                setError("Reason must be at least 10 characters long.");
                return;
            }
        }

        // 2. Validate required costs if showCosts is true
        if (showCosts) {
            if (!labour || !material) {
                setError("Labour Cost and Material Cost are required.");
                return;
            }
        }

        setError(""); // clear error

        // Pass costs if the popup requires it
        onSubmit(text, {
            llabour_cost: Number(labour) || 0,
            lmaterial_cost: Number(material) || 0,
            lother_cost: Number(other) || 0,
        });
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.overlay}
            >
                <Pressable style={styles.backdrop} onPress={onClose} />

                <View style={styles.dialogBox}>
                    <View style={styles.header}>
                        <Text style={styles.title}>{title}</Text>
                        <Pressable onPress={onClose} hitSlop={10}>
                            <X size={20} color={MUTED} />
                        </Pressable>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false}>
                        <View style={styles.inputWrapper}>
                            <TextInput
                                value={reason}
                                onChangeText={(t) => { setReason(t); setError(""); }}
                                placeholder={placeholder}
                                placeholderTextColor={MUTED}
                                style={[styles.input, error && styles.inputError]}
                                multiline
                            />
                            {/* Character Counter */}
                            {(isRequired || showCosts) && (
                                <Text style={[
                                    styles.charCount,
                                    reason.trim().length > 0 && reason.trim().length < 10 && { color: "#B91C1C" }
                                ]}>
                                    {reason.trim().length}/10 min
                                </Text>
                            )}
                        </View>

                        {!!error && <Text style={styles.errorText}>{error}</Text>}

                        {showCosts && (
                            <View style={styles.costSection}>
                                <Text style={styles.sectionTitle}>Cost Breakdown (Required)</Text>

                                <View style={styles.costRow}>
                                    <Text style={styles.costLabel}>Labour Cost *</Text>
                                    <TextInput
                                        value={labour}
                                        onChangeText={(v) => { setLabour(v); setError(""); }}
                                        keyboardType="numeric"
                                        placeholder="0.00"
                                        style={styles.costInput}
                                    />
                                </View>
                                <View style={styles.costRow}>
                                    <Text style={styles.costLabel}>Material Cost *</Text>
                                    <TextInput
                                        value={material}
                                        onChangeText={(v) => { setMaterial(v); setError(""); }}
                                        keyboardType="numeric"
                                        placeholder="0.00"
                                        style={styles.costInput}
                                    />
                                </View>
                                <View style={styles.costRow}>
                                    <Text style={styles.costLabel}>Other Cost</Text>
                                    <TextInput
                                        value={other}
                                        onChangeText={setOther}
                                        keyboardType="numeric"
                                        placeholder="0.00"
                                        style={styles.costInput}
                                    />
                                </View>
                            </View>
                        )}
                    </ScrollView>

                    <View style={styles.footer}>
                        <Button
                            title="Cancel"
                            variant="secondary"
                            size="sm"
                            onPress={onClose}
                            disabled={loading}
                            style={styles.flex}
                        />
                        <Button
                            title={showCosts ? "Verify & Close" : "Confirm"}
                            size="sm"
                            onPress={handleSubmit}
                            loading={loading}
                            style={styles.flex}
                        />
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.65)" },
    dialogBox: {
        width: "100%", maxWidth: 420, backgroundColor: "#fff", borderRadius: 16, padding: 20,
        shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
    title: { fontSize: 16, fontWeight: "700", color: INK },

    inputWrapper: { position: "relative" },
    input: {
        minHeight: 80, textAlignVertical: "top", borderWidth: 1, borderColor: LINE,
        borderRadius: 10, padding: 12, paddingBottom: 24, fontSize: 14, color: INK, backgroundColor: SURFACE,
    },
    charCount: {
        position: "absolute",
        bottom: 6,
        right: 12,
        fontSize: 11,
        color: MUTED,
        fontWeight: "500",
    },
    inputError: { borderColor: "#B91C1C", backgroundColor: "#FEF2F2" },
    errorText: { color: "#B91C1C", fontSize: 12, marginTop: 6 },

    // Cost Styles
    costSection: { marginTop: 20, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 16 },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: INK, marginBottom: 12 },
    costRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
    costLabel: { width: 110, fontSize: 13, color: MUTED, fontWeight: "600" },
    costInput: {
        flex: 1, height: 40, borderWidth: 1, borderColor: LINE, borderRadius: 8,
        paddingHorizontal: 12, fontSize: 14, color: INK, backgroundColor: "#fff"
    },

    footer: { flexDirection: "row", gap: 12, marginTop: 24 },
    flex: { flex: 1 },
});