import {
  apiList,
  apiSave,
  apiGet,
  getSessionCredentials,
  fail,
} from "../service/api";
import { ENDPOINTS, AEDL, STATUS_UI_TO_API } from "../utils/apiConfig";
import {
  mapTaskFromAPI,
  mapTaskDetailFromAPI,
  mapComplaintFromAPI,
  buildTaskEditPayload,
} from "../utils/mappers";
import { taskEditExtras } from "../utils/taskForm";

const DASHBOARD = "dashboard.php";
const pad = (n) => String(n).padStart(2, "0");

// Local device time as "YYYY-MM-DD HH:mm:ss" (toISOString would shift to UTC)
const nowApi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/* ── LIST (master list) — always showall=N ── */
export async function fetchTasksService({ showall = "N" } = {}) {
  const res = await apiList(ENDPOINTS.tasks, { showall });
  if (!res.success) return res;

  const rawData = Array.isArray(res.data) ? res.data : [];
  const tasks = rawData.map(mapTaskFromAPI).filter((t) => t !== null);
  return { success: true, tasks, raw: rawData };
}

/* ── LIST SINGLE ── */
export async function fetchTaskDetailService(intno) {
  const res = await apiList(ENDPOINTS.tasks, { intno });
  if (!res.success) return res;

  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (!row) return fail("Task not found");

  return {
    success: true,
    task: mapTaskDetailFromAPI(row),
    raw: row,
  };
}

/* ── CREATE ── */
export async function createTaskService(payload) {
  const { userCd } = getSessionCredentials();

  const apiParams = {
    task_type: payload.type || "regular",
    schedulecd: payload.schedulecd || "0",
    description: payload.title || payload.description || "",
    prioritycd: payload.prioritycd || "1",
    departmentcd: payload.departmentcd || "1",
    status: payload.status || STATUS_UI_TO_API.Open,
    assigned_by_usercd: payload.assignedBy || userCd || "0",
    related_complaint_intno: payload.relatedComplaintIntno || "0",
    assetcd: payload.assetcd || "0",
    roomcd: payload.roomcd || "0",
    location_id: payload.locationId || "",
    requires_approval_yn: payload.requires_approval_yn || "N",
    approvedbycd: payload.approvedbycd || "0",
    requires_verification_yn: payload.requires_verification_yn || "N",
    scheduled_start_at: payload.scheduledAt || nowApi(),
    started_at: payload.startedAt || "",
    completed_at: payload.completedAt || "",
    verified_at: payload.verifiedAt || "",
    verified_bycd: payload.verifiedbycd || "0",
    sla_policycd: payload.sla_policycd || "0",
    is_overdue_yn: payload.is_overdue_yn || "N",
    escalation_level: payload.escalation_level || "0",
    completion_notes: payload.completionNotes || "",
    labour_cost: payload.labourCost || "0",
    material_cost: payload.materialCost || "0",
    other_cost: payload.otherCost || "0",
    activeyn: "Y",
    // usercd is added automatically from the login session
  };

  if (payload.assignedTo) apiParams.assignedtocd = payload.assignedTo;
  if (
    payload.estimatedMinutes !== undefined &&
    payload.estimatedMinutes !== ""
  ) {
    apiParams.estimated_minutes_required = payload.estimatedMinutes; // param name assumed
  }

  return await apiSave(ENDPOINTS.tasks, AEDL.ADD, apiParams);
}

/* ── EDIT (full round-trip) ── */
export async function updateTaskService(intno, payload, existingRaw = null) {
  let raw = existingRaw;
  if (!raw) {
    const detail = await fetchTaskDetailService(intno);
    if (!detail.success) return detail;
    raw = detail.raw;
  }

  const merged = {
    ...buildTaskEditPayload(raw, payload),
    ...taskEditExtras(payload), // schedule, asset, room, approval... from the form
  };

  if (merged.status && STATUS_UI_TO_API[merged.status]) {
    merged.status = STATUS_UI_TO_API[merged.status];
  }

  return await apiSave(ENDPOINTS.tasks, AEDL.EDIT, { intno, ...merged });
}

/* ── DELETE (deactivate) ── */
export async function deleteTaskService(intno, { forceUnassign = false } = {}) {
  if (forceUnassign) {
    const detail = await fetchTaskDetailService(intno);
    if (detail.success) {
      await apiSave(ENDPOINTS.tasks, AEDL.EDIT, {
        ...buildTaskEditPayload(detail.raw, { assignedTo: "" }),
        intno,
        assignedtocd: "",
      });
    }
  }
  return await apiSave(ENDPOINTS.tasks, AEDL.DELETE, { intno });
}

/* ── ACTIVATE ── */
export async function activateTaskService(intno) {
  return await apiSave(ENDPOINTS.tasks, AEDL.ACTIVATE, { intno });
}

/* ── TRANSITION STATUS ── */
export async function transitionTaskService(intno, nextStatus) {
  const apiStatus = STATUS_UI_TO_API[nextStatus] || nextStatus;
  const detail = await fetchTaskDetailService(intno);
  if (!detail.success) return detail;

  const merged = buildTaskEditPayload(detail.raw, {
    status: apiStatus,
    ...(apiStatus === STATUS_UI_TO_API["In Progress"] && !detail.raw.started_at
      ? { startedAt: nowApi() }
      : {}),
    ...(apiStatus === STATUS_UI_TO_API.Completed && !detail.raw.completed_at
      ? { completedAt: nowApi() }
      : {}),
  });

  return await apiSave(ENDPOINTS.tasks, AEDL.EDIT, { intno, ...merged });
}

/* ─────────────────────────────────────────────────────────────
   DASHBOARD-SCOPED LISTS
   These go through dashboard.php (tc=T / tc=C) with the same
   filters the Dashboard uses today, so tabs + chips keep working.
   ───────────────────────────────────────────────────────────── */

/* ── LIST tasks for the logged-in user (or any usercd you pass) ── */
export async function fetchUserTasksService({
  compcd,
  usercd,
  tome_by_me = "tome", // "tome" | "byme"
  filter_status = "",
  filter_prioritycd = 0,
  filter_assignedtocd = 0,
  filter_period = "", // "" | "T" | "W" | "M"
} = {}) {
  const res = await apiGet(DASHBOARD, {
    compcd,
    usercd,
    tc: "T",
    tome_byme: tome_by_me,
    filter_status,
    filter_prioritycd,
    filter_assignedtocd,
    filter_period,
  });
  if (!res?.success) return res;

  const rawData = Array.isArray(res.data) ? res.data : [];
  const tasks = rawData.map(mapTaskFromAPI).filter(Boolean);
  return { success: true, tasks, raw: rawData };
}

/* ── LIST complaints for the logged-in user (or any usercd you pass) ── */
export async function fetchUserComplaintsService({
  compcd,
  usercd,
  tome_by_me = "tome",
  filter_status = "",
  filter_prioritycd = 0,
  filter_assignedtocd = 0,
  filter_period = "",
} = {}) {
  const res = await apiGet(DASHBOARD, {
    compcd,
    usercd,
    tc: "C",
    tome_byme: tome_by_me,
    filter_status,
    filter_prioritycd,
    filter_assignedtocd,
    filter_period,
  });
  if (!res?.success) return res;

  const rawData = Array.isArray(res.data) ? res.data : [];
  const complaints = rawData.map(mapComplaintFromAPI).filter(Boolean);
  return { success: true, complaints, raw: rawData };
}
