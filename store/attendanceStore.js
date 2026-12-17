import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { localDateKey as todayKey } from "../service/attendanceService";
import { useAuthStore } from "./authStore";

const timeNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

const EMPTY = Object.freeze({
  inTime: null,
  outTime: null,
});

// Separate attendance for each company, user and date.
export const attendanceKey = (compcd, usercd, date = todayKey()) => {
  if (!compcd || !usercd) return null;

  return `${compcd}_${usercd}_${date}`;
};

const currentKey = () => {
  const { user, company } = useAuthStore.getState();

  return attendanceKey(user?.compcd ?? company?.id, user?.usercd ?? user?.id);
};

export const useAttendanceStore = create(
  persist(
    (set, get) => ({
      records: {},

      hydrated: false,

      setHydrated: (value) => set({ hydrated: value }),

      // Get current user's attendance for today.
      getToday: () => {
        const key = currentKey();

        return key ? get().records[key] || EMPTY : EMPTY;
      },

      // Save Punch In.
      markIn: (key = currentKey()) =>
        set((state) => {
          if (!key) return state;

          const current = state.records[key] || EMPTY;

          if (current.inTime) return state;

          return {
            records: {
              ...state.records,

              [key]: {
                ...current,
                inTime: timeNow(),
              },
            },
          };
        }),

      // Save Punch Out.
      markOut: (key = currentKey()) =>
        set((state) => {
          if (!key) return state;

          const current = state.records[key] || EMPTY;

          if (!current.inTime || current.outTime) {
            return state;
          }

          return {
            records: {
              ...state.records,

              [key]: {
                ...current,
                outTime: timeNow(),
              },
            },
          };
        }),
    }),

    {
      name: "taskpilot-attendance",

      storage: createJSONStorage(() => AsyncStorage),

      // Only persist attendance records.
      partialize: (state) => ({
        records: state.records,
      }),

      // Prevent attendance actions before loading
      // the previously saved attendance records.
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.warn("Attendance hydration failed:", error);

          return;
        }

        state?.setHydrated(true);
      },
    },
  ),
);
