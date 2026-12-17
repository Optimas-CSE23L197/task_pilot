import { Modal, View, Text, StyleSheet, Pressable } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import Button from "./Button"; // Adjust path if needed
import { BRAND, INK, MUTED, SURFACE } from "../../utils/taskHelpers"; // Adjust path if needed

export default function ConfirmDialog({
    visible,
    title = "Are you sure?",
    message = "Do you want to proceed with this action?",
    confirmText = "Confirm",
    cancelText = "Cancel",
    onConfirm,
    onCancel,
    loading = false,
    isDestructive = false,
}) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
            <View style={styles.overlay}>
                <Pressable style={styles.backdrop} onPress={onCancel} />

                <View style={styles.dialogBox}>
                    <View style={styles.iconWrap}>
                        <AlertTriangle size={28} color={isDestructive ? "#DC2626" : BRAND} />
                    </View>

                    <Text style={styles.title}>{title}</Text>
                    <Text style={styles.message}>{message}</Text>

                    <View style={styles.footer}>
                        <Button
                            title={cancelText}
                            variant="secondary"
                            size="md"
                            onPress={onCancel}
                            disabled={loading}
                            style={styles.flex}
                        />
                        <Button
                            title={confirmText}
                            size="md"
                            onPress={onConfirm}
                            loading={loading}
                            style={[styles.flex, isDestructive && { backgroundColor: "#DC2626" }]}
                        />
                    </View>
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
        padding: 24,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.65)", // Darker backdrop for stronger blur effect
    },
    dialogBox: {
        width: "100%",
        maxWidth: 340,
        backgroundColor: "#fff",
        borderRadius: 20,
        padding: 24,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 20,
        elevation: 10,
    },
    iconWrap: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: SURFACE,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    title: { fontSize: 18, fontWeight: "700", color: INK, marginBottom: 8, textAlign: "center" },
    message: { fontSize: 14, color: MUTED, textAlign: "center", lineHeight: 20, marginBottom: 24 },
    footer: {
        flexDirection: "row",
        gap: 12,
        width: "100%",
    },
    flex: { flex: 1 },
});