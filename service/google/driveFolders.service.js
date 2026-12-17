import { getOrCreateFolder } from "./googleDrive.service";
import { useAuthStore } from "../../store/authStore"; // adjust path if needed

// ==========================================
// GET THE "Tasks" OR "Complaints" FOLDER
//
//   TaskPilot / <Company> <compcd> / Tasks       (type "T")
//   TaskPilot / <Company> <compcd> / Complaints  (type "C")
//
// Every file of every task/complaint is stored directly in this folder.
// ==========================================

export const getTaskFolderId = async ({ compcd, type }) => {
  if (!compcd) throw new Error("Company is required");

  if (type !== "T" && type !== "C") {
    throw new Error('type must be "T" (task) or "C" (complaint)');
  }

  // check the real field name of the company name in your auth store
  const companyName = useAuthStore.getState().company?.name;
  const companyFolderName = companyName
    ? `${companyName} ${compcd}`
    : `C${compcd}`;

  const root = await getOrCreateFolder("TaskPilot", "root");
  const company = await getOrCreateFolder(companyFolderName, root.id);
  const group = await getOrCreateFolder(
    type === "T" ? "Tasks" : "Complaints",
    company.id,
  );

  return group.id;
};
