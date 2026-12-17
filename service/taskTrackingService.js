import { apiGet } from "./api";

const DASHBOARD = "dashboard.php";

// Timespan codes (lspc). Only S and P are confirmed.
export const TIMESPAN = { START: "S", PAUSE: "P" };

// ─── LIST (task / complaint share shape) ───────────────────────────────
export function listTasks({
  compcd,
  usercd,
  tome_by_me = "tome",
  filter_status = "",
  filter_prioritycd = 0,
  filter_assignedtocd = 0,
  filter_period = "", // "" | T | W | M
}) {
  return apiGet(DASHBOARD, {
    compcd,
    usercd,
    tc: "T",
    tome_byme: tome_by_me,
    filter_status,
    filter_prioritycd,
    filter_assignedtocd,
    filter_period,
  });
}

export function listComplaints({
  compcd,
  usercd,
  tome_by_me = "tome",
  filter_status = "",
  intno = 0,
  complaint_no = "",
  channel = "",
  requester_usercd = 0,
  prioritycd = 0,
  departmentcd = 0,
  assigned_tocd = 0,
  assetcd = 0,
  site_cd = 0,
  buildingcd = 0,
  floorcd = 0,
  zonecd = 0,
  roomcd = 0,
  status = "",
}) {
  return apiGet(DASHBOARD, {
    compcd,
    usercd,
    tc: "C",
    tome_byme: tome_by_me,
    filter_status,
    intno,
    complaint_no,
    channel,
    requester_usercd,
    prioritycd,
    departmentcd,
    assigned_tocd,
    assetcd,
    site_cd,
    buildingcd,
    floorcd,
    zonecd,
    roomcd,
    status,
  });
}

export function listOverdueTasks({
  compcd,
  usercd,
  overduemin = 0,
  fromdt,
  todt,
}) {
  return apiGet(DASHBOARD, {
    compcd,
    usercd,
    tc: "T",
    updtaklog: "OVERDUE",
    overduemin,
    fromdt,
    todt,
  });
}

// ─── TRACK (single item -> follow-up log) ──────────────────────────────
// Matches sir's URL: updtaklog=LIST&taskintno=..  (lstatus is optional)
export function trackTask({ compcd, taskintno, lstatus }) {
  return apiGet(DASHBOARD, {
    compcd,
    updtaklog: "LIST",
    taskintno,
    ...(lstatus !== undefined ? { lstatus } : {}),
  });
}

// ASSUMED: sir's URLs don't include a complaint LIST. Confirm the real params.
export function trackComplaint({ compcd, complaintintno }) {
  return apiGet(DASHBOARD, {
    compcd,
    updcomplaintlog: "LIST",
    complaintintno,
  });
}

// ─── MEDIA (Chat attachments stored in Google Drive) ───────────────────
// Only the Drive file ID and its details go to our API, never the file.
//   lmediatype     image | video | audio | doc
//   lmediaid       Google Drive file ID
//   lmedianame     file name
//   lmediamime     MIME type
//   lmediasize     bytes
//   lmediaduration seconds (audio / video, else 0)
//   ltranscript    voice-to-text result (audio only)
function addMediaParams(params, media) {
  Object.entries(media).forEach(([key, value]) => {
    if (value !== undefined) params[key] = value;
  });
}

// ─── MUTATIONS ─────────────────────────────────────────────────────────
// action: "Create" | "Assign" | "Status Change" | "Chat" | "Timespan" | "Verify and Close"
export function writeTaskLog({
  compcd,
  usercd,
  taskintno,
  action,
  assigntocd,
  role,
  lstatus,
  lremarks,
  lnarration,
  lspc,
  llabour_cost,
  lmaterial_cost,
  lother_cost,
  lmediatype,
  lmediaid,
  lmedianame,
  lmediamime,
  lmediasize,
  lmediaduration,
  ltranscript,
}) {
  const params = {
    compcd,
    assigned_by_usercd: usercd, // the user doing the action
    taskintno,
    updtaklog: action,
  };
  if (assigntocd !== undefined) params.assigntocd = assigntocd;
  if (role !== undefined) params.role = role;
  if (lstatus !== undefined) params.lstatus = lstatus;
  if (lremarks !== undefined) params.lremarks = lremarks;
  if (lnarration !== undefined) params.lnarration = lnarration;
  if (lspc !== undefined) params.lspc = lspc;
  if (llabour_cost !== undefined) params.llabour_cost = llabour_cost;
  if (lmaterial_cost !== undefined) params.lmaterial_cost = lmaterial_cost;
  if (lother_cost !== undefined) params.lother_cost = lother_cost;

  addMediaParams(params, {
    lmediatype,
    lmediaid,
    lmedianame,
    lmediamime,
    lmediasize,
    lmediaduration,
    ltranscript,
  });

  return apiGet(DASHBOARD, params);
}

export function writeComplaintLog({
  compcd,
  usercd,
  complaintintno,
  action,
  assigntocd,
  lstatus,
  lremarks,
  lnarration,
  lspc,
  llabour_cost,
  lmaterial_cost,
  lother_cost,
  lmediatype,
  lmediaid,
  lmedianame,
  lmediamime,
  lmediasize,
  lmediaduration,
  ltranscript,
}) {
  const params = {
    compcd,
    assigned_by_usercd: usercd,
    complaintintno,
    updcomplaintlog: action,
  };
  if (assigntocd !== undefined) params.assigntocd = assigntocd;
  if (lstatus !== undefined) params.lstatus = lstatus;
  if (lremarks !== undefined) params.lremarks = lremarks;
  if (lnarration !== undefined) params.lnarration = lnarration;
  if (lspc !== undefined) params.lspc = lspc;
  if (llabour_cost !== undefined) params.llabour_cost = llabour_cost;
  if (lmaterial_cost !== undefined) params.lmaterial_cost = lmaterial_cost;
  if (lother_cost !== undefined) params.lother_cost = lother_cost;

  addMediaParams(params, {
    lmediatype,
    lmediaid,
    lmedianame,
    lmediamime,
    lmediasize,
    lmediaduration,
    ltranscript,
  });

  return apiGet(DASHBOARD, params);
}

export function listComplaintsDashboard({
  compcd,
  usercd,
  tome_by_me,
  filter_status = "",
  filter_prioritycd = 0,
  filter_assignedtocd = 0,
  filter_period = "",
}) {
  return apiGet(DASHBOARD, {
    compcd,
    usercd,
    tc: "C",
    tome_byme: tome_by_me,
    filter_status,
    filter_prioritycd,
    filter_assignedtocd,
    filter_period,
  });
}
