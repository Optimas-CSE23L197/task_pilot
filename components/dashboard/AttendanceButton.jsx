import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from "react-native";
import { Fingerprint, Check } from "lucide-react-native";
import { Colors } from "../../constants/colors";
import { Radius, Shadow, Spacing } from "../../constants/theme";
import useTodayAttendance from "../../hooks/useTodayAttendance";

export default function AttendanceButton({ onPress }) {
    const { ready, punchedIn, punchedOut, complete } = useTodayAttendance();

    const active = punchedIn && !punchedOut;
    const disabled = !ready || complete;

    const bg = complete
        ? Colors.successSoft
        : active
            ? Colors.warningSoft
            : Colors.card;

    const fg = complete
        ? Colors.success
        : active
            ? Colors.warning
            : Colors.primary;

    return (
        <TouchableOpacity
            onPress={disabled ? undefined : onPress}
            disabled={disabled}
            activeOpacity={0.8}
            style={[
                styles.btn,
                Shadow.sm,
                { backgroundColor: bg, borderColor: fg + "30" },
            ]}
        >
            {!ready ? (
                <ActivityIndicator size="small" color={fg} />
            ) : complete ? (
                <Check size={14} color={fg} />
            ) : (
                <Fingerprint size={14} color={fg} />
            )}

            <Text style={[styles.label, { color: fg }]}>
                {!ready ? "Loading" : complete ? "Marked" : active ? "Out" : "Mark"}
            </Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    btn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: Spacing.md,
        height: 36,
        borderRadius: Radius.pill,
        borderWidth: 1,
    },
    label: {
        fontSize: 12,
        fontWeight: "700",
    },
});