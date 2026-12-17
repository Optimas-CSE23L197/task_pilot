import { create } from "zustand";
import { currentUser } from "../data/mockEmployees";

export const useUserStore = create((set) => ({
  user: currentUser,
  setRole: (role) => set((s) => ({ user: { ...s.user, role } })),
  updateProfile: (patch) => set((s) => ({ user: { ...s.user, ...patch } })),
}));
