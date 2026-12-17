import { create } from "zustand";
import { findCompanyFolder } from "../service/google/googleDrive.service";

export const useDriveStore = create((set, get) => ({
  status: "unknown", // unknown | checking | ready | missing
  folderName: "",
  companyId: null,

  setReady: (folderName, companyId) =>
    set({ status: "ready", folderName, companyId: String(companyId) }),

  // Looks in Drive (read-only) and remembers the result
  check: async (company) => {
    if (!company?.name || !company?.id) return;
    const { status, companyId } = get();
    if (status === "checking") return;
    if (status === "ready" && companyId === String(company.id)) return;

    set({ status: "checking", companyId: String(company.id) });
    try {
      const folder = await findCompanyFolder(company.name, company.id);
      set(
        folder
          ? { status: "ready", folderName: folder.name }
          : { status: "missing", folderName: "" },
      );
    } catch (e) {
      console.warn("Drive status check failed:", e?.message || e);
      set({ status: "unknown" });
    }
  },

  reset: () => set({ status: "unknown", folderName: "", companyId: null }),
}));
