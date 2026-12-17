import { create } from "zustand";
import {
  fetchTasksService,
  fetchTaskDetailService,
  createTaskService,
  updateTaskService,
  deleteTaskService,
  activateTaskService,
  transitionTaskService,
} from "../service/taskService";

export const useTaskStore = create((set, get) => ({
  tasks: [],
  rawTasks: [], // raw list rows, used to build the form dropdown options
  currentTask: null,
  isLoading: false,
  error: null,

  fetchTasks: async () => {
    set({ isLoading: true, error: null });
    const res = await fetchTasksService({ showall: true });
    if (res.success) {
      set({ tasks: res.tasks, rawTasks: res.raw || [], isLoading: false });
    } else if (!res.cancelled) {
      set({ error: res.error, isLoading: false });
    } else {
      set({ isLoading: false });
    }
    return res;
  },

  // silent: don't toggle the global spinner (used when opening edit / details from the list)
  fetchTaskDetail: async (intno, { silent = false } = {}) => {
    if (!silent) set({ isLoading: true, error: null });
    const res = await fetchTaskDetailService(intno);
    if (res.success) {
      set({
        currentTask: res.task,
        isLoading: silent ? get().isLoading : false,
      });
    } else if (!silent) {
      set({ error: res.error, isLoading: false });
    }
    return res;
  },

  createTask: async (payload) => {
    const res = await createTaskService(payload);
    if (res.success) await get().fetchTasks();
    return res;
  },

  updateTask: async (intno, payload, existingRaw = null) => {
    const res = await updateTaskService(intno, payload, existingRaw);
    if (res.success) await get().fetchTasks();
    return res;
  },

  deleteTask: async (intno, opts = {}) => {
    const res = await deleteTaskService(intno, opts);
    if (res.success) {
      set((s) => ({ tasks: s.tasks.filter((t) => t.intno !== String(intno)) }));
    } else {
      set({ error: res.error });
    }
    return res;
  },

  activateTask: async (intno) => {
    const res = await activateTaskService(intno);
    if (res.success) await get().fetchTasks();
    return res;
  },

  transition: async (intno, nextStatus) => {
    const res = await transitionTaskService(intno, nextStatus);
    if (res.success) {
      set((s) => ({
        tasks: s.tasks.map((t) =>
          t.intno === String(intno) ? { ...t, status: nextStatus } : t,
        ),
      }));
      get().fetchTasks();
    }
    return res;
  },
}));
