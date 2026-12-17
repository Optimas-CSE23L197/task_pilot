import { useState, useEffect, useMemo, useRef } from "react";
import {
    Modal, View, Text, StyleSheet, Pressable, ScrollView, TextInput,
    KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator, Alert, TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    X, Send, MessageSquare, ChevronDown, Clock, Play, Pause, Square,
    CheckCircle2, Paperclip, Mic, UserPlus, UserCheck,
    ArrowRight, RefreshCw, Users, Images, Hash, Calendar, Timer,
    AlertTriangle, ShieldCheck,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { Radius, Spacing } from "../../constants/theme";
import { Colors } from "../../constants/colors";
import { writeComplaintLog, TIMESPAN } from "../../service/taskTrackingService";
import { getSessionCredentials } from "../../service/api";
import ReasonDialog from "../common/ReasonDialog";
import ConfirmDialog from "../common/ConfirmDialog";
import StatusDropdown from "../common/StatusDropdown";

import useChatMedia from "../../hooks/useChatMedia";
import MediaMessage from "../chat/MediaMessage";
import PendingMediaBar from "../chat/PendingMediaBar";
import { getLogMedia, getLogIntno } from "../../utils/chatMedia";
import { uploadCustomFile } from "../../service/google/mediaUpload.service";
import { notifyComplaintEvent } from "../../service/taskNotify";

import {
    STATUS_LABEL, STATUS_TONE,
    fmt, fmtShort, ts, toNum,
} from "../../utils/taskHelpers";

/* ───────── Helpers ───────── */
const AVATAR_COLORS = ["#2563EB", "#7C3AED", "#DB2777", "#EA580C", "#059669", "#0891B2", "#CA8A04"];

const colorFor = (name = "") => {
    let h = 0;
    for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

const initials = (name) => {
    const p = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "?";
    return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

// colour + icon per log type, used for the icon box and type label
const TYPE_STYLE = {
    Assign: { color: "#7C3AED", bg: "#F3E8FF", Icon: UserPlus },
    "Status Change": { color: "#2563EB", bg: "#E8F0FE", Icon: RefreshCw },
    Timespan: { color: "#D97706", bg: "#FEF3C7", Icon: Clock },
    Chat: { color: Colors.primary, bg: Colors.primarySoft, Icon: MessageSquare },
};
const DEFAULT_TYPE_STYLE = { color: Colors.textSecondary, bg: Colors.background, Icon: CheckCircle2 };

const GENERIC_ASSIGN_TEXT = /^(task|complaint)\s+assignment$/i;

/* ───────── Small Pieces ───────── */
function Avatar({ name, size = 40 }) {
    const color = colorFor(name);
    return (
        <View style={{
            width: size, height: size, borderRadius: size / 2,
            backgroundColor: color + "22", borderWidth: 2, borderColor: color,
            alignItems: "center", justifyContent: "center",
        }}>
            <Text style={{ color, fontWeight: "800", fontSize: size * 0.36 }}>{initials(name)}</Text>
        </View>
    );
}

function Stat({ icon: Icon, label, value, isLast }) {
    return (
        <View style={[styles.stat, !isLast && styles.statDivider]}>
            <View style={styles.rowIcon}>
                <Icon size={16} color={Colors.primary} />
            </View>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
        </View>
    );
}

// Profile-style row: icon box, label on top, value below
function InfoRow({ icon: Icon, label, value, isLast }) {
    const empty = !value || value === "—";
    return (
        <View style={[styles.row, isLast && styles.rowLast]}>
            <View style={styles.rowIcon}>
                <Icon size={16} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{label}</Text>
                <Text style={[styles.rowValue, empty && styles.rowValueMuted]}>{empty ? "—" : value}</Text>
            </View>
        </View>
    );
}

function Section({ title, right, children, style }) {
    return (
        <View style={[styles.section, style]}>
            {title ? (
                <View style={styles.sectionHead}>
                    <Text style={styles.sectionTitle}>{title}</Text>
                    {right}
                </View>
            ) : null}
            {children}
        </View>
    );
}

function Meta({ icon: Icon, text }) {
    if (!text) return null;
    return (
        <View style={styles.metaChip}>
            <Icon size={11} color={Colors.textSecondary} />
            <Text style={styles.metaText}>{text}</Text>
        </View>
    );
}

function Person({ label, name, align = "left" }) {
    const right = align === "right";
    return (
        <View style={[styles.person, right && { alignItems: "flex-end" }]}>
            <Text style={styles.rowLabel}>{label}</Text>
            <View style={[styles.personRow, right && { flexDirection: "row-reverse" }]}>
                <Avatar name={name} size={38} />
                <Text
                    style={[styles.personName, right && { textAlign: "right" }]}
                    numberOfLines={2}
                >
                    {name}
                </Text>
            </View>
        </View>
    );
}

// Who assigned it → who it is assigned to
function AssignmentCard({ assignee, assigner, at }) {
    if (!assignee) {
        return (
            <View style={[styles.card, styles.assignEmpty]}>
                <View style={styles.rowIcon}>
                    <Users size={16} color={Colors.primary} />
                </View>
                <Text style={styles.assignEmptyText}>Not assigned to anyone yet</Text>
            </View>
        );
    }
    return (
        <View style={[styles.card, styles.assignCard]}>
            <View style={styles.assignBody}>
                {assigner ? <Person label="Assigned by" name={assigner} /> : <View style={{ flex: 1 }} />}
                <View style={styles.assignArrow}>
                    <ArrowRight size={16} color="#fff" />
                </View>
                <Person label="Assigned to" name={assignee} align="right" />
            </View>
            {!!at && (
                <View style={styles.assignFoot}>
                    <UserCheck size={12} color={Colors.textSecondary} />
                    <Text style={styles.assignWhen}>{fmt(at)}</Text>
                </View>
            )}
        </View>
    );
}

function ActivityCard({ log, isOptimistic, onViewAttachments }) {
    const isAssign = log.type === "Assign";
    const isChat = log.type === "Chat";                    // ⬅️ NEW
    const who = log.user ?? log.actorName ?? "You";
    const hasTotal = log.totalTime !== undefined && log.totalTime !== "" && log.totalTime !== null;
    const hasMeta = log.start || log.pause || log.end || hasTotal;
    const st = TYPE_STYLE[log.type] || DEFAULT_TYPE_STYLE;
    const TypeIcon = st.Icon;
    const media = getLogMedia(log);

    // Only chat logs can carry attachments
    const canViewAttachments = isChat && !!onViewAttachments;   // ⬅️ NEW

    return (
        <View style={[styles.actCard, isOptimistic && { opacity: 0.6 }]}>
            <View style={styles.actHead}>
                <View style={[styles.rowIcon, { backgroundColor: st.bg }]}>
                    <TypeIcon size={16} color={st.color} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.actType, { color: st.color }]}>{log.type || "System"}</Text>
                    <Text style={styles.rowLabel}>{isOptimistic ? "Sending…" : fmt(log.createdAt)}</Text>
                </View>
            </View>

            <View style={styles.actBody}>
                {/* Who did it */}
                <View style={styles.actorRow}>
                    <Avatar name={who} size={24} />
                    <Text style={styles.actWho} numberOfLines={1}>{who}</Text>
                </View>

                {/* Assign rows: show the assignee clearly */}
                {isAssign && !!log.assignedTo && (
                    <View style={styles.assignPill}>
                        <Text style={styles.assignPillLabel}>Assigned to</Text>
                        <Avatar name={log.assignedTo} size={20} />
                        <Text style={styles.assignPillName} numberOfLines={1}>{log.assignedTo}</Text>
                    </View>
                )}

                {!!log.narration && !(isAssign && GENERIC_ASSIGN_TEXT.test(String(log.narration).trim())) && (
                    <Text style={styles.actNarration}>{log.narration}</Text>
                )}

                {hasMeta && (
                    <View style={styles.metaWrap}>
                        <Meta icon={Play} text={log.start && `Start ${fmtShort(log.start)}`} />
                        <Meta icon={Pause} text={log.pause && `Pause ${fmtShort(log.pause)}`} />
                        <Meta icon={Square} text={log.end && `End ${fmtShort(log.end)}`} />
                        <Meta icon={Clock} text={hasTotal ? `${log.totalTime} min` : ""} />
                    </View>
                )}

                {/* Photo / video / voice note / document stored in Google Drive */}
                {!!media && <MediaMessage media={media} />}

                {canViewAttachments && (                       // ⬅️ CHANGED (was !!onViewAttachments)
                    <Pressable
                        onPress={() => onViewAttachments(log)}
                        style={({ pressed }) => [styles.mediaBtn, pressed && { opacity: 0.7 }]}
                    >
                        <Images size={16} color={Colors.primary} />
                        <Text style={styles.mediaBtnText}>View Attachments</Text>
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const eventOf = (p) => {
    if (p.action === "Timespan") return p.lspc === TIMESPAN.START ? "start" : "pause";
    if (p.action === "Verify and Close") return "verify";
    if (p.action === "Status Change") return p.lstatus === "4. Completed" ? "end" : "status";
    return null;
};

/* ───────── Main Component ───────── */
export default function ComplaintTrackModal({
    visible,
    onClose,
    complaint,
    onUpdated,
    loading = false,
    error = null,
}) {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const [remark, setRemark] = useState("");
    const [pickerOpen, setPickerOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState("");

    const [dialogVisible, setDialogVisible] = useState(false);
    const [dialogConfig, setDialogConfig] = useState({ title: "", type: null, status: null });
    const [startConfirmVisible, setStartConfirmVisible] = useState(false);
    const [optimisticLogs, setOptimisticLogs] = useState([]);

    const failedUpload = useRef(null);

    // null = idle | "saving" | "uploading"
    const [sendStage, setSendStage] = useState(null);
    const [uploadPct, setUploadPct] = useState(0);

    // ROLE LOGIC: the person who assigned / raised it can verify & close
    const { userCd } = getSessionCredentials();
    const isAssigner =
        String(complaint?.assignedBy ?? complaint?.assignedByUserId) === String(userCd) ||
        !!complaint?.isCreator;

    const intno = complaint?.intno ?? complaint?.id;
    const status = complaint?.status || "";
    const tone = STATUS_TONE[status] || STATUS_TONE.Closed;

    // Media (photo / video / voice note / document) -> central Google Drive
    const mediaContext = useMemo(() => ({
        compcd: getSessionCredentials().compCd,
        type: "C",
        intno,
        title: String(complaint?.description || complaint?.title || "").slice(0, 100),
    }), [intno, complaint?.description, complaint?.title]);

    const media = useChatMedia({ context: mediaContext, onError: setActionError });

    // States
    const isCompleted = status === "4. Completed" || status === "Completed";
    const isClosed = status === "5. Verified and Closed" || status === "Closed" || status === "7. Cancelled";
    const isFinished = isCompleted || isClosed;

    useEffect(() => {
        if (visible) {
            setRemark(""); setPickerOpen(false); setBusy(false); setActionError("");
            setDialogVisible(false); setStartConfirmVisible(false); setOptimisticLogs([]);
            media.reset();
        }
    }, [visible, intno]);

    useEffect(() => {
        if (!loading) setOptimisticLogs([]);
    }, [loading, complaint?.timeline]);

    // Current assignment = latest "Assign" row in the follow-up log
    const assignment = useMemo(() => {
        const list = (complaint?.timeline || []).filter((t) => t.type === "Assign" && t.assignedTo);
        const latest = [...list].sort(
            (a, b) => (ts(b.createdAt) - ts(a.createdAt)) || (Number(b.id) - Number(a.id))
        )[0];
        return {
            assignee: latest?.assignedTo ?? complaint?.assignedToName ?? null,
            assigner: latest?.user ?? complaint?.assignedByName ?? complaint?.createdByName ?? null,
            at: latest?.createdAt ?? null,
        };
    }, [complaint?.timeline, complaint?.assignedToName, complaint?.assignedByName, complaint?.createdByName]);

    // Is work currently running? (S = Start, P = Pause)
    const isRunning = useMemo(() => {
        if (!complaint?.timeline || complaint.timeline.length === 0) return false;
        const latestTimespan = complaint.timeline
            .filter((t) => t.type === "Timespan" || t.lspc)
            .sort((a, b) => ts(b.createdAt) - ts(a.createdAt))[0];
        return latestTimespan?.lspc === "S" || latestTimespan?.narration?.includes("Start");
    }, [complaint?.timeline]);

    const estimated = toNum(complaint?.estimatedMinutes);
    const total = toNum(complaint?.totalMinutes ?? complaint?.totalMinutesTaken);
    const diff = complaint?.differenceMinutes != null ? toNum(complaint.differenceMinutes) : Math.max(0, estimated - total);

    const logs = useMemo(() => {
        const a = (complaint?.timeline || []).map((t) => ({ ...t, key: `t-${t.id}` }));
        const b = (complaint?.remarks || []).map((r) => ({
            id: `r-${r.id}`, type: "Chat", createdAt: r.createdAt,
            user: r.authorName, narration: r.text, key: `r-${r.id}`,
        }));
        return [...optimisticLogs, ...a, ...b].sort((x, y) => ts(y.createdAt) - ts(x.createdAt));
    }, [complaint?.timeline, complaint?.remarks, optimisticLogs]);

    const statusLabel = (id) => STATUS_LABEL[id] || id;

    // ─── API actions (dashboard.php updcomplaintlog=...) ───
    const postLog = async (payload, optimisticLog = null) => {
        if (!intno) { setActionError("Complaint id is missing."); return false; }
        if (optimisticLog) {
            setOptimisticLogs((prev) => [{ ...optimisticLog, key: `opt-${Date.now()}`, createdAt: new Date().toISOString() }, ...prev]);
        }
        const { compCd, userCd } = getSessionCredentials();
        setBusy(true); setActionError("");
        try {
            const res = await writeComplaintLog({ compcd: compCd, usercd: userCd, complaintintno: intno, ...payload });
            if (!res.success) {
                setActionError(res.error || "Action failed.");
                setOptimisticLogs([]);
                return false;
            }
            onUpdated?.();

            const ev = eventOf(payload);
            if (ev) {
                notifyComplaintEvent({
                    event: ev,
                    task: complaint,
                    actorUsercd: userCd,
                    compcd: compCd,
                    note: payload.lremarks,
                    statusText: ev === "status" ? payload.lstatus?.replace(/^\d+\.\s*/, "") : undefined,
                });
            }

            return true;
        } catch (e) {
            setActionError("Network error.");
            setOptimisticLogs([]);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const executeStartWork = async () => {
        const ok = await postLog({ action: "Timespan", lspc: TIMESPAN.START }, { type: "Timespan", narration: "Work started", lspc: TIMESPAN.START });
        if (ok) setStartConfirmVisible(false);
    };

    const openPauseDialog = () => {
        Keyboard.dismiss(); setDialogConfig({ title: "Pause Complaint", type: "pause", status: null }); setDialogVisible(true);
    };

    const openStatusDialog = (newStatus) => {
        Keyboard.dismiss(); setDialogConfig({ title: `Move to ${statusLabel(newStatus)}`, type: "status", status: newStatus }); setDialogVisible(true);
    };

    // Assignee marks the work as completed
    const openCompleteDialog = () => {
        Keyboard.dismiss(); setDialogConfig({ title: "Complete Complaint", type: "complete", status: "Completed" }); setDialogVisible(true);
    };

    // Assigner verifies and closes (with costs)
    const openVerifyCloseDialog = () => {
        Keyboard.dismiss(); setDialogConfig({ title: "Close Complaint With Remark", type: "verify_close", status: "Closed" }); setDialogVisible(true);
    };

    const handleDialogSubmit = async (reasonText, costs = {}) => {
        const { type, status: targetStatus } = dialogConfig;
        let payload = {};
        let optLog = {};

        if (type === "pause") {
            payload = { action: "Timespan", lspc: TIMESPAN.PAUSE, lremarks: reasonText || "Paused" };
            optLog = { type: "Timespan", narration: reasonText || "Work paused", lspc: TIMESPAN.PAUSE };
        } else if (type === "complete") {
            payload = { action: "Status Change", lstatus: "4. Completed", lremarks: reasonText || "Complaint Completed" };
            optLog = { type: "Status Change", narration: reasonText || "Complaint Completed" };
        } else if (type === "verify_close") {
            payload = {
                action: "Verify and Close",
                lremarks: reasonText || "Verified and Closed",
                ...costs,
            };
            optLog = { type: "Status Change", narration: `Verified and Closed: ${reasonText || ""}` };
        } else {
            payload = { action: "Status Change", lstatus: STATUS_LABEL[targetStatus] ?? targetStatus, lremarks: reasonText || "Status updated" };
            optLog = { type: "Status Change", narration: reasonText || `Moved to ${statusLabel(targetStatus)}` };
        }

        const ok = await postLog(payload, optLog);
        if (ok) setDialogVisible(false);
    };

    // Send a chat message: text, an uploaded Drive file, or both
    const sendRemark = async () => {
        const text = remark.trim();
        const file = media.pending?.file;

        if ((!text && !file) || busy || media.uploading || media.recording) return;
        if (!intno) { setActionError("Complaint id is missing."); return; }

        const { compCd, userCd } = getSessionCredentials();
        const prev = failedUpload.current;
        let logIntno = file && prev?.uri === file.uri ? prev.logIntno : null;

        setBusy(true); setActionError("");
        if (file) { setUploadPct(0); setSendStage(logIntno ? "uploading" : "saving"); }

        try {
            // 1. Log API
            if (!logIntno) {
                const res = await writeComplaintLog({
                    compcd: compCd, usercd: userCd, complaintintno: intno,
                    action: "Chat", lnarration: text || file?.name,
                });

                if (!res?.success) { setActionError(res?.error || "Action failed."); return; }
                setRemark("");
                onUpdated?.();
                notifyComplaintEvent({
                    event: "chat",
                    task: complaint,
                    actorUsercd: userCd,
                    compcd: compCd,
                    note: text || file?.name,
                });
                if (!file) return;

                logIntno = getLogIntno(res);
                if (!logIntno) {
                    setActionError("Message saved, but no log number was returned.");
                    return;
                }
                failedUpload.current = { uri: file.uri, logIntno };
            }

            // 2. Drive API
            setSendStage("uploading");
            await uploadCustomFile({
                context: { ...mediaContext, logIntno },
                uri: file.uri,
                fileName: file.name,
                mimeType: file.mimeType,
                onProgress: (p) => { setUploadPct(p); media.showProgress(p); },
            });
            failedUpload.current = null;
            media.clearPending();
        } catch (e) {
            setActionError(e?.message || "Upload failed. Press send to retry.");
        } finally {
            media.showProgress(null);
            setSendStage(null);
            setBusy(false);
        }
    };

    const close = () => {
        if (sendStage) return;
        Keyboard.dismiss();
        media.discard();
        onClose?.();
    };

    const openPhotos = (log) => {
        const logintno = String(log?.id ?? "").replace(/\D/g, ""); // "r-233" -> "233"
        close();
        router.push({ pathname: "/media", params: { type: "C", intno, ...(logintno ? { logintno } : {}) } });
    };

    const readOnly = (isCompleted && !isAssigner) || isClosed;

    const canSend =
        (!!remark.trim() || !!media.pending) &&
        !busy && !media.uploading && !media.recording &&
        !(isCompleted && !isAssigner);

    const attachDisabled = readOnly || busy || media.uploading || media.recording || !!media.pending;
    const micDisabled = readOnly || busy || media.uploading || (!!media.pending && !media.recording);

    const openAttach = () => {
        Keyboard.dismiss();
        Alert.alert("Attach", "Choose what to attach", [
            { text: "Photo / Video", onPress: media.pickPhotoOrVideo },
            { text: "Document", onPress: media.pickDocument },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const shownError = actionError || error;
    const canChangeStatus = !isClosed && (!isCompleted || isAssigner);
    const showWorkButtons = !isClosed || (isCompleted && isAssigner);

    return (
        <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={() => (pickerOpen ? setPickerOpen(false) : close())}>
            <View style={styles.root}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>

                    <ScrollView
                        style={styles.flex}
                        contentContainerStyle={{ paddingBottom: Spacing.xl }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Hero */}
                        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
                            <View pointerEvents="none" style={styles.heroCircleA} />
                            <View pointerEvents="none" style={styles.heroCircleB} />
                            <View pointerEvents="none" style={styles.heroCircleC} />
                            <View pointerEvents="none" style={styles.heroGloss} />

                            <View style={styles.heroTopBar}>
                                <View style={styles.heroBusy}>
                                    {(loading || busy) ? <ActivityIndicator size="small" color="#fff" /> : null}
                                </View>
                                <TouchableOpacity
                                    onPress={close}
                                    hitSlop={10}
                                    style={styles.glassBtn}
                                    activeOpacity={0.8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Close"
                                >
                                    <X size={20} color="#fff" />
                                </TouchableOpacity>
                            </View>

                            <View style={styles.heroChips}>
                                <View style={styles.idPill}>
                                    <Hash size={12} color="#fff" />
                                    <Text style={styles.idPillText}>
                                        Complaint {complaint?.complaintNo || complaint?.id || ""}
                                    </Text>
                                </View>
                                {isRunning && !isFinished ? (
                                    <View style={[styles.chip, styles.chipLive]}>
                                        <View style={styles.liveDot} />
                                        <Text style={styles.chipText}>Running</Text>
                                    </View>
                                ) : null}
                            </View>

                            <Text style={styles.heroTitle}>Complaint follow-up</Text>
                            <Text style={styles.heroDesc} numberOfLines={4}>
                                {complaint?.description || complaint?.title || "No description"}
                            </Text>
                        </View>

                        {/* Time stats (overlaps hero) */}
                        <View style={[styles.section, { marginTop: -28 }]}>
                            <View style={[styles.card, styles.statsCard]}>
                                <Stat icon={Timer} label="Estimated min" value={estimated} />
                                <Stat icon={Clock} label="Taken min" value={total} />
                                <Stat icon={RefreshCw} label="Difference min" value={diff} isLast />
                            </View>
                        </View>

                        {!!shownError && (
                            <View style={styles.section}>
                                <View style={styles.errorCard}>
                                    <AlertTriangle size={18} color={Colors.danger} />
                                    <Text style={styles.errorText}>{shownError}</Text>
                                </View>
                            </View>
                        )}

                        {/* Status + work actions */}
                        <Section title="Status">
                            <View style={styles.card}>
                                <Pressable
                                    style={[styles.row, !showWorkButtons && styles.rowLast]}
                                    onPress={() => { Keyboard.dismiss(); setPickerOpen(true); }}
                                    disabled={busy || isFinished || isClosed || (isCompleted && !isAssigner)}
                                >
                                    <View style={styles.rowIcon}>
                                        <ShieldCheck size={16} color={Colors.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.rowLabel}>Current status</Text>
                                        <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
                                            <View style={[styles.statusDot, { backgroundColor: tone.fg }]} />
                                            <Text style={[styles.statusText, { color: tone.fg }]}>
                                                {statusLabel(status) || "Set status"}
                                            </Text>
                                        </View>
                                    </View>
                                    {canChangeStatus && !isFinished && (
                                        <View style={styles.statusAction}>
                                            <Text style={styles.statusActionText}>Change</Text>
                                            <ChevronDown size={16} color={Colors.primary} />
                                        </View>
                                    )}
                                </Pressable>

                                {showWorkButtons && (
                                    <View style={styles.workRow}>
                                        {!isClosed && (
                                            <>
                                                <Pressable
                                                    onPress={() => setStartConfirmVisible(true)}
                                                    disabled={busy || isFinished || isRunning}
                                                    style={[styles.workBtn, { backgroundColor: "#16A34A" }, (busy || isFinished || isRunning) && styles.workBtnOff]}
                                                >
                                                    <Play size={15} color="#fff" />
                                                    <Text style={styles.workText}>Start</Text>
                                                </Pressable>

                                                <Pressable
                                                    onPress={openPauseDialog}
                                                    disabled={busy || isFinished || !isRunning}
                                                    style={[styles.workBtn, { backgroundColor: "#F59E0B" }, (busy || isFinished || !isRunning) && styles.workBtnOff]}
                                                >
                                                    <Pause size={15} color="#fff" />
                                                    <Text style={styles.workText}>Pause</Text>
                                                </Pressable>

                                                <Pressable
                                                    onPress={openCompleteDialog}
                                                    disabled={busy || isFinished}
                                                    style={[styles.workBtn, { backgroundColor: Colors.primary }, (busy || isFinished) && styles.workBtnOff]}
                                                >
                                                    <CheckCircle2 size={15} color="#fff" />
                                                    <Text style={styles.workText}>Complete</Text>
                                                </Pressable>
                                            </>
                                        )}

                                        {isCompleted && isAssigner && (
                                            <Pressable
                                                onPress={openVerifyCloseDialog}
                                                disabled={busy}
                                                style={[styles.workBtn, { backgroundColor: Colors.text }, busy && styles.workBtnOff]}
                                            >
                                                <CheckCircle2 size={15} color="#fff" />
                                                <Text style={styles.workText}>Verify & Close</Text>
                                            </Pressable>
                                        )}
                                    </View>
                                )}
                            </View>
                        </Section>

                        {/* WHO ASSIGNED → WHO IS ASSIGNED */}
                        <Section title="Assignment">
                            <AssignmentCard
                                assignee={assignment.assignee}
                                assigner={assignment.assigner}
                                at={assignment.at}
                            />
                        </Section>

                        <Section title="Timeline">
                            <View style={styles.card}>
                                <InfoRow icon={Calendar} label="Scheduled" value={fmt(complaint?.scheduledAt)} />
                                <InfoRow icon={Play} label="Started" value={fmt(complaint?.startedAt)} />
                                <InfoRow icon={CheckCircle2} label="Completed" value={fmt(complaint?.completedAt)} isLast />
                            </View>
                        </Section>

                        <Section
                            title="Activity"
                            right={logs.length > 0 ? <Text style={styles.sectionCount}>{logs.length}</Text> : null}
                        >
                            {loading && logs.length === 0 ? (
                                <View style={[styles.card, styles.emptyCard]}>
                                    <ActivityIndicator color={Colors.primary} />
                                    <Text style={styles.emptyText}>Loading activity…</Text>
                                </View>
                            ) : logs.length === 0 ? (
                                <View style={[styles.card, styles.emptyCard]}>
                                    <View style={[styles.rowIcon, styles.emptyIcon]}>
                                        <MessageSquare size={20} color={Colors.primary} />
                                    </View>
                                    <Text style={styles.emptyTitle}>No activity yet</Text>
                                    <Text style={styles.emptyText}>Start work or send a message to log progress.</Text>
                                </View>
                            ) : (
                                <View style={styles.timelineWrap}>
                                    {logs.map((l) => (
                                        <ActivityCard
                                            key={l.key}
                                            log={l}
                                            isOptimistic={l.key.startsWith("opt-")}
                                            onViewAttachments={l.type === "Chat" ? openPhotos : undefined}
                                        />
                                    ))}
                                </View>
                            )}
                        </Section>
                    </ScrollView>

                    {/* Recording / uploading / file ready to send */}
                    <PendingMediaBar media={media} />

                    {/* INPUT (read-only for the assignee once completed) */}
                    <View style={[styles.inputWrap, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
                        <Pressable style={styles.iconBtn} onPress={openAttach} disabled={attachDisabled}>
                            <Paperclip size={20} color={attachDisabled ? Colors.border : Colors.primary} />
                        </Pressable>

                        <TextInput
                            style={styles.input}
                            value={remark}
                            onChangeText={setRemark}
                            placeholder={isCompleted && !isAssigner ? "Complaint completed. Read-only." : "Write a message…"}
                            placeholderTextColor={Colors.textSecondary}
                            editable={!readOnly && !media.recording}
                            returnKeyType="send"
                            onSubmitEditing={sendRemark}
                        />

                        <Pressable
                            style={[styles.iconBtn, media.recording && { backgroundColor: Colors.dangerSoft }]}
                            onPress={media.recording ? media.stopRecording : media.startRecording}
                            disabled={micDisabled}
                        >
                            <Mic size={20} color={media.recording ? Colors.danger : micDisabled ? Colors.border : Colors.primary} />
                        </Pressable>

                        <Pressable onPress={sendRemark} disabled={!canSend} style={[styles.sendBtn, !canSend && { opacity: 0.4 }]}>
                            <Send size={18} color="#fff" />
                        </Pressable>
                    </View>
                </KeyboardAvoidingView>

                {!!sendStage && (
                    <View style={styles.sendOverlay} pointerEvents="auto">
                        <View style={styles.sendBox}>
                            <ActivityIndicator size="large" color={Colors.primary} />
                            <Text style={styles.sendTitle}>
                                {sendStage === "saving" ? "Saving message…" : "Uploading file…"}
                            </Text>
                            {sendStage === "uploading" && (
                                <>
                                    <View style={styles.sendTrack}>
                                        <View style={[styles.sendFill, { width: `${Math.max(uploadPct, 3)}%` }]} />
                                    </View>
                                    <Text style={styles.sendPct}>{uploadPct}%</Text>
                                </>
                            )}
                            <Text style={styles.sendHint}>Please wait, don't close this screen</Text>
                        </View>
                    </View>
                )}

                <StatusDropdown
                    visible={pickerOpen}
                    currentStatus={status}
                    onClose={() => setPickerOpen(false)}
                    onSelect={(v) => { if (v && v !== status) openStatusDialog(v); }}
                />

                <ConfirmDialog
                    visible={startConfirmVisible}
                    title="Start Work"
                    message="Are you ready to start working on this complaint?"
                    confirmText="Yes, Start"
                    onConfirm={executeStartWork}
                    onCancel={() => setStartConfirmVisible(false)}
                    loading={busy}
                />

                <ReasonDialog
                    visible={dialogVisible}
                    title={dialogConfig.title}
                    placeholder={dialogConfig.type === "verify_close" ? "Verified remarks..." : "Enter a remark (optional)..."}
                    isRequired={false}
                    showCosts={dialogConfig.type === "verify_close"}
                    onClose={() => setDialogVisible(false)}
                    onSubmit={handleDialogSubmit}
                    loading={busy}
                />
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    flex: { flex: 1 },

    /* Hero */
    hero: {
        alignItems: "center",
        backgroundColor: Colors.primary,
        borderBottomLeftRadius: 34,
        borderBottomRightRadius: 34,
        paddingHorizontal: Spacing.lg,
        paddingBottom: 56,
        overflow: "hidden",
    },
    heroCircleA: {
        position: "absolute", top: -90, right: -70,
        width: 260, height: 260, borderRadius: 130,
        backgroundColor: "rgba(255,255,255,0.10)",
    },
    heroCircleB: {
        position: "absolute", top: 120, left: -90,
        width: 200, height: 200, borderRadius: 100,
        backgroundColor: Colors.primaryDark, opacity: 0.35,
    },
    heroCircleC: {
        position: "absolute", bottom: -60, right: 30,
        width: 150, height: 150, borderRadius: 75,
        backgroundColor: "rgba(255,180,0,0.22)",
    },
    heroGloss: {
        position: "absolute", top: 0, left: 0, right: 0, height: "45%",
        backgroundColor: "rgba(255,255,255,0.06)",
        borderBottomLeftRadius: 200, borderBottomRightRadius: 200,
    },
    heroTopBar: {
        alignSelf: "stretch",
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        marginBottom: 14,
    },
    heroBusy: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    glassBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.18)",
        borderWidth: 1, borderColor: "rgba(255,255,255,0.35)",
    },
    heroChips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
    idPill: {
        flexDirection: "row", alignItems: "center", gap: 4,
        paddingHorizontal: 12, paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.18)",
        borderWidth: 1, borderColor: "rgba(255,255,255,0.35)",
    },
    idPillText: { fontSize: 12, fontWeight: "800", color: "#fff", letterSpacing: 0.3 },
    chip: {
        flexDirection: "row", alignItems: "center", gap: 6,
        paddingHorizontal: 12, paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.10)",
    },
    chipLive: { backgroundColor: "rgba(22,163,74,0.55)" },
    liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" },
    chipText: { fontSize: 12, fontWeight: "700", color: "#fff" },
    heroTitle: {
        marginTop: 14,
        fontSize: 26, lineHeight: 32, fontWeight: "800",
        letterSpacing: -0.4, color: "#fff", textAlign: "center",
    },
    heroDesc: {
        marginTop: 6,
        fontSize: 13, lineHeight: 19, fontWeight: "500",
        color: "rgba(255,255,255,0.85)", textAlign: "center",
    },

    /* Sections */
    section: { paddingHorizontal: Spacing.lg, marginTop: Spacing.lg },
    sectionHead: {
        flexDirection: "row", alignItems: "center", gap: 8,
        marginBottom: Spacing.sm, marginLeft: 4,
    },
    sectionTitle: {
        fontSize: 12, fontWeight: "800",
        color: Colors.textSecondary,
        textTransform: "uppercase", letterSpacing: 0.8,
    },
    sectionCount: {
        fontSize: 11, fontWeight: "800", color: Colors.primary,
        backgroundColor: Colors.primarySoft, borderRadius: 999,
        paddingHorizontal: 8, paddingVertical: 1, overflow: "hidden",
    },
    card: {
        backgroundColor: Colors.card,
        borderRadius: Radius.lg,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: Spacing.md,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing.md,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIcon: {
        width: 34, height: 34, borderRadius: 10,
        backgroundColor: Colors.primarySoft,
        alignItems: "center", justifyContent: "center",
    },
    rowLabel: { fontSize: 11, color: Colors.textSecondary },
    rowValue: { fontSize: 14, color: Colors.text, fontWeight: "600", marginTop: 1 },
    rowValueMuted: { color: Colors.textSecondary, fontWeight: "500", fontStyle: "italic" },

    /* Stats */
    statsCard: { flexDirection: "row", paddingHorizontal: 0 },
    stat: { flex: 1, alignItems: "center", paddingVertical: Spacing.md, paddingHorizontal: 4, gap: 6 },
    statDivider: { borderRightWidth: 1, borderRightColor: Colors.border },
    statValue: { fontSize: 20, fontWeight: "800", color: Colors.text },
    statLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: -4, textAlign: "center" },

    /* Error */
    errorCard: {
        flexDirection: "row", alignItems: "center", gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: Radius.lg,
        backgroundColor: Colors.dangerSoft,
        borderWidth: 1, borderColor: Colors.danger + "30",
    },
    errorText: { flex: 1, fontSize: 13, color: Colors.danger, fontWeight: "600" },

    /* Status */
    statusPill: {
        flexDirection: "row", alignItems: "center", gap: 7, alignSelf: "flex-start",
        paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, marginTop: 4,
    },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusText: { fontSize: 13, fontWeight: "700" },
    statusAction: { flexDirection: "row", alignItems: "center", gap: 2 },
    statusActionText: { fontSize: 13, fontWeight: "700", color: Colors.primary },

    /* Work buttons */
    workRow: { flexDirection: "row", gap: 8, paddingVertical: Spacing.md, flexWrap: "wrap" },
    workBtn: {
        flex: 1, minWidth: 90, height: 46, borderRadius: Radius.lg,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    },
    workBtnOff: { opacity: 0.35 },
    workText: { color: "#fff", fontSize: 13, fontWeight: "800" },

    /* Assignment */
    assignCard: { paddingVertical: Spacing.md },
    assignBody: { flexDirection: "row", alignItems: "center", gap: 8 },
    assignArrow: {
        width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary,
        alignItems: "center", justifyContent: "center",
    },
    assignFoot: {
        flexDirection: "row", alignItems: "center", gap: 6,
        marginTop: Spacing.md, paddingTop: Spacing.sm,
        borderTopWidth: 1, borderTopColor: Colors.border,
    },
    assignWhen: { fontSize: 11, color: Colors.textSecondary },
    person: { flex: 1 },
    personRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
    personName: { flex: 1, fontSize: 14, fontWeight: "700", color: Colors.text },
    assignEmpty: { flexDirection: "row", alignItems: "center", gap: Spacing.md, paddingVertical: Spacing.md },
    assignEmptyText: { fontSize: 13, color: Colors.textSecondary, fontWeight: "600" },

    /* Activity */
    timelineWrap: { gap: 10 },
    actCard: {
        backgroundColor: Colors.card,
        borderRadius: Radius.lg,
        borderWidth: 1,
        borderColor: Colors.border,
        overflow: "hidden",
    },
    actHead: {
        flexDirection: "row", alignItems: "center", gap: Spacing.md,
        paddingHorizontal: Spacing.md, paddingVertical: 10,
        borderBottomWidth: 1, borderBottomColor: Colors.border,
    },
    actType: { fontSize: 13, fontWeight: "800" },
    actBody: { paddingHorizontal: Spacing.md, paddingTop: 10, paddingBottom: Spacing.md },
    actorRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    actWho: { fontSize: 13, fontWeight: "700", color: Colors.text, flex: 1 },
    assignPill: {
        flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
        backgroundColor: "#F3E8FF", borderRadius: 999,
        paddingVertical: 4, paddingLeft: 10, paddingRight: 6, marginBottom: 8,
    },
    assignPillLabel: { fontSize: 11, color: "#7C3AED", fontWeight: "600" },
    assignPillName: { fontSize: 12, fontWeight: "800", color: "#5B21B6", maxWidth: 180 },
    actNarration: { fontSize: 14, lineHeight: 20, color: Colors.text },
    metaWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
    metaChip: {
        flexDirection: "row", alignItems: "center", gap: 4,
        backgroundColor: Colors.background, borderRadius: 999,
        paddingHorizontal: 8, paddingVertical: 3,
        borderWidth: 1, borderColor: Colors.border,
    },
    metaText: { fontSize: 11, color: Colors.textSecondary, fontWeight: "600" },
    mediaBtn: {
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
        marginTop: 12, height: 40, borderRadius: Radius.lg,
        backgroundColor: Colors.primarySoft,
        borderWidth: 1, borderColor: Colors.primary + "30",
    },
    mediaBtnText: { fontSize: 13, fontWeight: "700", color: Colors.primary },

    /* Empty / loading */
    emptyCard: { alignItems: "center", paddingVertical: Spacing.xl, gap: 6 },
    emptyIcon: { width: 48, height: 48, borderRadius: 14 },
    emptyTitle: { marginTop: Spacing.sm, fontSize: 15, fontWeight: "700", color: Colors.text },
    emptyText: { fontSize: 12, lineHeight: 18, color: Colors.textSecondary, textAlign: "center" },

    /* Input */
    inputWrap: {
        flexDirection: "row", alignItems: "center", gap: 6,
        paddingTop: 10, paddingHorizontal: Spacing.md,
        backgroundColor: Colors.card,
        borderTopWidth: 1, borderTopColor: Colors.border,
    },
    iconBtn: {
        width: 38, height: 38, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
        backgroundColor: Colors.primarySoft,
    },
    input: {
        flex: 1, height: 42, paddingHorizontal: 14,
        borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.lg,
        backgroundColor: Colors.background, fontSize: 14, color: Colors.text,
    },
    sendBtn: {
        width: 42, height: 42, borderRadius: 12,
        backgroundColor: Colors.primary,
        alignItems: "center", justifyContent: "center",
    },

    /* Upload overlay */
    sendOverlay: {
        position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50,
        backgroundColor: "rgba(15,23,42,0.55)", alignItems: "center", justifyContent: "center",
    },
    sendBox: {
        width: 260, backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 20,
        alignItems: "center", gap: 10,
        borderWidth: 1, borderColor: Colors.border,
    },
    sendTitle: { fontSize: 15, fontWeight: "700", color: Colors.text, marginTop: 4 },
    sendTrack: { width: "100%", height: 8, borderRadius: 4, backgroundColor: Colors.background, overflow: "hidden" },
    sendFill: { height: 8, borderRadius: 4, backgroundColor: Colors.primary },
    sendPct: { fontSize: 13, fontWeight: "700", color: Colors.textSecondary },
    sendHint: { fontSize: 11, color: Colors.textSecondary, textAlign: "center" },
});