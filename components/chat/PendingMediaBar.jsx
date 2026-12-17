// components/chat/PendingMediaBar.jsx
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from "react-native";
import {
    Trash2,
    Square,
    Mic,
    Image as ImageIcon,
    Video,
    FileText,
    X,
} from "lucide-react-native";

import { BRAND, INK, MUTED, LINE, SURFACE } from "../../utils/taskHelpers";
import { formatDuration, formatBytes } from "../../utils/chatMedia";

const TYPE_ICON = {
    image: ImageIcon,
    video: Video,
    audio: Mic,
    doc: FileText,
};

// Sits just above the message box: shows recording, uploading, or the
// file that is ready to be sent.
export default function PendingMediaBar({ media }) {
    const { pending, uploading, progress, recording, seconds } = media;

    // ---------- Recording ----------
    if (recording) {
        return (
            <View style={styles.bar}>
                <View style={styles.recDot} />

                <Text style={styles.recText}>Recording… {formatDuration(seconds)}</Text>

                <View style={{ flex: 1 }} />

                <Pressable
                    onPress={media.cancelRecording}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityLabel="Cancel recording"
                >
                    <Trash2 size={18} color={MUTED} />
                </Pressable>

                <Pressable
                    onPress={media.stopRecording}
                    hitSlop={8}
                    style={[styles.iconBtn, styles.stopBtn]}
                    accessibilityLabel="Stop recording"
                >
                    <Square size={14} color="#fff" fill="#fff" />
                </Pressable>
            </View>
        );
    }

    // ---------- Uploading ----------
    if (uploading) {
        return (
            <View style={styles.bar}>
                <ActivityIndicator size="small" color={BRAND} />

                <View style={{ flex: 1, marginLeft: 10 }}>
                    <View style={styles.uploadHead}>
                        <Text style={styles.uploadText}>Uploading…</Text>
                        <Text style={styles.uploadPct}>{progress}%</Text>
                    </View>

                    <View style={styles.track}>
                        <View style={[styles.fill, { width: `${progress}%` }]} />
                    </View>
                </View>
            </View>
        );
    }

    // ---------- Ready to send ----------
    if (pending) {
        const Icon = TYPE_ICON[pending.type] || FileText;

        const title = pending.type === "audio" ? "Voice note" : pending.file.name;

        const detail =
            pending.type === "audio"
                ? formatDuration(pending.duration)
                : formatBytes(pending.file.size);

        return (
            <View style={styles.bar}>
                <View style={styles.chipIcon}>
                    <Icon size={16} color={BRAND} />
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={styles.chipTitle} numberOfLines={1}>
                        {title}
                    </Text>
                    <Text style={styles.chipDetail}>{detail} · ready to send</Text>
                </View>

                <Pressable
                    onPress={media.removePending}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityLabel="Remove attachment"
                >
                    <X size={18} color={MUTED} />
                </Pressable>
            </View>
        );
    }

    return null;
}

const styles = StyleSheet.create({
    bar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginHorizontal: 12,
        marginTop: 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: LINE,
        backgroundColor: SURFACE,
    },

    recDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: "#DC2626",
    },
    recText: { fontSize: 13, fontWeight: "600", color: INK },

    iconBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    stopBtn: { backgroundColor: "#DC2626" },

    uploadHead: { flexDirection: "row", justifyContent: "space-between" },
    uploadText: { fontSize: 12, color: MUTED },
    uploadPct: { fontSize: 12, fontWeight: "700", color: BRAND },
    track: {
        height: 6,
        marginTop: 6,
        borderRadius: 3,
        backgroundColor: LINE,
        overflow: "hidden",
    },
    fill: { height: "100%", backgroundColor: BRAND, borderRadius: 3 },

    chipIcon: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: "#E8F0FE",
        alignItems: "center",
        justifyContent: "center",
    },
    chipTitle: { fontSize: 13, fontWeight: "600", color: INK },
    chipDetail: { fontSize: 11, color: MUTED, marginTop: 1 },
});