import { uploadFileToDrive, getItemFiles } from "./googleDrive.service";
import { getTaskFolderId } from "./driveFolders.service";
import { useAuthStore } from "../../store/authStore"; // adjust path if needed

// ==========================================
// `context` tells us which task/complaint (and log) the file belongs to:
//   { type: "T", intno: 16, logIntno: 233 }
// All files go into:  TaskPilot / <Company> / Tasks  (or Complaints)
// File name:          Task-16-log-233_photo.jpg
// ==========================================

const getCompcd = (context) =>
  context?.compcd ?? useAuthStore.getState().company?.id;

const getFolderId = (context) =>
  getTaskFolderId({ compcd: getCompcd(context), type: context?.type });

const labelOf = (type) => (type === "C" ? "Complaint" : "Task");

export const buildDriveFileName = (context, fileName) => {
  const clean = String(fileName || `file_${Date.now()}`).replace(/[\\/]/g, "_");
  const prefix = context?.logIntno
    ? `${labelOf(context.type)}-${context.intno}-log-${context.logIntno}`
    : `${labelOf(context.type)}-${context.intno}`;
  return `${prefix}_${clean}`;
};

// ==========================================
// UPLOAD A FILE THAT IS ALREADY ON THE PHONE
// (used after the log API has returned the log intno)
// ==========================================

export const uploadCustomFile = async ({
  context,
  uri,
  fileName,
  mimeType,
  onProgress,
}) => {
  if (!uri) throw new Error("File is missing");
  if (!context?.intno) throw new Error("Task/complaint number is missing");

  return uploadFileToDrive({
    uri,
    fileName: buildDriveFileName(context, fileName),
    mimeType,
    folderId: await getFolderId(context),
    appProperties: {
      kind: context.type === "C" ? "C" : "T",
      itemIntno: String(context.intno),
      ...(context.logIntno ? { logIntno: String(context.logIntno) } : {}),
    },
    onProgress,
  });
};

// ==========================================
// LIST FILES OF ONE TASK / COMPLAINT
// Pass logIntno in context to list only one log's files.
// ==========================================

export const getTaskFiles = async (context) =>
  getItemFiles(await getFolderId(context), {
    type: context?.type === "C" ? "C" : "T",
    intno: context?.intno,
    logIntno: context?.logIntno,
  });
