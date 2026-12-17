import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { useAuthStore } from "../store/authStore";

import { useAttendanceStore, attendanceKey } from "../store/attendanceStore";

import { localDateKey } from "../service/attendanceService";

export default function useTodayAttendance() {
  const [date, setDate] = useState(() => localDateKey());

  const compcd = useAuthStore(
    (state) => state.user?.compcd ?? state.company?.id,
  );

  const usercd = useAuthStore((state) => state.user?.usercd ?? state.user?.id);

  const hydrated = useAttendanceStore((state) => state.hydrated);

  useEffect(() => {
    let timer;

    const refreshDate = () => {
      clearTimeout(timer);

      const now = new Date();

      setDate(localDateKey(now));

      const midnight = new Date(now);

      midnight.setHours(24, 0, 0, 0);

      const delay = midnight.getTime() - now.getTime();

      // Automatically refresh at midnight.
      timer = setTimeout(refreshDate, Math.max(delay + 100, 100));
    };

    refreshDate();

    // Refresh whenever the app returns
    // from the background.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        refreshDate();
      }
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  const key = attendanceKey(compcd, usercd, date);

  const inTime = useAttendanceStore(
    (state) => state.records[key]?.inTime ?? null,
  );

  const outTime = useAttendanceStore(
    (state) => state.records[key]?.outTime ?? null,
  );

  return {
    key,
    date,
    inTime,
    outTime,

    ready: hydrated && !!key,

    punchedIn: !!inTime,

    punchedOut: !!outTime,

    complete: !!inTime && !!outTime,
  };
}
