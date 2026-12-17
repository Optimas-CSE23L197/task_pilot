// hooks/useChatMedia.js
import { useState, useCallback, useRef } from "react";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  AudioModule,
  setAudioModeAsync,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";

import { getMediaKind } from "../utils/chatMedia";

/**
 * Picks / records a file and keeps it LOCAL. Nothing is uploaded here.
 * The screen sends the log first, then uploads to Drive with the log intno.
 *
 * onError: (message) => void
 */
export default function useChatMedia({ onError } = {}) {
  // { file: {uri,name,mimeType,size}, type, duration, transcript }
  const [pending, setPending] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [recording, setRecording] = useState(false);

  // Changes whenever the modal is reset or closed, so late results are ignored
  const session = useRef(0);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder, 250);

  const fail = useCallback(
    (error) => {
      console.warn("Chat media error:", error);
      onError?.(error?.message || String(error));
    },
    [onError],
  );

  const keep = (file, duration = 0) =>
    setPending({
      file,
      type: getMediaKind(file.mimeType),
      duration,
      transcript: "",
    });

  // Called by the screen while the Drive upload runs. Pass null when done.
  const showProgress = (value) => {
    setUploading(value !== null && value !== undefined);
    setProgress(value ?? 0);
  };

  // ----------------------------------
  // Attach
  // ----------------------------------
  const pickPhotoOrVideo = async () => {
    const mySession = session.current;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        quality: 0.8,
        allowsMultipleSelection: false,
      });
      if (result.canceled || mySession !== session.current) return;

      const a = result.assets[0];
      const mimeType =
        a.mimeType || (a.type === "video" ? "video/mp4" : "image/jpeg");

      keep(
        {
          uri: a.uri,
          name:
            a.fileName ||
            `media_${Date.now()}.${mimeType.split("/")[1] || "bin"}`,
          mimeType,
          size: a.fileSize || 0,
        },
        Math.round((a.duration || 0) / 1000),
      );
    } catch (error) {
      fail(error);
    }
  };

  const pickDocument = async () => {
    const mySession = session.current;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || mySession !== session.current) return;

      const a = result.assets[0];
      keep({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType || "application/octet-stream",
        size: a.size || 0,
      });
    } catch (error) {
      fail(error);
    }
  };

  // ----------------------------------
  // Voice note
  // ----------------------------------
  const startRecording = async () => {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();

      if (!permission.granted) {
        onError?.("Microphone permission is required to record voice notes.");
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();

      setRecording(true);
    } catch (error) {
      setRecording(false);
      fail(error);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    const mySession = session.current;
    const seconds = Math.round((recState?.durationMillis || 0) / 1000);

    setRecording(false);

    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });

      const uri = recorder.uri;
      if (!uri) throw new Error("Recording failed. Please try again.");

      if (seconds < 1) {
        onError?.("Recording is too short.");
        return;
      }
      if (mySession !== session.current) return;

      keep(
        {
          uri,
          name: `voice_${Date.now()}.m4a`,
          mimeType: "audio/mp4",
          size: 0,
        },
        seconds,
      );
    } catch (error) {
      fail(error);
    }
  };

  const cancelRecording = async () => {
    if (!recording) return;

    setRecording(false);

    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
    } catch (error) {
      console.warn("Cancel recording:", error);
    }
  };

  // ----------------------------------
  // Pending file (nothing is in Drive yet, so just clear it)
  // ----------------------------------
  const removePending = () => setPending(null);
  const clearPending = () => setPending(null);

  const reset = () => {
    session.current += 1;
    setPending(null);
    setUploading(false);
    setProgress(0);
    setRecording(false);
  };

  const discard = async () => {
    session.current += 1;
    await cancelRecording();
    setPending(null);
  };

  return {
    pending,
    uploading,
    progress,
    recording,
    seconds: Math.round((recState?.durationMillis || 0) / 1000),

    pickPhotoOrVideo,
    pickDocument,
    startRecording,
    stopRecording,
    cancelRecording,

    showProgress,
    removePending,
    clearPending,
    reset,
    discard,
  };
}
