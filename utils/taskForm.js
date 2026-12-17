/*
 * Bridge between the Task API and TaskFormModal.
 *  taskToForm        detail task (mapTaskDetailFromAPI) -> form values
 *  formToTaskPayload form values -> payload for taskService
 *  taskEditExtras    payload -> extra EDIT params that buildTaskEditPayload doesn't cover
 *  deriveTaskOptions raw list rows -> dropdown options ({ id: code, name })
 */

const isNone = (v) =>
  v === undefined || v === null || v === "" || v === "0" || v === 0;
const cd = (v) => (isNone(v) ? "" : String(v));
const none0 = (v) => (isNone(v) ? "0" : String(v));
const cap = (s) => {
  const v = String(s || "regular");
  return v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
};

// "2026-12-01 16:48:00" | "2026-12-01T16:48" -> "2026-12-01 16:48"
const formDt = (v) => {
  if (!v || String(v).startsWith("0000")) return "";
  return String(v).replace("T", " ").slice(0, 16);
};

// "2026-12-01 16:48" -> "2026-12-01 16:48:00"
const apiDt = (s) => {
  const v = String(s || "").trim();
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v) ? `${v}:00` : v;
};

export const PRIORITY_COLOR = {
  high: "#DC2626",
  critical: "#DC2626",
  medium: "#D97706",
  low: "#16A34A",
};

/* ── API task -> form ─────────────────────────────────────────── */
export function taskToForm(task) {
  if (!task) return null;
  const raw = task.raw || {};
  const est = Number(
    raw.estimated_minutes_required || task.estimatedMinutes || 0,
  );

  return {
    intno: task.intno,
    taskNo: task.taskNo,
    status: raw.status || task.status, // "1. Open" (read-only label)

    scheduledAt: formDt(task.scheduledAt ?? raw.scheduled_start_at),
    createdBy: cd(task.createdBy),
    type: cap(raw.task_type ?? task.type),
    schedule: cd(raw.schedulecd ?? task.schedulecd),
    priority: cd(task.prioritycd),
    department: cd(task.departmentcd),
    estimatedMinutes: est > 0 ? String(est) : "",
    description: task.description || "",

    relatedComplaint: cd(
      raw.related_complaint_intno ?? task.relatedComplaintIntno,
    ),
    assignedTo: cd(task.assignedTo),

    asset: cd(task.assetcd),
    room: cd(task.roomcd),
    locationId: task.locationId || "",

    approvalRequired:
      (raw.requires_approval_yn ?? task.requires_approval_yn) === "Y"
        ? "Yes"
        : "No",
    approvedBy: cd(task.approvedBy),
    verificationRequired:
      (raw.requires_verification_yn ?? task.requires_verification_yn) === "Y"
        ? "Yes"
        : "No",

    // names + extras for read-only display
    createdByName: task.createdByName,
    assignedToName: task.assignedToName,
    approvedByName: task.approvedByName,
    completionNotes: task.completionNotes,
    labourCost: task.labourCost,
    materialCost: task.materialCost,
    otherCost: task.otherCost,
    totalCost: task.totalCost,
    verifiedAt: task.verifiedAt,
    verifiedByName: task.verifiedByName,
  };
}

/* ── form -> payload (keys match taskService create/update) ───── */
export function formToTaskPayload(f, userId) {
  const approval = f.approvalRequired === "Yes";
  return {
    type: String(f.type || "Regular").toLowerCase(),
    schedulecd: none0(f.schedule),
    description: f.description,
    prioritycd: f.priority,
    departmentcd: f.department,
    assignedBy: f.createdBy || userId,
    assignedTo: f.assignedTo || "",
    relatedComplaintIntno: none0(f.relatedComplaint),
    assetcd: none0(f.asset),
    roomcd: none0(f.room),
    locationId: f.locationId,
    requires_approval_yn: approval ? "Y" : "N",
    approvedbycd: approval ? none0(f.approvedBy) : "0",
    requires_verification_yn: f.verificationRequired === "Yes" ? "Y" : "N",
    scheduledAt: apiDt(f.scheduledAt),
    estimatedMinutes: f.estimatedMinutes,
  };
}

/* ── extra EDIT params (only for keys present in the payload) ─── */
export function taskEditExtras(p = {}) {
  const out = {};
  if (p.type !== undefined) out.task_type = p.type;
  if (p.schedulecd !== undefined) out.schedulecd = p.schedulecd;
  if (p.assignedBy !== undefined) out.assigned_by_usercd = p.assignedBy;
  if (p.relatedComplaintIntno !== undefined)
    out.related_complaint_intno = p.relatedComplaintIntno;
  if (p.assetcd !== undefined) out.assetcd = p.assetcd;
  if (p.roomcd !== undefined) out.roomcd = p.roomcd;
  if (p.locationId !== undefined) out.location_id = p.locationId;
  if (p.requires_approval_yn !== undefined)
    out.requires_approval_yn = p.requires_approval_yn;
  if (p.approvedbycd !== undefined) out.approvedbycd = p.approvedbycd;
  if (p.requires_verification_yn !== undefined)
    out.requires_verification_yn = p.requires_verification_yn;
  if (p.estimatedMinutes !== undefined && p.estimatedMinutes !== "") {
    out.estimated_minutes_required = p.estimatedMinutes; // param name assumed
  }
  return out;
}

/* ── dropdown options from the raw list rows ──────────────────── */
const collect = (pairs, sortById = false) => {
  const map = new Map();
  pairs.forEach(([id, name]) => {
    if (isNone(id)) return;
    const key = String(id);
    const prev = map.get(key);
    if (!prev) map.set(key, { id: key, name: name ? String(name) : key });
    else if (prev.name === key && name) prev.name = String(name);
  });
  const list = [...map.values()];
  return sortById
    ? list.sort((a, b) => Number(a.id) - Number(b.id))
    : list.sort((a, b) => a.name.localeCompare(b.name));
};

export function deriveTaskOptions(rows = [], user = null) {
  const r = rows || [];
  return {
    types: ["Regular", "Scheduled", "Emergency"],
    priorities: collect(
      r.map((x) => [x.prioritycd, x.priority_name]),
      true,
    ).map((p) => ({
      ...p,
      color: PRIORITY_COLOR[p.name.toLowerCase()],
    })),
    schedules: collect(r.map((x) => [x.schedulecd, x.schedule_name])),
    departments: collect(r.map((x) => [x.departmentcd, x.department_name])),
    assets: collect(r.map((x) => [x.assetcd, x.asset_name])),
    rooms: collect(r.map((x) => [x.roomcd, x.room_name])),
    complaints: collect(
      r.map((x) => [
        x.related_complaint_intno,
        x.related_complaint_no
          ? `${x.related_complaint_no}${x.related_complaint_title ? " · " + x.related_complaint_title : ""}`
          : null,
      ]),
    ),
    users: collect([
      ...(user ? [[user.id, user.name]] : []),
      ...r.flatMap((x) => [
        [x.assigned_by_usercd, x.assigned_by_user_name],
        [x.assignedtocd, x.assignedto_name],
        [x.approvedbycd, x.approvedby_name],
        [x.verified_bycd, x.verified_by_name],
        [x.usercd, x.user_name],
      ]),
    ]),
  };
}
