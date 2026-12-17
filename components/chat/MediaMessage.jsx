// components/chat/MediaMessage.jsx
import { useEffect, useState } from "react";
import {
    View,
    Text,
    Image,
    Pressable,
    Modal,
    ActivityIndicator,
    Alert,
    StyleSheet,
} from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import {
    useAudioPlayer,
    useAudioPlayerStatus,
    setAudioModeAsync,
} from "expo-audio";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { Play, Pause, FileText, Download, X } from "lucide-react-native";

import { getDriveDownload } from "../../service/google/googleDrive.service";
import { BRAND, INK, MUTED, LINE, SURFACE } from "../../utils/taskHelpers";
import { formatDuration, formatBytes } from "../../utils/chatMedia";

/* ───────── Image ───────── */
function ImageBubble({ source }) {
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState(false);

    const imageSource = { uri: source.uri, headers: source.headers };

    return (
        <>
            <Pressable onPress={() => setOpen(true)} style={styles.imageWrap}>
                <Image
                    source={imageSource}
                    style={styles.image}
                    resizeMode="cover"
                    onLoadEnd={() => setLoaded(true)}
                />

                {!loaded && (
                    <View style={styles.imageLoading}>
                        <ActivityIndicator size="small" color={BRAND} />
                    </View>
                )}
            </Pressable>

            <Modal
                visible={open}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setOpen(false)}
            >
                <View style={styles.viewer}>
                    <Image source={imageSource} style={styles.viewerImage} resizeMode="contain" />

                    <Pressable
                        onPress={() => setOpen(false)}
                        hitSlop={12}
                        style={styles.viewerClose}
                        accessibilityLabel="Close image"
                    >
                        <X size={22} color="#fff" />
                    </Pressable>
                </View>
            </Modal>
        </>
    );
}

/* ───────── Video ───────── */
function VideoBubble({ source }) {
    const player = useVideoPlayer(
        { uri: source.uri, headers: source.headers },
        (p) => {
            p.loop = false;
        },
    );

    return (
        <VideoView
            player={player}
            style={styles.video}
            nativeControls
            contentFit="contain"
        />
    );
}

/* ───────── Audio / voice note ───────── */
function AudioBubble({ source, media }) {
    const player = useAudioPlayer({ uri: source.uri, headers: source.headers });
    const status = useAudioPlayerStatus(player);

    const duration = status.duration || media.duration || 0;
    const progress = duration ? Math.min(1, (status.currentTime || 0) / duration) : 0;

    const toggle = async () => {
        try {
            if (status.playing) {
                player.pause();
                return;
            }

            await setAudioModeAsync({ playsInSilentMode: true });

            // Replay from the start once it has finished
            if (status.didJustFinish || (duration && status.currentTime >= duration - 0.2)) {
                await player.seekTo(0);
            }

            player.play();
        } catch (error) {
            Alert.alert("Could not play", error?.message || String(error));
        }
    };

    return (
        <View style={styles.audio}>
            <Pressable onPress={toggle} style={styles.audioBtn} accessibilityLabel="Play or pause voice note">
                {status.playing ? (
                    <Pause size={18} color="#fff" fill="#fff" />
                ) : (
                    <Play size={18} color="#fff" fill="#fff" />
                )}
            </Pressable>

            <View style={{ flex: 1 }}>
                <View style={styles.audioTrack}>
                    <View style={[styles.audioFill, { width: `${progress * 100}%` }]} />
                </View>

                <Text style={styles.audioTime}>
                    {formatDuration(status.currentTime || 0)} / {formatDuration(duration)}
                </Text>
            </View>
        </View>
    );
}

/* ───────── Document ───────── */
function DocBubble({ source, media }) {
    const [busy, setBusy] = useState(false);

    const openDocument = async () => {
        try {
            setBusy(true);

            const safeName = (media.name || "file").replace(/[^\w.\-]+/g, "_");

            const destination = new File(Paths.cache, `${Date.now()}_${safeName}`);

            const file = await File.downloadFileAsync(source.uri, destination, {
                headers: source.headers,
            });

            if (!(await Sharing.isAvailableAsync())) {
                throw new Error("Opening files is not available on this device");
            }

            await Sharing.shareAsync(file.uri, { mimeType: media.mime || undefined });
        } catch (error) {
            Alert.alert("Could not open file", error?.message || String(error));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Pressable onPress={openDocument} disabled={busy} style={styles.doc}>
            <View style={styles.docIcon}>
                <FileText size={20} color={BRAND} />
            </View>

            <View style={{ flex: 1 }}>
                <Text style={styles.docName} numberOfLines={1}>
                    {media.name}
                </Text>
                <Text style={styles.docSize}>{formatBytes(media.size)}</Text>
            </View>

            {busy ? (
                <ActivityIndicator size="small" color={BRAND} />
            ) : (
                <Download size={18} color={BRAND} />
            )}
        </Pressable>
    );
}

/* ───────── Main ───────── */
// media: { id, type, name, mime, size, duration, transcript }  (see getLogMedia)
export default function MediaMessage({ media }) {
    const [source, setSource] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;

        setSource(null);
        setFailed(false);

        getDriveDownload(media.id)
            .then((result) => alive && setSource(result))
            .catch((error) => {
                console.warn("Attachment load failed:", error);
                if (alive) setFailed(true);
            });

        return () => {
            alive = false;
        };
    }, [media.id]);

    let body;

    if (failed) {
        body = <Text style={styles.failed}>Couldn't load this attachment</Text>;
    } else if (!source) {
        body = (
            <View style={styles.loading}>
                <ActivityIndicator size="small" color={BRAND} />
            </View>
        );
    } else if (media.type === "image") {
        body = <ImageBubble source={source} />;
    } else if (media.type === "video") {
        body = <VideoBubble source={source} />;
    } else if (media.type === "audio") {
        body = <AudioBubble source={source} media={media} />;
    } else {
        body = <DocBubble source={source} media={media} />;
    }

    return (
        <View style={styles.wrap}>
            {body}

            {!!media.transcript && (
                <View style={styles.transcript}>
                    <Text style={styles.transcriptLabel}>Transcript</Text>
                    <Text style={styles.transcriptText}>{media.transcript}</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { marginTop: 4, marginBottom: 8, gap: 8 },

    loading: {
        height: 60,
        borderRadius: 10,
        backgroundColor: SURFACE,
        alignItems: "center",
        justifyContent: "center",
    },
    failed: { fontSize: 12, color: "#B91C1C" },

    // image
    imageWrap: { alignSelf: "flex-start" },
    image: { width: 220, height: 160, borderRadius: 10, backgroundColor: SURFACE },
    imageLoading: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
    },
    viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.95)", justifyContent: "center" },
    viewerImage: { width: "100%", height: "85%" },
    viewerClose: {
        position: "absolute",
        top: 48,
        right: 20,
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.2)",
    },

    // video
    video: { width: 240, height: 160, borderRadius: 10, backgroundColor: "#000" },

    // audio
    audio: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 10,
        borderRadius: 12,
        backgroundColor: SURFACE,
        borderWidth: 1,
        borderColor: LINE,
    },
    audioBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: BRAND,
        alignItems: "center",
        justifyContent: "center",
    },
    audioTrack: {
        height: 5,
        borderRadius: 3,
        backgroundColor: LINE,
        overflow: "hidden",
    },
    audioFill: { height: "100%", backgroundColor: BRAND },
    audioTime: { fontSize: 11, color: MUTED, marginTop: 5 },

    // document
    doc: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 10,
        borderRadius: 12,
        backgroundColor: SURFACE,
        borderWidth: 1,
        borderColor: LINE,
    },
    docIcon: {
        width: 38,
        height: 38,
        borderRadius: 10,
        backgroundColor: "#E8F0FE",
        alignItems: "center",
        justifyContent: "center",
    },
    docName: { fontSize: 13, fontWeight: "600", color: INK },
    docSize: { fontSize: 11, color: MUTED, marginTop: 2 },

    // transcript
    transcript: {
        padding: 10,
        borderRadius: 10,
        backgroundColor: "#F8FAFC",
        borderWidth: 1,
        borderColor: LINE,
    },
    transcriptLabel: {
        fontSize: 10,
        fontWeight: "800",
        color: MUTED,
        letterSpacing: 0.6,
        marginBottom: 4,
    },
    transcriptText: { fontSize: 13, lineHeight: 19, color: INK },
});