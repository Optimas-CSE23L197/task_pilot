import { useEffect, useMemo } from "react";
import { useTrackingStore } from "../store/trackingStore";

export function useTrackItem(
  kind /* "task" | "complaint" */,
  intno,
  { auto = true } = {},
) {
  const key = `${kind}:${intno}`;
  const entry = useTrackingStore((s) => s.byKey[key]);
  const load = useTrackingStore((s) => s.load);

  // reload every time the modal opens (cached data stays visible meanwhile)
  useEffect(() => {
    if (auto && intno != null) load(kind, intno, { force: true });
  }, [auto, kind, intno, load]);

  return useMemo(
    () => ({
      loading: !!entry?.loading,
      error: entry?.error ?? null,
      data: entry?.data ?? null,
      refresh: () => load(kind, intno, { force: true }),
    }),
    [entry, kind, intno, load],
  );
}
