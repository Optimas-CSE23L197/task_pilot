import { create } from "zustand";
import {
  fetchComplaintsService,
  fetchComplaintDetailService,
  createComplaintService,
  updateComplaintService,
  assignComplaintService,
  transitionComplaintService,
  deleteComplaintService,
  activateComplaintService,
} from "../service/complaintService";

export const useComplaintStore = create((set, get) => ({
  complaints: [],
  currentComplaint: null,
  isLoading: false,
  error: null,

  /* ── 1. FETCH LIST ── */
  fetchComplaints: async () => {
    set({ isLoading: true, error: null });
    const res = await fetchComplaintsService({ showall: true });
    if (res.success) {
      set({ complaints: res.complaints, isLoading: false });
    } else {
      set({ error: res.error, isLoading: false });
    }
  },

  /* ── 2. FETCH DETAIL ── */
  fetchComplaintDetail: async (intno) => {
    set({ isLoading: true, error: null });
    const res = await fetchComplaintDetailService(intno);
    if (res.success) {
      set({ currentComplaint: res.complaint, isLoading: false });
    } else {
      set({ error: res.error, isLoading: false });
    }
    return res;
  },

  /* ── 3. CREATE ── */
  createComplaint: async (payload) => {
    const res = await createComplaintService(payload);
    if (res.success) await get().fetchComplaints();
    return res;
  },

  /* ── 4. UPDATE / EDIT ── */
  updateComplaint: async (intno, payload, existingRaw = null) => {
    const res = await updateComplaintService(intno, payload, existingRaw);
    if (res.success) await get().fetchComplaints();
    return res;
  },

  /* ── 5. ASSIGN (dashboard Assign API) ── */
  assignComplaint: async (intno, assignedTo) => {
    const res = await assignComplaintService(intno, assignedTo);
    if (res?.success) {
      set((s) => ({
        complaints: s.complaints.map((c) =>
          String(c.intno) === String(intno)
            ? { ...c, assignedTo: String(assignedTo), status: "Assigned" }
            : c,
        ),
      }));
      await get().fetchComplaints(); // sync real status + assignee from server
    }
    return res;
  },

  /* ── 6. TRANSITION STATUS ── */
  transition: async (intno, nextStatus, reason = "", existingRaw = null) => {
    const res = await transitionComplaintService(
      intno,
      nextStatus,
      reason,
      existingRaw,
    );
    if (res.success) {
      set((s) => ({
        complaints: s.complaints.map((c) =>
          c.intno === intno ? { ...c, status: nextStatus } : c,
        ),
      }));
      get().fetchComplaints();
    }
    return res;
  },

  /* ── 7. DELETE / DEACTIVATE ── */
  deleteComplaint: async (intno) => {
    const res = await deleteComplaintService(intno);
    if (res.success) {
      set((s) => ({
        complaints: s.complaints.filter((c) => c.intno !== intno),
      }));
    } else {
      set({ error: res.error });
    }
    return res;
  },

  /* ── 8. ACTIVATE ── */
  activateComplaint: async (intno) => {
    const res = await activateComplaintService(intno);
    if (res.success) await get().fetchComplaints();
    return res;
  },

  /* ── 9. ADD REMARK (no API yet — local only) ── */
  addRemark: async (intno, text) => {
    set((s) => ({
      complaints: s.complaints.map((c) =>
        c.intno === intno
          ? {
              ...c,
              remarks: [
                ...(c.remarks || []),
                {
                  id: Date.now().toString(),
                  text,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : c,
      ),
    }));
    return { success: true };
  },
}));