import { useCallback, useState } from "react";
import { getSessionCredentials } from "../service/api";
import { writeTaskLog } from "../service/taskTrackingService";
import { useRefreshStore } from "../store/refreshStore";

export function useTaskActions({ onSuccess } = {}) {
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (params) => {
      setBusy(true);
      try {
        const session = getSessionCredentials();
        // Fallback in case your session uses usercd instead of userCd
        const userCd = session?.userCd ?? session?.usercd ?? session?.userId;

        const res = await writeTaskLog({
          compcd: session.compCd,
          usercd: userCd,
          ...params,
        });

        if (!res.success) {
          return { ok: false, error: res.error || "Something went wrong" };
        }

        useRefreshStore.getState().refreshTasks();

        onSuccess?.();
        return { ok: true, data: res.data };
      } catch (e) {
        return { ok: false, error: e?.message || "Network error" };
      } finally {
        setBusy(false);
      }
    },
    [onSuccess],
  );

  const changeStatus = useCallback(
    (taskintno, lstatus, lremarks) =>
      run({ taskintno, action: "Status Change", lstatus, lremarks }),
    [run],
  );

  const verifyAndClose = useCallback(
    (taskintno, { lremarks, llabour_cost, lmaterial_cost, lother_cost }) =>
      run({
        taskintno,
        action: "Verify and Close",
        lremarks,
        llabour_cost,
        lmaterial_cost,
        lother_cost,
      }),
    [run],
  );

  return { busy, changeStatus, verifyAndClose };
}
