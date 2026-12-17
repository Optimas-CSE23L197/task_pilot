import { apiList, apiSave, getSessionCredentials, fail } from "./api";
import { writeComplaintLog } from "./taskTrackingService";
import {
  ENDPOINTS,
  AEDL,
  COMPLAINT_STATUS_UI_TO_API,
} from "../utils/apiConfig";
import {
  mapComplaintFromAPI,
  mapComplaintDetailFromAPI,
  buildComplaintEditPayload,
} from "../utils/mappers";

/* ── LIST ── */
export async function fetchComplaintsService({ showall = true } = {}) {
  const res = await apiList(
    ENDPOINTS.complaints,
    showall ? { showall: "Y" } : {},
  );
  if (!res.success) return res;

  const rawData = Array.isArray(res.data) ? res.data : [];
  const complaints = rawData.map(mapComplaintFromAPI).filter((c) => c !== null);
  return { success: true, complaints };
}

/* ── LIST SINGLE ── */
export async function fetchComplaintDetailService(intno) {
  const res = await apiList(ENDPOINTS.complaints, { intno });
  if (!res.success) return res;

  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (!row) return fail("Complaint not found");

  return {
    success: true,
    complaint: mapComplaintDetailFromAPI(row),
    raw: row,
  };
}

/* ── CREATE ── */
export async function createComplaintService(payload) {
  const apiParams = {
    channel: payload.channel || "web",
    requester_usercd: payload.requesterUserCd || payload.createdBy || "1",
    requester_name: payload.requesterName || "",
    requester_phone: payload.requesterPhone || "",
    requester_email: payload.requesterEmail || "",
    complaint_categorycd: payload.categorycd || "1",
    prioritycd: payload.prioritycd || "1",
    departmentcd: payload.departmentcd || "0",
    assigned_tocd: payload.assignedTo || "0",
    assigned_bycd: payload.assignedBy || "0",
    assignment_mode: payload.assignmentMode || "manual",
    assetcd: payload.assetcd || "0",
    site_cd: payload.sitecd || "0",
    buildingcd: payload.buildingcd || "0",
    floorcd: payload.floorcd || "0",
    zonecd: payload.zonecd || "0",
    roomcd: payload.roomcd || "0",
    location_id: payload.locationId || "",
    title: payload.title || "",
    description: payload.description || "",
    status: payload.status || COMPLAINT_STATUS_UI_TO_API.Open,
    hold_reason: payload.holdReason || "",
    resolution_notes: payload.resolutionNotes || "",
    closed_by_type: payload.closedByType || "",
    closed_bycd: payload.closedBycd || "0",
    sla_policycd: payload.slaPolicycd || "1",
    response_due_at: payload.responseDueAt || "",
    resolution_due_at: payload.resolutionDueAt || "",
    first_response_at: payload.firstResponseAt || "",
    resolved_at: payload.resolvedAt || "",
    closed_at: payload.closedAt || "",
    auto_close_at: payload.autoCloseAt || "",
    sla_paused_at: payload.slaPausedAt || "",
    sla_paused_minutes: payload.slaPausedMinutes || "0",
    response_breached_yn: payload.responseBreachedYn || "N",
    resolution_breached_yn: payload.resolutionBreachedYn || "N",
    escalation_level: payload.escalationLevel || "0",
    last_escalated_at: payload.lastEscalatedAt || "",
    reopen_count: payload.reopenCount || "0",
    is_repeatyn: payload.isRepeatYn || "N",
    labour_cost: payload.labourCost || "0",
    material_cost: payload.materialCost || "0",
    other_cost: payload.otherCost || "0",
    rating_on5: payload.ratingOn5 || "0",
    usercd: payload.usercd || "1",
    activeyn: "Y",
  };

  return await apiSave(ENDPOINTS.complaints, AEDL.ADD, apiParams);
}

/* ── EDIT (full round-trip — no field wiping) ── */
export async function updateComplaintService(
  intno,
  payload,
  existingRaw = null,
) {
  let raw = existingRaw;
  if (!raw) {
    const detail = await fetchComplaintDetailService(intno);
    if (!detail.success) return detail;
    raw = detail.raw;
  }

  const merged = buildComplaintEditPayload(raw, payload);

  if (merged.status && COMPLAINT_STATUS_UI_TO_API[merged.status]) {
    merged.status = COMPLAINT_STATUS_UI_TO_API[merged.status];
  }

  return await apiSave(ENDPOINTS.complaints, AEDL.EDIT, { intno, ...merged });
}

/* ── ASSIGN ──
   1. dashboard.php Assign (sir's API): writes the follow-up log + moves status to "2. Assigned"
   2. If complaints.php still doesn't show the assignee, write it onto the row with a
      FRESH raw (so the edit keeps "2. Assigned" instead of reverting to Open).        */
export async function assignComplaintService(intno, assignedTo) {
  const { compCd, userCd } = getSessionCredentials();
  const target = String(assignedTo || "");

  const log = await writeComplaintLog({
    compcd: compCd,
    usercd: userCd, // sent as assigned_by_usercd
    complaintintno: intno,
    action: "Assign",
    assigntocd: target,
  });
  if (__DEV__) console.log("[complaint assign res]", JSON.stringify(log));
  if (!log?.success) return log;

  const detail = await fetchComplaintDetailService(intno);
  if (!detail.success) return { success: true }; // log saved, row check skipped

  if (__DEV__)
    console.log("[complaint raw assignee]", detail.raw?.assigned_tocd);
  if (String(detail.raw?.assigned_tocd ?? "") === target) {
    return { success: true };
  }

  return updateComplaintService(intno, { assignedTo: target }, detail.raw);
}

/* ── STATUS TRANSITION (full round-trip + timestamps) ── */
export async function transitionComplaintService(
  intno,
  nextStatus,
  reason = "",
  existingRaw = null,
) {
  const apiStatus = COMPLAINT_STATUS_UI_TO_API[nextStatus] || nextStatus;

  let raw = existingRaw;
  if (!raw) {
    const detail = await fetchComplaintDetailService(intno);
    if (!detail.success) return detail;
    raw = detail.raw;
  }

  const now = new Date().toISOString().slice(0, 19).replace("T", " ");

  const merged = buildComplaintEditPayload(raw, {
    status: apiStatus,
    holdReason: reason || raw.hold_reason || "",
    ...(apiStatus === COMPLAINT_STATUS_UI_TO_API["In Progress"] &&
    (!raw.started_at || raw.started_at.startsWith("0000"))
      ? { startedAt: now }
      : {}),
    ...(apiStatus === COMPLAINT_STATUS_UI_TO_API.Completed &&
    (!raw.completed_at || raw.completed_at.startsWith("0000"))
      ? { completedAt: now }
      : {}),
  });

  return await apiSave(ENDPOINTS.complaints, AEDL.EDIT, { intno, ...merged });
}

/* ── DELETE (deactivate) ── */
export async function deleteComplaintService(intno) {
  return await apiSave(ENDPOINTS.complaints, AEDL.DELETE, { intno });
}

/* ── ACTIVATE ── */
export async function activateComplaintService(intno) {
  return await apiSave(ENDPOINTS.complaints, AEDL.ACTIVATE, { intno });
}
