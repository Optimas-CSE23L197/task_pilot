import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useTaskStore } from "../store/taskStore";
import { useComplaintStore } from "../store/complaintStore";

const handled = new Set(); // so the same tap isn't opened twice

export default function useNotificationRouting() {
  const router = useRouter();

  useEffect(() => {
    const open = async (response) => {
      const id = response?.notification?.request?.identifier;
      const d = response?.notification?.request?.content?.data;
      if (!d?.intno || handled.has(id)) return;
      handled.add(id);

      const intno = String(d.intno);
      try {
        if (d.type === "C") {
          await useComplaintStore.getState().fetchComplaintDetail(intno);
          router.push({ pathname: "/complaints/[id]", params: { id: intno } });
        } else {
          await useTaskStore
            .getState()
            .fetchTaskDetail(intno, { silent: true });
          router.push({ pathname: "/tasks/[id]", params: { id: intno } });
        }
      } catch (e) {
        console.warn("Open from notification failed:", e?.message || e);
      }
    };

    // App was closed and opened by tapping the notification
    Notifications.getLastNotificationResponseAsync().then((r) => r && open(r));
    // App was open or in the background
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}
