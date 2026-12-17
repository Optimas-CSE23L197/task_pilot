import { create } from "zustand";

export const useRefreshStore = create((set) => ({
  taskVersion: 0,
  complaintVersion: 0,
  refreshTasks: () => {
    set((state) => ({
      taskVersion: state.taskVersion + 1,
    }));
  },
  refreshComplaint: () => {
    set((state) => {
      complaintVersion: state.complaintVersion + 1;
    });
  },
  refreshAll: () =>
    set((state) => ({
      taskVersion: state.taskVersion + 1,
      complaintVersion: state.complaintVersion + 1,
    })),
}));
