/* ───────── helpers ───────── */
const formatDate = (dateStr) => {
  if (!dateStr || String(dateStr).startsWith("0000")) return null;
  return new Date(String(dateStr).replace(" ", "T")).toISOString();
};

const rawDt = (s) => (!s || String(s).startsWith("0000") ? "" : String(s).slice(0, 16));
const yn = (v) => (v === "Y" ? "Yes" : v === "N" ? "No" : "—");
const money = (v) => Number(v || 0);

const cleanStatus = (status) => {
  if (!status) return "Open";
  const clean = String(status).replace(/^\d+\.\s*/, "");
  if (clean === "Work-in-Progress") return "In Progress";
  if (clean === "Verified and Closed") return "Closed";
  return clean;
};

/* ───────── TASK (list) ───────── */
export const mapTaskFromAPI = (apiData) => {
  if (!apiData || apiData.activeyn !== "Y") return null;

  return {
    id: apiData.task_no,
    taskNo: apiData.task_no,
    intno: String(apiData.intno),
    title: apiData.description || "No Description",
    description: apiData.description || "",
    type: apiData.task_type,
    schedule: apiData.schedule_name || "None",
    department: apiData.department_name || "General",
    departmentcd: String(apiData.departmentcd ?? "1"),
    status: cleanStatus(apiData.status),
    priority: apiData.priority_name || "Medium",
    prioritycd: String(apiData.prioritycd ?? "1"),

    createdBy: String(apiData.assigned_by_usercd ?? ""),
    createdByName: apiData.assigned_by_user_name ?? "",
    assignedTo:
        apiData.assignedtocd !== "" && apiData.assignedtocd !== "0"
            ? String(apiData.assignedtocd)
            : null,
    assignedToName: apiData.assignedto_name ?? "",

    createdAt: formatDate(apiData.scheduled_start_at),
    scheduledAt: formatDate(apiData.scheduled_start_at),
    startedAt: formatDate(apiData.started_at),
    completedAt: formatDate(apiData.completed_at),

    asset: apiData.asset_name ?? null,
    assetcd: String(apiData.assetcd ?? "0"),
    room: apiData.room_name ?? null,
    roomcd: String(apiData.roomcd ?? "0"),
    locationId: apiData.location_id ?? "",
    completionNotes: apiData.completion_notes ?? "",
    activeyn: apiData.activeyn,

    timeline: [],
    remarks: [],
  };
};

/* ───────── TASK (detail) ───────── */
export const mapTaskDetailFromAPI = (a) => ({
  ...mapTaskFromAPI({ ...a, activeyn: "Y" }),
  taskNo: a.task_no,
  scheduledAt: rawDt(a.scheduled_start_at),
  startedAt: rawDt(a.started_at),
  completedAt: rawDt(a.completed_at),
  createdBy: String(a.assigned_by_usercd ?? ""),
  createdByName: a.assigned_by_user_name ?? "",
  relatedComplaint: a.related_complaint_no
      ? `${a.related_complaint_no}${a.related_complaint_title ? " · " + a.related_complaint_title : ""}`
      : "",
  relatedComplaintIntno: String(a.related_complaint_intno ?? "0"),
  approvalRequired: yn(a.requires_approval_yn),
  requires_approval_yn: a.requires_approval_yn,
  approvedBy: a.approvedbycd && a.approvedbycd !== "0" ? String(a.approvedbycd) : "",
  approvedByName: a.approvedby_name ?? "",
  verificationRequired: yn(a.requires_verification_yn),
  requires_verification_yn: a.requires_verification_yn,
  verifiedAt: rawDt(a.verified_at),
  verifiedByName: a.verified_by_name ?? "",
  completionNotes: a.completion_notes ?? "",
  labourCost: money(a.labour_cost),
  materialCost: money(a.material_cost),
  otherCost: money(a.other_cost),
  totalCost: money(a.labour_cost) + money(a.material_cost) + money(a.other_cost),
  sla_policycd: String(a.sla_policycd ?? "0"),
  escalation_level: String(a.escalation_level ?? "0"),
  is_overdue_yn: a.is_overdue_yn ?? "N",
  schedulecd: String(a.schedulecd ?? "0"),
  raw: a,
});

/* ───────── TASK reverse mapper ───────── */
export const buildTaskEditPayload = (existingRaw, uiChanges) => {
  const raw = existingRaw || {};
  const merged = {
    ...raw,
    description: uiChanges.title ?? uiChanges.description ?? raw.description,
    prioritycd: uiChanges.prioritycd ?? raw.prioritycd,
    departmentcd: uiChanges.departmentcd ?? raw.departmentcd,
    status: uiChanges.status ?? raw.status,
    assignedtocd:
        uiChanges.assignedTo !== undefined ? uiChanges.assignedTo : raw.assignedtocd,
    scheduled_start_at: uiChanges.scheduledAt ?? raw.scheduled_start_at,
    completion_notes: uiChanges.completionNotes ?? raw.completion_notes,
    labour_cost: uiChanges.labourCost ?? raw.labour_cost,
    material_cost: uiChanges.materialCost ?? raw.material_cost,
    other_cost: uiChanges.otherCost ?? raw.other_cost,
    started_at: uiChanges.startedAt ?? raw.started_at,
    completed_at: uiChanges.completedAt ?? raw.completed_at,
    verified_at: uiChanges.verifiedAt ?? raw.verified_at,
  };

  const {
    task_no,
    schedule_name,
    priority_name,
    department_name,
    assigned_by_user_name,
    assignedto_name,
    related_complaint_no,
    related_complaint_title,
    asset_name,
    room_name,
    sla_policy_name,
    approvedby_name,
    verified_by_name,
    user_name,
    activeyn,
    ...clean
  } = merged;

  return clean;
};

/* ───────── COMPLAINT (list / detail base) — SINGLE declaration ───────── */
export const mapComplaintFromAPI = (apiData) => {
  if (!apiData || apiData.activeyn !== "Y") return null;

  const hasAssigned = apiData.assigned_tocd && apiData.assigned_tocd !== "0";
  const hasAssignedBy = apiData.assigned_bycd && apiData.assigned_bycd !== "0";
  const hasDept = apiData.departmentcd && apiData.departmentcd !== "0";
  const hasPriority = apiData.prioritycd && apiData.prioritycd !== "0";

  return {
    id: apiData.complaint_no,
    complaintNo: apiData.complaint_no,
    intno: String(apiData.intno),
    title: apiData.title || "No Title",
    description: apiData.description || "",
    channel: apiData.channel || "web",

    /* Category / Priority / Department */
    category: apiData.complaint_category_name || "General",
    categorycd: String(apiData.complaint_categorycd ?? "0"),
    priority: hasPriority ? apiData.priority_name || "Medium" : null,
    prioritycd: String(apiData.prioritycd ?? "0"),
    department: hasDept ? apiData.department_name || "—" : null,
    departmentcd: String(apiData.departmentcd ?? "0"),
    status: cleanStatus(apiData.status),

    /* People */
    requesterUserCd: String(apiData.requester_usercd ?? ""),
    requesterUserName: apiData.requester_user_name ?? "",
    requesterName: apiData.requester_name ?? "",
    requesterPhone: apiData.requester_phone ?? "",
    requesterEmail: apiData.requester_email ?? "",

    assignedTo: hasAssigned ? String(apiData.assigned_tocd) : null,
    assignedToName: apiData.assigned_to_name ?? "",
    assignedBy: hasAssignedBy ? String(apiData.assigned_bycd) : null,
    assignedByName: apiData.assigned_by_name ?? "",
    assignmentMode: apiData.assignment_mode ?? null,

    /* Asset */
    asset: apiData.asset_name ?? null,
    assetcd: String(apiData.assetcd ?? "0"),

    /* Location hierarchy */
    site: apiData.site_name ?? null,
    sitecd: String(apiData.site_cd ?? "0"),
    building: apiData.building_name ?? null,
    buildingcd: String(apiData.buildingcd ?? "0"),
    floor: apiData.floor_name ?? null,
    floorcd: String(apiData.floorcd ?? "0"),
    zone: apiData.zone_name ?? null,
    zonecd: String(apiData.zonecd ?? "0"),
    room: apiData.room_name ?? null,
    roomcd: String(apiData.roomcd ?? "0"),
    locationId: apiData.location_id ?? "",

    /* Dates */
    createdAt: formatDate(apiData.created_at),
    updatedAt: formatDate(apiData.updated_at),
    scheduledAt: formatDate(apiData.scheduled_start_at),
    startedAt: formatDate(apiData.started_at),
    completedAt: formatDate(apiData.completed_at),

    /* SLA */
    slaPolicy: apiData.sla_policy_name ?? null,
    slaPolicycd: apiData.sla_policycd != null ? String(apiData.sla_policycd) : null,
    responseDueAt: formatDate(apiData.response_due_at),
    resolutionDueAt: formatDate(apiData.resolution_due_at),
    firstResponseAt: formatDate(apiData.first_response_at),
    resolvedAt: formatDate(apiData.resolved_at),
    closedAt: formatDate(apiData.closed_at),
    slaPausedAt: formatDate(apiData.sla_paused_at),
    slaPausedMinutes: Number(apiData.sla_paused_minutes || 0),
    responseBreached: apiData.response_breached_yn === "Y",
    resolutionBreached: apiData.resolution_breached_yn === "Y",
    isOverdue:
        apiData.response_breached_yn === "Y" || apiData.resolution_breached_yn === "Y",
    escalationLevel: Number(apiData.escalation_level || 0),
    reopenCount: Number(apiData.reopen_count || 0),
    isRepeat: apiData.is_repeatyn === "Y",

    /* Notes / resolution */
    holdReason: apiData.hold_reason ?? "",
    resolutionNotes: apiData.resolution_notes ?? "",
    closedByType: apiData.closed_by_type ?? null,
    closedBycd: apiData.closed_bycd != null ? String(apiData.closed_bycd) : null,
    closedByName: apiData.closed_by_name ?? "",

    /* Costs */
    labourCost: money(apiData.labour_cost),
    materialCost: money(apiData.material_cost),
    otherCost: money(apiData.other_cost),
    totalCost: money(apiData.total_cost),
    ratingOn5: apiData.rating_on5 != null ? Number(apiData.rating_on5) : null,

    /* Time tracking */
    estimatedMinutes: Number(apiData.estimated_minutes_required || 0),
    totalMinutesTaken: Number(apiData.tot_minutes_taken || 0),

    activeyn: apiData.activeyn,
    createdBy: String(apiData.usercd ?? ""),
    createdByName: apiData.user_name ?? "",

    timeline: [],
    remarks: [],
  };
};

/* ───────── COMPLAINT (detail) — keeps raw + zero-sentinel helpers ───────── */
export const mapComplaintDetailFromAPI = (a) => ({
  ...mapComplaintFromAPI({ ...a, activeyn: "Y" }),

  /* raw-string dates for form fields */
  scheduledAtRaw: rawDt(a.scheduled_start_at),
  startedAtRaw: rawDt(a.started_at),
  completedAtRaw: rawDt(a.completed_at),
  responseDueAtRaw: rawDt(a.response_due_at),
  resolutionDueAtRaw: rawDt(a.resolution_due_at),
  firstResponseAtRaw: rawDt(a.first_response_at),
  resolvedAtRaw: rawDt(a.resolved_at),
  closedAtRaw: rawDt(a.closed_at),
  slaPausedAtRaw: rawDt(a.sla_paused_at),

  /* banner flags */
  approvalNotNeeded: true,
  verificationNotNeeded: true,

  raw: a,
});

/* ───────── COMPLAINT reverse mapper (used by EDIT) ───────── */
export const buildComplaintEditPayload = (existingRaw, uiChanges) => {
  const raw = existingRaw || {};
  const merged = {
    ...raw,
    channel: uiChanges.channel ?? raw.channel,
    requester_usercd: uiChanges.requesterUserCd ?? raw.requester_usercd,
    requester_name: uiChanges.requesterName ?? raw.requester_name,
    requester_phone: uiChanges.requesterPhone ?? raw.requester_phone,
    requester_email: uiChanges.requesterEmail ?? raw.requester_email,
    complaint_categorycd: uiChanges.categorycd ?? raw.complaint_categorycd,
    prioritycd: uiChanges.prioritycd ?? raw.prioritycd,
    departmentcd: uiChanges.departmentcd ?? raw.departmentcd,
    assigned_tocd:
        uiChanges.assignedTo !== undefined ? uiChanges.assignedTo : raw.assigned_tocd,
    assigned_bycd: uiChanges.assignedBy ?? raw.assigned_bycd,
    assignment_mode: uiChanges.assignmentMode ?? raw.assignment_mode,
    assetcd: uiChanges.assetcd ?? raw.assetcd,
    site_cd: uiChanges.sitecd ?? raw.site_cd,
    buildingcd: uiChanges.buildingcd ?? raw.buildingcd,
    floorcd: uiChanges.floorcd ?? raw.floorcd,
    zonecd: uiChanges.zonecd ?? raw.zonecd,
    roomcd: uiChanges.roomcd ?? raw.roomcd,
    location_id: uiChanges.locationId ?? raw.location_id,
    title: uiChanges.title ?? raw.title,
    description: uiChanges.description ?? raw.description,
    status: uiChanges.status ?? raw.status,
    hold_reason: uiChanges.holdReason ?? raw.hold_reason,
    resolution_notes: uiChanges.resolutionNotes ?? raw.resolution_notes,
    closed_by_type: uiChanges.closedByType ?? raw.closed_by_type,
    closed_bycd: uiChanges.closedBycd ?? raw.closed_bycd,
    sla_policycd: uiChanges.slaPolicycd ?? raw.sla_policycd,
    response_due_at: uiChanges.responseDueAt ?? raw.response_due_at,
    resolution_due_at: uiChanges.resolutionDueAt ?? raw.resolution_due_at,
    first_response_at: uiChanges.firstResponseAt ?? raw.first_response_at,
    resolved_at: uiChanges.resolvedAt ?? raw.resolved_at,
    closed_at: uiChanges.closedAt ?? raw.closed_at,
    auto_close_at: uiChanges.autoCloseAt ?? raw.auto_close_at,
    sla_paused_at: uiChanges.slaPausedAt ?? raw.sla_paused_at,
    sla_paused_minutes: uiChanges.slaPausedMinutes ?? raw.sla_paused_minutes,
    response_breached_yn: uiChanges.responseBreachedYn ?? raw.response_breached_yn,
    resolution_breached_yn:
        uiChanges.resolutionBreachedYn ?? raw.resolution_breached_yn,
    escalation_level: uiChanges.escalationLevel ?? raw.escalation_level,
    last_escalated_at: uiChanges.lastEscalatedAt ?? raw.last_escalated_at,
    reopen_count: uiChanges.reopenCount ?? raw.reopen_count,
    is_repeatyn: uiChanges.isRepeatYn ?? raw.is_repeatyn,
    labour_cost: uiChanges.labourCost ?? raw.labour_cost,
    material_cost: uiChanges.materialCost ?? raw.material_cost,
    other_cost: uiChanges.otherCost ?? raw.other_cost,
    rating_on5: uiChanges.ratingOn5 ?? raw.rating_on5,
    usercd: uiChanges.usercd ?? raw.usercd,
  };

  /* Strip read-only / server-computed fields */
  const {
    scheduled_start_at,
    complaint_no,
    complaint_category_name,
    priority_name,
    department_name,
    requester_user_name,
    assigned_to_name,
    assigned_by_name,
    closed_by_name,
    sla_policy_name,
    asset_name,
    site_name,
    building_name,
    floor_name,
    zone_name,
    room_name,
    user_name,
    activeyn,
    total_cost,
    created_at,
    updated_at,
    deleted_at,
    started_at,
    completed_at,
    current_startdttm,
    current_pausedttm,
    estimated_minutes_required,
    tot_minutes_taken,
    ...clean
  } = merged;

  return clean;
};