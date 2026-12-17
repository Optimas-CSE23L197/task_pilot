// utils/chatMedia.js

export const getMediaKind = (mime = "") => {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "doc";
};

export const formatDuration = (seconds = 0) => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
};

export const formatBytes = (bytes = 0) => {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

// ------------------------------------------------------------------
// Reads the media fields off an activity row.
// Accepts the app's own names (mediaId...) and the API's raw names
// (lmediaid / mediaid...) so it works whichever the log mapper keeps.
// Returns null when the row has no attachment.
// ------------------------------------------------------------------
export const getLogMedia = (log) => {
  if (!log) return null;

  const id = log.mediaId ?? log.mediaid ?? log.lmediaid;

  if (!id) return null;

  const mime = log.mediaMime ?? log.mediamime ?? log.lmediamime ?? "";

  return {
    id: String(id),
    type:
      log.mediaType ?? log.mediatype ?? log.lmediatype ?? getMediaKind(mime),
    name: log.mediaName ?? log.medianame ?? log.lmedianame ?? "Attachment",
    mime,
    size: Number(log.mediaSize ?? log.mediasize ?? log.lmediasize) || 0,
    duration:
      Number(log.mediaDuration ?? log.mediaduration ?? log.lmediaduration) || 0,
    transcript: log.transcript ?? log.ltranscript ?? "",
  };
};

// Parameters for the Chat API (updtaklog=Chat / updcomplaintlog=Chat)
export const buildMediaPayload = (pending) => {
  if (!pending?.file?.id) return {};

  return {
    lmediatype: pending.type,
    lmediaid: pending.file.id,
    lmedianame: pending.file.name,
    lmediamime: pending.file.mimeType,
    lmediasize: Number(pending.file.size) || 0,
    lmediaduration: Math.round(pending.duration || 0),
    ltranscript: pending.transcript || "",
  };
};

// Same data in the app's log shape, for the "sending..." preview row
export const toLogMediaFields = (pending) => {
  if (!pending?.file?.id) return {};

  return {
    mediaType: pending.type,
    mediaId: pending.file.id,
    mediaName: pending.file.name,
    mediaMime: pending.file.mimeType,
    mediaSize: Number(pending.file.size) || 0,
    mediaDuration: Math.round(pending.duration || 0),
    transcript: pending.transcript || "",
  };
};

export const getLogIntno = (res) => {
  const texts = [];
  if (typeof res === "string") texts.push(res);
  else if (res) {
    [res.data, res.message, res.msg, res.raw, res.text, res.result].forEach(
      (v) => {
        if (typeof v === "string") texts.push(v);
      },
    );
    texts.push(JSON.stringify(res));
  }

  for (const t of texts) {
    const all = [...String(t).matchAll(/--\s*(\d+)/g)];
    if (all.length) return all[all.length - 1][1];
  }

  return null;
};
