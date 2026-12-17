import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { getGoogleAccessToken } from "./googleAuth.service";

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const RETRY_STATUS = [408, 429, 500, 502, 503, 504];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ==========================================
// ERRORS — readable message, status and Google reason kept
// ==========================================
class DriveError extends Error {
  constructor(status, body) {
    let msg = body;
    let reason = "";
    try {
      const j = JSON.parse(body);
      msg = j?.error?.message || j?.error_description || body;
      reason = j?.error?.errors?.[0]?.reason || j?.error || "";
    } catch {}
    super(msg || `Drive error ${status}`);
    this.status = status;
    this.reason = reason;
  }
}

// ==========================================
// COMMON DRIVE REQUEST (retries 429/5xx and network errors)
// ==========================================
export const driveRequest = async (url, options = {}, attempt = 0) => {
  const accessToken = await getGoogleAccessToken();
  let response;
  try {
    response = await globalThis.fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...options.headers,
      },
    });
  } catch (e) {
    if (attempt < 3) {
      await sleep(500 * 2 ** attempt);
      return driveRequest(url, options, attempt + 1);
    }
    throw e;
  }

  if (response.ok) return response;

  const isRateLimit403 = response.status === 403 && attempt < 3;
  const body = await response.text();
  if (
    (RETRY_STATUS.includes(response.status) || isRateLimit403) &&
    attempt < 3
  ) {
    const err = new DriveError(response.status, body);
    if (response.status !== 403 || /rateLimit/i.test(err.reason)) {
      await sleep(500 * 2 ** attempt + Math.random() * 300);
      return driveRequest(url, options, attempt + 1);
    }
  }
  throw new DriveError(response.status, body);
};

// ==========================================
// TEST DRIVE CONNECTION
// ==========================================
export const testDriveConnection = async () => {
  const response = await driveRequest(
    `${DRIVE_API}/about?fields=user,storageQuota`,
  );
  return response.json();
};

// ==========================================
// FOLDERS
// ==========================================
const escapeQ = (s) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

// parentId + name → Promise<folder>. Shares one in-flight request, so parallel
// uploads never create the same folder twice on this device.
const folderCache = new Map();
export const clearDriveFolderCache = () => folderCache.clear();

const findFolder = async (name, parentId) => {
  const q =
    `name = '${escapeQ(name)}' and mimeType = '${FOLDER_MIME}' and ` +
    `'${escapeQ(parentId)}' in parents and trashed = false`;
  // Oldest first: if duplicates exist, every device picks the same one
  const res = await driveRequest(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}` +
      "&orderBy=createdTime&pageSize=1&fields=files(id,name)",
  );
  const data = await res.json();
  return data.files?.[0] || null;
};

const createFolder = async (name, parentId) => {
  const res = await driveRequest(`${DRIVE_API}/files?fields=id,name`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
  });
  return res.json();
};

export const getOrCreateFolder = (name, parentId = "root") => {
  const key = `${parentId}/${name}`;
  if (!folderCache.has(key)) {
    const p = (async () => {
      const found = await findFolder(name, parentId);
      if (found) return found;
      const created = await createFolder(name, parentId);
      // Another device may have created it at the same moment: re-read and use the oldest
      const winner = await findFolder(name, parentId);
      return winner || created;
    })();
    p.catch(() => folderCache.delete(key)); // don't cache failures
    folderCache.set(key, p);
  }
  return folderCache.get(key);
};

// ==========================================
// SETUP COMPANY FOLDERS (Setup screen)
//   TaskPilot / <Company> <id> / Tasks
//   TaskPilot / <Company> <id> / Complaints
// ==========================================

// Read-only: returns the company folder if it already exists, else null
export const findCompanyFolder = async (companyName, companyId) => {
  if (!companyId) throw new Error("Company id is required");
  const root = await findFolder("TaskPilot", "root");
  if (!root) return null;
  return findFolder(`${companyName} ${companyId}`, root.id);
};

export const setupCompanyFolder = async (companyName, companyId) => {
  if (!companyId) throw new Error("Company id is required");

  const existed = !!(await findCompanyFolder(companyName, companyId));

  const root = await getOrCreateFolder("TaskPilot", "root");
  const company = await getOrCreateFolder(
    `${companyName} ${companyId}`,
    root.id,
  );
  await Promise.all([
    getOrCreateFolder("Tasks", company.id),
    getOrCreateFolder("Complaints", company.id),
  ]);
  return { ...company, existed }; // { id, name, existed }
};

// ==========================================
// GET THE "Tasks" OR "Complaints" FOLDER
// All files of every task/complaint are stored directly inside it.
// ==========================================
export const getItemFolder = async ({
  companyFolderId,
  companyName,
  companyId,
  type,
}) => {
  if (type !== "T" && type !== "C")
    throw new Error(`Invalid type "${type}" (use T or C)`);

  let companyFolder = companyFolderId;
  if (!companyFolder) {
    const root = await getOrCreateFolder("TaskPilot", "root");
    companyFolder = (
      await getOrCreateFolder(`${companyName} ${companyId}`, root.id)
    ).id;
  }

  const group = await getOrCreateFolder(
    type === "T" ? "Tasks" : "Complaints",
    companyFolder,
  );
  return group.id;
};

// ==========================================
// UPLOAD FILE IN CHUNKS (resumable, with resume on failure)
// appProperties = hidden tags saved on the file, used to find it later:
//   { kind: "T" | "C", itemIntno: "16", logIntno: "233" }
// ==========================================
const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MiB, must be a multiple of 256 KiB

const parseNextOffset = (res) => {
  const m = res.headers.get("Range")?.match(/bytes=0-(\d+)/);
  return m ? Number(m[1]) + 1 : 0; // no Range header = nothing received yet
};

// Ask Drive how much it has after a failed chunk
const queryUploadStatus = async (uploadUrl, totalSize) => {
  const res = await expoFetch(uploadUrl, {
    method: "PUT",
    redirect: "manual",
    headers: { "Content-Range": `bytes */${totalSize}` },
  });
  if (res.status === 200 || res.status === 201)
    return { done: await res.json() };
  if (res.status === 308) return { offset: parseNextOffset(res) };
  throw new DriveError(res.status, await res.text());
};

export const uploadFileToDrive = async ({
  uri,
  fileName,
  mimeType,
  folderId,
  appProperties,
  onProgress,
}) => {
  const file = new File(uri);
  if (!file.exists) throw new Error("Local file not found");
  const totalSize = file.size;
  if (!totalSize) throw new Error("File is empty");
  if (!folderId) throw new Error("Folder id is required");

  const type = mimeType || "application/octet-stream";
  onProgress?.(0);

  const session = await driveRequest(
    `${UPLOAD_API}/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Upload-Content-Type": type,
        "X-Upload-Content-Length": String(totalSize),
      },
      body: JSON.stringify({
        name: fileName,
        mimeType: type,
        parents: [folderId],
        ...(appProperties ? { appProperties } : {}),
      }),
    },
  );
  const uploadUrl = session.headers.get("Location");
  if (!uploadUrl) throw new Error("Upload session creation failed");

  const handle = file.open();
  let offset = 0;
  let failures = 0;

  try {
    while (offset < totalSize) {
      const size = Math.min(CHUNK_SIZE, totalSize - offset);
      handle.offset = offset;
      const chunk = await handle.readBytes(size);
      if (!chunk || chunk.length !== size)
        throw new Error("Unable to read file chunk");

      let res;
      try {
        res = await expoFetch(uploadUrl, {
          method: "PUT",
          redirect: "manual",
          headers: {
            "Content-Type": type,
            "Content-Range": `bytes ${offset}-${offset + size - 1}/${totalSize}`,
          },
          body: chunk,
        });
      } catch (e) {
        res = null; // network drop: resume below
      }

      if (res && (res.status === 200 || res.status === 201)) {
        onProgress?.(100);
        return res.json();
      }

      if (res && res.status === 308) {
        const next = parseNextOffset(res);
        if (next < offset || next > totalSize)
          throw new Error("Unexpected upload progress from Drive");
        offset = next;
        failures = 0;
        onProgress?.(Math.min(99, Math.floor((offset / totalSize) * 100)));
        continue;
      }

      // Network error or 5xx/429: wait, ask Drive where it stopped, continue from there
      const retryable = !res || RETRY_STATUS.includes(res.status);
      if (!retryable || ++failures > 5) {
        throw res
          ? new DriveError(res.status, await res.text())
          : new Error("Network error during upload");
      }
      await sleep(1000 * 2 ** (failures - 1));
      const status = await queryUploadStatus(uploadUrl, totalSize);
      if (status.done) {
        onProgress?.(100);
        return status.done;
      }
      offset = status.offset;
    }
  } finally {
    handle.close();
  }

  throw new Error("Upload completion not confirmed");
};

// ==========================================
// LIST FILES
// ==========================================
const FILE_FIELDS =
  "nextPageToken,files(id,name,mimeType,size,webViewLink,createdTime,thumbnailLink,imageMediaMetadata(time),appProperties)";

const listFiles = async (query) => {
  const files = [];
  let pageToken = null;

  do {
    const url =
      `${DRIVE_API}/files?q=${encodeURIComponent(query)}` +
      `&fields=${encodeURIComponent(FILE_FIELDS)}` +
      "&orderBy=createdTime%20desc&pageSize=100" +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const data = await (await driveRequest(url)).json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files;
};

// Everything directly inside a folder
export const getDriveFiles = (folderId) =>
  listFiles(`'${escapeQ(folderId)}' in parents and trashed = false`);

// Files of one task/complaint (or of one log) inside the Tasks / Complaints folder
export const getItemFiles = (folderId, { type, intno, logIntno }) => {
  const has = (key, value) =>
    `appProperties has { key='${key}' and value='${escapeQ(String(value))}' }`;
  const parts = [
    `'${escapeQ(folderId)}' in parents`,
    "trashed = false",
    has("kind", type),
    has("itemIntno", intno),
  ];
  if (logIntno) parts.push(has("logIntno", logIntno));
  return listFiles(parts.join(" and "));
};

// ==========================================
// SINGLE FILE / DOWNLOAD / DELETE
// ==========================================
export const getDriveFileById = async (fileId) => {
  const res = await driveRequest(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,webViewLink,createdTime`,
  );
  return res.json();
};

// Token lasts ~1 hour: call this again right before opening a file
export const getDriveDownload = async (fileId) => {
  const accessToken = await getGoogleAccessToken();
  return {
    uri: `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    headers: { Authorization: `Bearer ${accessToken}` },
  };
};

export const trashDriveFile = async (fileId) => {
  await driveRequest(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?files=id`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        trashed: true,
      }),
    },
  );

  return { success: true };
};

export const deleteDriveFile = async (fileId) => {
  await driveRequest(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
  });
  return { success: true, message: "File deleted successfully" };
};
