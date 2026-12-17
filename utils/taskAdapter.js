const has = (v) =>
  v !== undefined && v !== null && v !== "" && v !== "0000-00-00 00:00:00";
const toNum = (v) => (has(v) ? Number(v) || 0 : 0);

// first non-empty value among candidate column names
const first = (row, keys) => {
  for (const k of keys) if (has(row?.[k])) return row[k];
  return undefined;
};

// Added Complaint fields to all keys
const TYPE_KEYS = ["updtaklog", "ltype", "logtype", "log_type", "type"];
const WHEN_KEYS = [
  "logdttm",
  "log_dttm",
  "created_at",
  "createdAt",
  "dttm",
  "logdttime",
];
const USER_KEYS = [
  "assigned_by_name",
  "user_name",
  "username",
  "by_user_name",
  "usernm",
  "user",
  "by_usernm",
];
const ASSIGNEE_KEYS = [
  "assigned_to_name",
  "assignee_name",
  "assignedto_name",
  "assigntonm",
];
const TEXT_KEYS = [
  "lremarks",
  "narration",
  "remarks",
  "lnarration",
  "chatmatter",
  "lchatmatter",
];
const CHAT_KEYS = [
  "lnarration",
  "chatmatter",
  "lchatmatter",
  "narration",
  "lremarks",
];

// "3. Work-in-Progress" -> "In Progress", "5. Verified and Closed" -> "Closed"
export const cleanStatus = (status) => {
  if (!status) return "Open";
  const clean = String(status)
    .replace(/^\s*\d+\.\s*/, "")
    .trim();
  if (clean === "Work-in-Progress") return "In Progress";
  if (clean === "Verified and Closed") return "Closed";
  return clean;
};

const rowsOf = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];

// ─── LOGS -> { timeline, remarks, extra } ─────────────────────────────
export function adaptTaskLogs(data) {
  const rows = rowsOf(data);
  const timeline = [];
  const remarks = [];

  rows.forEach((l, i) => {
    const type = String(first(l, TYPE_KEYS) ?? "Status Change");
    const id = first(l, ["logintno", "logid", "intno"]) ?? String(i);
    const createdAt = first(l, WHEN_KEYS);
    const user = first(l, USER_KEYS);

    if (type.toLowerCase() === "chat") {
      remarks.push({
        id: String(id),
        createdAt,
        authorName: user,
        text: first(l, CHAT_KEYS) ?? "",
      });
      return;
    }

    const total = first(l, [
      "tot_minutes_taken",
      "total_time",
      "totaltime",
      "minutes",
      "totalminutes",
    ]);
    timeline.push({
      id: String(id),
      type,
      createdAt,
      user, // the modal reads `user`
      actorName: user, // kept for older code
      assignedTo: first(l, ASSIGNEE_KEYS),
      narration: first(l, TEXT_KEYS) ?? "",
      start: first(l, [
        "startdttm",
        "current_startdttm",
        "start_at",
        "start",
        "startdttime",
      ]),
      pause: first(l, [
        "pausedttm",
        "current_pausedttm",
        "pause_at",
        "pause",
        "pausedttime",
      ]),
      end: first(l, ["enddttm", "end_at", "completed_at", "end", "enddttime"]),
      totalTime: has(total) ? Number(total) : undefined,
    });
  });

  const head = rows[0] || {};
  const extra = {};
  if (has(head.estimated_minutes_required))
    extra.estimatedMinutes = toNum(head.estimated_minutes_required);
  if (has(head.tot_minutes_taken))
    extra.totalMinutes = toNum(head.tot_minutes_taken);

  return { timeline, remarks, extra };
}

// ─── MAIN ADAPTER (kept for older callers) ────────────────────────────
export function adaptTask(head, logs = []) {
  if (!head) return null;
  const { timeline, remarks } = adaptTaskLogs(logs);

  const estimated = toNum(head.estimated_minutes_required);
  const total = toNum(head.tot_minutes_taken);

  return {
    id: head.intno ?? head.id,
    intno: String(head.intno ?? head.id ?? ""),
    taskNo: head.task_no ?? head.complaint_no ?? head.intno,
    complaintNo: head.complaint_no, // Added for Complaint modal
    status: cleanStatus(head.status ?? head.lstatus ?? head.current_status),
    description:
      head.description ?? head.title ?? head.complaints_description ?? "",
    scheduledAt: has(head.scheduled_start_at) ? head.scheduled_start_at : null,
    startedAt: has(head.started_at) ? head.started_at : null,
    completedAt: has(head.completed_at) ? head.completed_at : null,
    estimatedMinutes: estimated,
    totalMinutes: total,
    differenceMinutes: estimated ? Math.max(0, estimated - total) : 0,
    priority: head.priority_name ?? head.priority ?? "Normal",
    department: head.department_name ?? head.department ?? "General",
    assignedTo: head.assigned_to_name ?? null,
    timeline,
    remarks,
  };
}

export function adaptTaskResponse(data) {
  const rows = rowsOf(data);
  return rows.length ? adaptTask(rows[0], rows) : null;
}
