import { useEffect, useMemo } from "react";
import { useAuthStore } from "../store/authStore";
import { useTaskStore } from "../store/taskStore";
import { useMasterStore } from "../store/masterStore";
import { deriveTaskOptions } from "../utils/taskForm";

const normalize = (arr) =>
  (arr ?? []).map((o) =>
    typeof o === "object"
      ? { ...o, id: String(o.id), name: String(o.name) }
      : { id: String(o), name: String(o) },
  );

export function useTaskFormOptions() {
  const user = useAuthStore((s) => s.user);
  const rawTasks = useTaskStore((s) => s.rawTasks);
  const fetchTasks = useTaskStore((s) => s.fetchTasks); // ⬅️ NEW

  const users = useMasterStore((s) => s.users);
  const departments = useMasterStore((s) => s.departments);
  const assets = useMasterStore((s) => s.assets);
  const rooms = useMasterStore((s) => s.rooms);
  const priorities = useMasterStore((s) => s.priorities);
  const complaints = useMasterStore((s) => s.complaints);
  const categories = useMasterStore((s) => s.categories);
  const schedules = useMasterStore((s) => s.schedules); // ⬅️ NEW (if master exposes it)
  const loading = useMasterStore((s) => s.isLoading);
  const error = useMasterStore((s) => s.error);
  const fetchMaster = useMasterStore((s) => s.fetchMaster);

  useEffect(() => {
    if (!user) return;
    fetchMaster();
    // Seed rawTasks so `deriveTaskOptions` has data on ANY screen
    if (!rawTasks?.length) fetchTasks();
  }, [user?.id, fetchMaster, fetchTasks, rawTasks?.length]);

  const options = useMemo(() => {
    const derived = deriveTaskOptions(rawTasks, user);
    return {
      ...derived,
      users: users.length ? normalize(users) : normalize(derived.users),
      departments: departments.length
        ? normalize(departments)
        : normalize(derived.departments),
      assets: assets.length ? normalize(assets) : normalize(derived.assets),
      rooms: rooms.length ? normalize(rooms) : normalize(derived.rooms),
      priorities: priorities.length
        ? normalize(priorities)
        : normalize(derived.priorities),
      complaints: complaints.length
        ? normalize(complaints)
        : normalize(derived.complaints),
      // ⬇️ schedules were previously left as raw derived strings — normalize so
      //    TaskFormModal / formToTaskPayload get a consistent { id, name } shape.
      schedules: schedules?.length
        ? normalize(schedules)
        : normalize(derived.schedules),
    };
  }, [
    rawTasks,
    user,
    users,
    departments,
    assets,
    rooms,
    priorities,
    complaints,
    categories,
    schedules,
  ]);

  return {
    options,
    loading,
    error,
    reload: () => fetchMaster({ force: true }),
  };
}
