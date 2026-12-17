// app/media.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator, Alert, Image, Modal, Pressable, RefreshControl, SectionList,
    StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft, Images, Image as ImageIcon, Video, Music, FileText, File, Sheet,
    Presentation, Archive, ScrollText, Paperclip, Play, Trash2, X, Hash,
    AlertTriangle, FolderOpen,
} from "lucide-react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import * as FileSystem from "expo-file-system/legacy"; // SDK < 54: "expo-file-system"
import * as Sharing from "expo-sharing";

import { Colors } from "../constants/colors";
import { Radius, Spacing } from "../constants/theme";
import { getTaskFiles } from "../service/google/mediaUpload.service";
import { trashDriveFile } from "../service/google/googleDrive.service";
import { getGoogleAccessToken } from "../service/google/googleAuth.service";
import { getSessionCredentials } from "../service/api";
import { useAuthStore } from "../store/authStore";

const API = "https://www.googleapis.com/drive/v3/files";
const COLS = 3;
const GAP = 4; // padding around each tile
const GOOGLE_APPS = "application/vnd.google-apps.";

// ---------- file type helpers ----------
const kindOf = (mime = "") => {
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("video/")) return "video";
    if (mime.startsWith("audio/")) return "audio";
    if (mime === "application/pdf") return "pdf";
    if (mime.includes("word") || mime === GOOGLE_APPS + "document") return "doc";
    if (mime.includes("sheet") || mime.includes("excel") || mime === "text/csv") return "sheet";
    if (mime.includes("presentation") || mime.includes("powerpoint")) return "slides";
    if (mime.includes("zip") || mime.includes("rar") || mime.includes("compressed")) return "archive";
    if (mime.startsWith("text/")) return "text";
    return "other";
};

const ICONS = {
    image: ImageIcon, video: Video, audio: Music, pdf: FileText, doc: File,
    sheet: Sheet, slides: Presentation, archive: Archive, text: ScrollText,
    other: Paperclip,
};

const isGoogleNative = (mime = "") => mime.startsWith(GOOGLE_APPS) && mime !== GOOGLE_APPS + "folder";

// Google-native files can't use alt=media -> export as PDF
const downloadUrl = (f) =>
    isGoogleNative(f.mimeType)
        ? `${API}/${f.id}/export?mimeType=${encodeURIComponent("application/pdf")}`
        : `${API}/${f.id}?alt=media`;

const safeName = (f) => {
    let n = (f.name || f.id).replace(/[^\w.\- ]+/g, "_");
    if (isGoogleNative(f.mimeType) && !n.toLowerCase().endsWith(".pdf")) n += ".pdf";
    return n;
};

// "Task-16-log-233_photo.jpg" -> "photo.jpg"
const shownName = (n = "") => n.replace(/^(Task|Complaint)-\d+(-log-\d+)?_/, "");

// ---------- video/audio player ----------
function MediaPlayer({ source }) {
    const player = useVideoPlayer(source, (p) => { p.play(); });
    return <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />;
}

// ---------- summary stat (overview card) ----------
function Stat({ icon: Icon, label, value, isLast }) {
    return (
        <View style={[styles.stat, !isLast && styles.statDivider]}>
            <View style={styles.rowIcon}>
                <Icon size={16} color={Colors.primary} />
            </View>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
        </View>
    );
}

// ---------- screen ----------
export default function MediaScreen() {
    const router = useRouter();
    // type: "T" (task) or "C" (complaint), intno: that record's number,
    // logintno: optional, show only the files of that log
    const { type, intno, logintno } = useLocalSearchParams();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const size = (width - Spacing.lg * 2) / COLS;

    // Only the admin can delete (the file goes to the Drive Trash, kept 30 days)
    const user = useAuthStore((s) => s.user);
    const canDelete = user?.usernm === "admin";

    const [items, setItems] = useState([]);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [preview, setPreview] = useState(null); // { file, kind }
    const [busyId, setBusyId] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        setItems([]);
        try {
            const files = await getTaskFiles({
                compcd: getSessionCredentials().compCd,
                type,
                intno,
                logIntno: logintno, // empty = all files of this task/complaint
            });
            setToken(await getGoogleAccessToken());
            setItems(files);
        } catch (e) {
            console.log("media load failed:", e?.stack || e);
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [type, intno, logintno]);

    useEffect(() => { load(); }, [load]);

    // One section, rows of COLS tiles
    const sections = useMemo(() => {
        const rows = [];
        for (let i = 0; i < items.length; i += COLS) {
            rows.push(items.slice(i, i + COLS));
        }
        return rows.length ? [{ data: rows }] : [];
    }, [items]);

    const counts = useMemo(() => {
        let photos = 0, media = 0, docs = 0;
        items.forEach((f) => {
            const k = kindOf(f.mimeType);
            if (k === "image") photos++;
            else if (k === "video" || k === "audio") media++;
            else docs++;
        });
        return { photos, media, docs };
    }, [items]);

    const authHeaders = { Authorization: `Bearer ${token}` };
    const source = (id) => ({ uri: `${API}/${id}?alt=media`, headers: authHeaders });

    // Non-previewable files: download to cache, then open via system sheet
    const openExternally = async (f) => {
        try {
            setBusyId(f.id);
            const tk = await getGoogleAccessToken(); // fresh token for long downloads
            const dest = FileSystem.cacheDirectory + safeName(f);
            const res = await FileSystem.downloadAsync(downloadUrl(f), dest, {
                headers: { Authorization: `Bearer ${tk}` },
            });
            if (res.status !== 200) throw new Error(`Download failed (${res.status})`);
            if (!(await Sharing.isAvailableAsync())) throw new Error("Can't open files on this device");
            await Sharing.shareAsync(res.uri, {
                mimeType: isGoogleNative(f.mimeType) ? "application/pdf" : f.mimeType,
                dialogTitle: shownName(f.name),
            });
        } catch (e) {
            Alert.alert("Couldn't open file", e.message);
        } finally {
            setBusyId(null);
        }
    };

    // Admin: move the file to the Drive Trash (restorable for 30 days)
    const confirmDelete = (f) => {
        if (!canDelete) return;
        Alert.alert(
            "Delete file?",
            `"${shownName(f.name)}" will be removed from the app.\n\nIt stays in the Google Drive Trash for 30 days, where you can restore it.`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setBusyId(f.id);
                            await trashDriveFile(f.id);
                            setItems((prev) => prev.filter((x) => x.id !== f.id));
                            setPreview(null);
                        } catch (e) {
                            Alert.alert("Couldn't delete file", e.message);
                        } finally {
                            setBusyId(null);
                        }
                    },
                },
            ],
        );
    };

    const onOpen = (f) => {
        const kind = kindOf(f.mimeType);
        if (kind === "image" || kind === "video" || kind === "audio") setPreview({ file: f, kind });
        else openExternally(f);
    };

    const renderTile = (f) => {
        const kind = kindOf(f.mimeType);
        const Icon = ICONS[kind];
        const thumb = f.thumbnailLink
            ? { uri: f.thumbnailLink.replace(/=s\d+$/, "=s400") }
            : kind === "image" ? source(f.id) : null;
        const tile = size - GAP * 2;

        return (
            <Pressable
                key={f.id}
                onPress={() => onOpen(f)}
                onLongPress={canDelete ? () => confirmDelete(f) : undefined}
                style={({ pressed }) => [{ padding: GAP, opacity: pressed ? 0.85 : 1 }]}
            >
                <View style={[styles.tile, { width: tile, height: tile }]}>
                    {thumb ? (
                        <Image source={thumb} resizeMethod="resize" style={{ width: tile, height: tile }} />
                    ) : (
                        <View style={styles.tileIcon}>
                            <Icon size={24} color={Colors.primary} />
                        </View>
                    )}

                    {(kind === "video" || kind === "audio") && (
                        <View style={styles.playBadge}>
                            <Play size={16} color="#fff" fill="#fff" />
                        </View>
                    )}

                    {kind !== "image" && !!f.name && (
                        <Text numberOfLines={1} style={styles.tileName}>
                            {shownName(f.name)}
                        </Text>
                    )}

                    {busyId === f.id && (
                        <View style={styles.tileBusy}>
                            <ActivityIndicator color={Colors.primary} />
                        </View>
                    )}
                </View>
            </Pressable>
        );
    };

    const header = (
        <View>
            {/* Hero */}
            <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
                <View pointerEvents="none" style={styles.heroCircleA} />
                <View pointerEvents="none" style={styles.heroCircleB} />
                <View pointerEvents="none" style={styles.heroCircleC} />
                <View pointerEvents="none" style={styles.heroGloss} />

                <View style={styles.heroTopBar}>
                    <TouchableOpacity
                        onPress={() => router.back()}
                        style={styles.glassBtn}
                        hitSlop={10}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Go back"
                    >
                        <ArrowLeft size={18} color="#fff" />
                    </TouchableOpacity>
                </View>

                <View style={styles.heroIconRing}>
                    <View style={styles.heroIcon}>
                        <Images size={30} color={Colors.primary} />
                    </View>
                </View>

                <Text style={styles.heroTitle}>Media</Text>

                <View style={styles.heroChips}>
                    <View style={styles.idPill}>
                        <Hash size={12} color="#fff" />
                        <Text style={styles.idPillText}>
                            {type === "C" ? "Complaint" : "Task"} {intno}
                        </Text>
                    </View>
                    {logintno ? (
                        <View style={styles.chip}>
                            <Text style={styles.chipText}>Log #{logintno}</Text>
                        </View>
                    ) : null}
                </View>
            </View>

            {/* Overview (overlaps hero) */}
            <View style={[styles.section, { marginTop: -28 }]}>
                <View style={[styles.card, styles.statsCard]}>
                    <Stat icon={ImageIcon} label="Photos" value={loading ? "–" : counts.photos} />
                    <Stat icon={Video} label="Video & Audio" value={loading ? "–" : counts.media} />
                    <Stat icon={FileText} label="Documents" value={loading ? "–" : counts.docs} isLast />
                </View>
            </View>

            {!!error && (
                <View style={styles.section}>
                    <View style={styles.errorCard}>
                        <AlertTriangle size={18} color={Colors.danger} />
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                </View>
            )}

            {items.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                        All Files · {items.length}
                    </Text>
                    {canDelete ? (
                        <Text style={styles.hint}>Long-press a file to delete it</Text>
                    ) : null}
                </View>
            )}

            {loading && !items.length && (
                <ActivityIndicator color={Colors.primary} style={{ marginTop: 32 }} />
            )}
        </View>
    );

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            <SectionList
                sections={sections}
                keyExtractor={(row) => row[0].id}
                stickySectionHeadersEnabled={false}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={header}
                contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
                refreshControl={
                    <RefreshControl
                        refreshing={loading && items.length > 0}
                        onRefresh={load}
                        colors={[Colors.primary]}
                        tintColor={Colors.primary}
                        progressViewOffset={insets.top}
                    />
                }
                ListEmptyComponent={
                    !loading && !error ? (
                        <View style={styles.section}>
                            <View style={[styles.card, styles.emptyCard]}>
                                <View style={[styles.rowIcon, styles.emptyIcon]}>
                                    <FolderOpen size={22} color={Colors.primary} />
                                </View>
                                <Text style={styles.emptyTitle}>No files yet</Text>
                                <Text style={styles.emptyText}>
                                    Photos, videos and documents added to this {type === "C" ? "complaint" : "task"} show up here.
                                </Text>
                            </View>
                        </View>
                    ) : null
                }
                renderItem={({ item: row }) => (
                    <View style={styles.gridRow}>{row.map(renderTile)}</View>
                )}
            />

            <Modal visible={!!preview} onRequestClose={() => setPreview(null)} animationType="fade">
                <View style={{ flex: 1, backgroundColor: "#000", paddingTop: insets.top }}>
                    <View style={styles.previewBar}>
                        <Text style={styles.previewName} numberOfLines={1}>
                            {preview ? shownName(preview.file.name) : ""}
                        </Text>
                        {canDelete && !!preview && (
                            <TouchableOpacity
                                onPress={() => confirmDelete(preview.file)}
                                hitSlop={10}
                                style={[styles.glassBtn, styles.glassBtnDanger]}
                                accessibilityLabel="Delete file"
                            >
                                <Trash2 size={18} color="#fff" />
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity
                            onPress={() => setPreview(null)}
                            hitSlop={10}
                            style={styles.glassBtn}
                            accessibilityLabel="Close preview"
                        >
                            <X size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                    {preview?.kind === "image" && (
                        <Image source={source(preview.file.id)} style={{ flex: 1 }} resizeMode="contain" />
                    )}
                    {(preview?.kind === "video" || preview?.kind === "audio") && (
                        <MediaPlayer source={source(preview.file.id)} />
                    )}
                    <View style={{ height: insets.bottom }} />
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },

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
    heroTopBar: { alignSelf: "stretch", flexDirection: "row", marginBottom: 4 },
    glassBtn: {
        width: 40, height: 40, borderRadius: 12,
        alignItems: "center", justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.18)",
        borderWidth: 1, borderColor: "rgba(255,255,255,0.35)",
    },
    glassBtnDanger: { backgroundColor: "rgba(220,38,38,0.6)" },
    heroIconRing: {
        padding: 4,
        borderRadius: 40,
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.55)",
        backgroundColor: "rgba(255,255,255,0.15)",
    },
    heroIcon: {
        width: 64, height: 64, borderRadius: 32,
        alignItems: "center", justifyContent: "center",
        backgroundColor: "#fff",
    },
    heroTitle: {
        marginTop: 14,
        fontSize: 26, lineHeight: 32, fontWeight: "800",
        letterSpacing: -0.4, color: "#fff", textAlign: "center",
    },
    heroChips: {
        flexDirection: "row", flexWrap: "wrap", justifyContent: "center",
        gap: 8, marginTop: 12,
    },
    idPill: {
        flexDirection: "row", alignItems: "center", gap: 4,
        paddingHorizontal: 12, paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.18)",
        borderWidth: 1, borderColor: "rgba(255,255,255,0.35)",
    },
    idPillText: { fontSize: 12, fontWeight: "800", color: "#fff", letterSpacing: 0.3 },
    chip: {
        paddingHorizontal: 12, paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.10)",
    },
    chipText: { fontSize: 12, fontWeight: "700", color: "rgba(255,255,255,0.9)" },

    /* Sections */
    section: { paddingHorizontal: Spacing.lg, marginTop: Spacing.lg },
    sectionTitle: {
        fontSize: 12, fontWeight: "800",
        color: Colors.textSecondary,
        textTransform: "uppercase", letterSpacing: 0.8,
        marginLeft: 4,
    },
    hint: { fontSize: 11, color: Colors.textSecondary, marginLeft: 4, marginTop: 2 },
    card: {
        backgroundColor: Colors.card,
        borderRadius: Radius.lg,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: Spacing.md,
    },
    rowIcon: {
        width: 34, height: 34, borderRadius: 10,
        backgroundColor: Colors.primarySoft,
        alignItems: "center", justifyContent: "center",
    },

    /* Overview stats */
    statsCard: { flexDirection: "row", paddingHorizontal: 0 },
    stat: { flex: 1, alignItems: "center", paddingVertical: Spacing.md, gap: 6 },
    statDivider: { borderRightWidth: 1, borderRightColor: Colors.border },
    statValue: { fontSize: 18, fontWeight: "800", color: Colors.text },
    statLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: -4 },

    /* Error */
    errorCard: {
        flexDirection: "row", alignItems: "center", gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: Radius.lg,
        backgroundColor: Colors.dangerSoft,
        borderWidth: 1, borderColor: Colors.danger + "30",
    },
    errorText: { flex: 1, fontSize: 13, color: Colors.danger, fontWeight: "600" },

    /* Empty */
    emptyCard: { alignItems: "center", paddingVertical: Spacing.xl },
    emptyIcon: { width: 48, height: 48, borderRadius: 14 },
    emptyTitle: { marginTop: Spacing.md, fontSize: 15, fontWeight: "700", color: Colors.text },
    emptyText: {
        marginTop: 4, fontSize: 12, lineHeight: 18,
        color: Colors.textSecondary, textAlign: "center",
    },

    /* Grid */
    gridRow: { flexDirection: "row", paddingHorizontal: Spacing.lg },
    tile: {
        borderRadius: 12, overflow: "hidden",
        backgroundColor: Colors.card,
        borderWidth: 1, borderColor: Colors.border,
        alignItems: "center", justifyContent: "center",
    },
    tileIcon: {
        width: 48, height: 48, borderRadius: 14,
        backgroundColor: Colors.primarySoft,
        alignItems: "center", justifyContent: "center",
        marginBottom: 14,
    },
    playBadge: {
        position: "absolute",
        width: 36, height: 36, borderRadius: 18,
        alignItems: "center", justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.5)",
        borderWidth: 1, borderColor: "rgba(255,255,255,0.4)",
    },
    tileName: {
        position: "absolute", bottom: 0, left: 0, right: 0,
        fontSize: 11, fontWeight: "600", color: Colors.text,
        paddingHorizontal: 6, paddingVertical: 4,
        backgroundColor: Colors.background,
        borderTopWidth: 1, borderTopColor: Colors.border,
    },
    tileBusy: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(255,255,255,0.7)",
        alignItems: "center", justifyContent: "center",
    },

    /* Preview modal */
    previewBar: {
        flexDirection: "row", alignItems: "center", gap: Spacing.sm,
        paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
        zIndex: 10,
    },
    previewName: { flex: 1, fontSize: 14, fontWeight: "700", color: "#fff" },
});