// utils/status.js
// API statuses look like "3. Work-in-Progress", the app labels like "In Progress".
// Everything is reduced to one key so both always match.

export const statusKey = (s = "") => {
  const x = String(s)
    .toLowerCase()
    .replace(/^\d+\.\s*/, "") // strip "3. " prefix
    .replace(/[^a-z]/g, ""); // keep letters only

  if (!x) return "";

  // In Progress family
  if (
    x.includes("progress") ||
    x === "wip" ||
    x.includes("started") ||
    x.includes("ongoing") ||
    x.includes("working")
  )
    return "inprogress";

  // Closed family (includes Verify & Close)
  if (
    x.includes("closed") ||
    x.includes("verified") ||
    x.includes("verifyandclose") ||
    x.includes("verifyclose") ||
    x.includes("cancelled") ||
    x.includes("canceled")
  )
    return "closed";

  // Completed family (includes Resolved / Done)
  if (
    x.includes("complet") ||
    x.includes("resolved") ||
    x.includes("resolve") ||
    x.includes("done") ||
    x.includes("finished")
  )
    return "completed";

  // Assigned / To Do family
  if (
    x.includes("assign") ||
    x.includes("todo") ||
    x === "to" ||
    x.includes("pending")
  )
    return "assigned";

  // Open / New family
  if (x.includes("open") || x.includes("new") || x.includes("created"))
    return "open";

  return x;
};

// Does this task / complaint have the status shown on a chip?
export const matchesStatus = (item, uiStatus) =>
  statusKey(item?.status ?? item?.statusText ?? item?.uiStatus) ===
  statusKey(uiStatus);

// Any status text (e.g. from a dashboard card) -> the chip label, or 'All'
const LABEL = {
  open: "Open",
  assigned: "Assigned",
  inprogress: "In Progress",
  completed: "Completed",
  closed: "Closed",
};
export const uiStatusOf = (s) => LABEL[statusKey(s)] ?? "All";

export const isClosedStatus = (s) =>
  ["closed", "cancelled", "canceled"].includes(statusKey(s));