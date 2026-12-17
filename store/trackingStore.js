import { create } from "zustand";
import { trackTask, trackComplaint } from "../service/taskTrackingService";
import { getSessionCredentials } from "../service/api";

const keyOf = (kind, intno) => `${kind}:${intno}`;

export const useTrackingStore = create((set, get) => ({
  // key -> { loading, error, data, fetchedAt, reqId }
  byKey: {},

  load: async (
    kind /* "task" | "complaint" */,
    intno,
    { force = false } = {},
  ) => {
    if (intno === undefined || intno === null || intno === "") return;
    const key = keyOf(kind, intno);
    const cur = get().byKey[key];
    if (!force && (cur?.loading || cur?.data)) return;

    const reqId = `${Date.now()}-${Math.random()}`;
    // keep showing the cached data while reloading
    set((s) => ({
      byKey: {
        ...s.byKey,
        [key]: { ...(cur ?? {}), loading: true, error: null, reqId },
      },
    }));

    const { compCd } = getSessionCredentials();
    const res =
      kind === "task"
        ? await trackTask({ compcd: compCd, taskintno: intno })
        : await trackComplaint({ compcd: compCd, complaintintno: intno });

    // a newer request for the same item replaced this one: ignore this result
    if (get().byKey[key]?.reqId !== reqId) return;

    if (res.cancelled) {
      set((s) => ({
        byKey: { ...s.byKey, [key]: { ...s.byKey[key], loading: false } },
      }));
      return;
    }

    if (!res.success) {
      set((s) => ({
        byKey: {
          ...s.byKey,
          [key]: {
            ...s.byKey[key],
            loading: false,
            error: res.error ?? "Failed to load",
            data: cur?.data ?? null,
          },
        },
      }));
      return;
    }

    if (__DEV__) {
      const rows = Array.isArray(res.data) ? res.data : [];
      console.log(
        `[track] ${key}: ${rows.length} rows, sample:`,
        JSON.stringify(rows[0] || {}),
      );
    }

    set((s) => ({
      byKey: {
        ...s.byKey,
        [key]: {
          loading: false,
          error: null,
          data: res.data,
          fetchedAt: Date.now(),
          reqId,
        },
      },
    }));
  },

  reset: () => set({ byKey: {} }),
}));
