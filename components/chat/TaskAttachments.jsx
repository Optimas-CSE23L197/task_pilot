// TaskAttachments.js  (adjust import paths)
import { useEffect, useState } from "react";
import { Alert, Image, Modal, Pressable, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { getTaskFiles } from "../../service/google/mediaUpload.service";
import { getDriveDownload } from "../../service/google/googleDrive.service";

export default function TaskAttachments({ context, refreshKey }) {
    const [items, setItems] = useState([]);
    const [preview, setPreview] = useState(null);

    useEffect(() => {
        let active = true;
        setItems([]);
        (async () => {
            try {
                const files = await getTaskFiles(context);
                const list = await Promise.all(
                    files.map(async (f) => ({ ...f, source: await getDriveDownload(f.id) }))
                );
                if (active) setItems(list.reverse()); // oldest first
            } catch (e) {
                console.warn("Attachments:", e.message);
            }
        })();
        return () => { active = false; };
    }, [context.type, context.intno, refreshKey]);

    const open = async (f) => {
        try {
            const { uri, headers } = await getDriveDownload(f.id); // fresh token
            if (f.mimeType.startsWith("image/")) return setPreview({ uri, headers });

            const local = new File(Paths.cache, `${f.id}_${f.name.replace(/[^\w.-]/g, "_")}`);
            if (!local.exists) await File.downloadFileAsync(uri, local, { headers });
            await Sharing.shareAsync(local.uri, { mimeType: f.mimeType });
        } catch (e) {
            Alert.alert("Cannot open file", e.message);
        }
    };

    return (
        <View style={{ gap: 8, alignItems: "flex-end" }}>
            {items.map((f) => (
                <Pressable key={f.id} onPress={() => open(f)}>
                    {f.mimeType.startsWith("image/") ? (
                        <Image source={f.source} style={{ width: 200, height: 200, borderRadius: 10 }} />
                    ) : (
                        <Text style={{ color: "#2563EB", padding: 8 }}>📎 {f.name}</Text>
                    )}
                </Pressable>
            ))}

            <Modal visible={!!preview} onRequestClose={() => setPreview(null)}>
                <Pressable style={{ flex: 1, backgroundColor: "#000" }} onPress={() => setPreview(null)}>
                    {preview && <Image source={preview} style={{ flex: 1 }} resizeMode="contain" />}
                </Pressable>
            </Modal>
        </View>
    );
}