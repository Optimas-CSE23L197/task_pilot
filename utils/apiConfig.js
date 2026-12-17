export const API_CONFIG = {
  BASE_URL: "https://taskpilotws.abatechcal.com/",
  // BASE_URL: "https://abatechcal.com/taskpilotws/",
  API_PASS: "7765",
  TIMEOUT: 15000,
};

export const TEST_CREDENTIALS = {
  compCd: 1,
  userCd: 1,
};

/* Public (pre-login) endpoints — no compcd, no token */
export const PUBLIC_ENDPOINTS = {
  loginCompany: "logincompany.php",
  loginUser: "loginuser.php",
};

/* Authenticated endpoints — need compcd */
export const ENDPOINTS = {
  tasks: "tasks.php",
  complaints: "complaints.php",
};

export const AEDL = {
  ADD: "A",
  EDIT: "E",
  DELETE: "D",
  LIST: "L",
  ACTIVATE: "U",
};

/* Canonical task statuses returned by the API */
export const TASK_STATUS = {
  OPEN: "1. Open",
  ASSIGNED: "2. Assigned",
  IN_PROGRESS: "3. Work-in-Progress",
  COMPLETED: "4. Completed",
  CLOSED: "5. Verified and Closed",
};

/* UI label → API status */
export const STATUS_UI_TO_API = {
  Open: TASK_STATUS.OPEN,
  Assigned: TASK_STATUS.ASSIGNED,
  "In Progress": TASK_STATUS.IN_PROGRESS,
  Completed: TASK_STATUS.COMPLETED,
  Closed: TASK_STATUS.CLOSED,
};

/* API status → UI label */
export const STATUS_API_TO_UI = {
  [TASK_STATUS.OPEN]: "Open",
  [TASK_STATUS.ASSIGNED]: "Assigned",
  [TASK_STATUS.IN_PROGRESS]: "In Progress",
  [TASK_STATUS.COMPLETED]: "Completed",
  [TASK_STATUS.CLOSED]: "Closed",
};

/* Complaints share the same 5 statuses as tasks */
export const COMPLAINT_STATUS = {
  OPEN: "1. Open",
  ASSIGNED: "2. Assigned",
  IN_PROGRESS: "3. Work-in-Progress",
  COMPLETED: "4. Completed",
  CLOSED: "5. Verified and Closed",
};

export const COMPLAINT_STATUS_UI_TO_API = {
  Open: COMPLAINT_STATUS.OPEN,
  Assigned: COMPLAINT_STATUS.ASSIGNED,
  "In Progress": COMPLAINT_STATUS.IN_PROGRESS,
  Completed: COMPLAINT_STATUS.COMPLETED,
  Closed: COMPLAINT_STATUS.CLOSED,
};

export const COMPLAINT_STATUS_API_TO_UI = {
  [COMPLAINT_STATUS.OPEN]: "Open",
  [COMPLAINT_STATUS.ASSIGNED]: "Assigned",
  [COMPLAINT_STATUS.IN_PROGRESS]: "In Progress",
  [COMPLAINT_STATUS.COMPLETED]: "Completed",
  [COMPLAINT_STATUS.CLOSED]: "Closed",
};
