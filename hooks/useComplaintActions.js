import { useState, useCallback } from "react";
import { writeComplaintLog } from "../service/taskTrackingService";
import { getSessionCredentials } from "../service/api";
import { useRefreshStore } from "../store/refreshStore";

export function useComplaintActions({ onSuccess } = {}) {
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (payload) => {
      const { compCd, userCd } = getSessionCredentials();
      setBusy(true);
      try {
        const res = await writeComplaintLog({
          compcd: compCd,
          usercd: userCd, // sent as assigned_by_usercd (the user doing the action)
          ...payload,
        });
        if (!res?.success)
          return { ok: false, error: res?.error || "Action failed" };

        useRefreshStore.getState().refreshComplaints();
        onSuccess?.();

        return { ok: true };
      } catch (e) {
        return { ok: false, error: "Network error" };
      } finally {
        setBusy(false);
      }
    },
    [onSuccess],
  );

  const changeStatus = useCallback(
    (intno, lstatus, lremarks) =>
      run({
        complaintintno: intno,
        action: "Status Change",
        lstatus,
        lremarks: lremarks || "Status updated",
      }),
    [run],
  );

  // payload comes from the close dialog: { lremarks, llabour_cost, lmaterial_cost, lother_cost }
  const verifyAndClose = useCallback(
    (intno, payload = {}) =>
      run({
        complaintintno: intno,
        action: "Verify and Close",
        lremarks: "Verified and Closed",
        ...payload,
      }),
    [run],
  );

  return { busy, changeStatus, verifyAndClose };
}
