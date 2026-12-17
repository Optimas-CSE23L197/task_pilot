// taskHelpers.js
export const BRAND = "#0B7BFF";
export const INK = "#16202E";
export const MUTED = "#6B7684";
export const LINE = "#E6E9EE";
export const SURFACE = "#F5F7FA";

// Labels = exactly what the backend stores / expects in lstatus
export const STATUS_LABEL = {
  Open: "1. Open",
  Assigned: "2. Assigned",
  "In Progress": "3. Work-in-Progress",
  Completed: "4. Completed",
  // "5" is missing in your image, but usually it's Verified/Closed.
  // I'll leave 5 out if it's not in the list, or map it to Closed if needed.
  Hold: "6. Hold",
  Cancelled: "7. Cancelled",
};

// All available statuses
export const ALL_STATUSES = [
  { id: "Open", name: STATUS_LABEL["Open"] },
  { id: "Assigned", name: STATUS_LABEL["Assigned"] },
  { id: "In Progress", name: STATUS_LABEL["In Progress"] },
  { id: "Completed", name: STATUS_LABEL["Completed"] },
  { id: "Hold", name: STATUS_LABEL["Hold"] },
  { id: "Cancelled", name: STATUS_LABEL["Cancelled"] },
];

export const STATUS_TONE = {
  Open: { fg: "#1D4ED8", bg: "#E8F0FE" },
  Assigned: { fg: "#6D28D9", bg: "#F0E9FE" },
  "In Progress": { fg: "#B45309", bg: "#FEF3C7" },
  Completed: { fg: "#047857", bg: "#DCF5EA" },
  Hold: { fg: "#B45309", bg: "#FEF3C7" }, // Orange-ish
  Cancelled: { fg: "#B91C1C", bg: "#FEE8E8" }, // Red-ish
  Closed: { fg: "#475569", bg: "#EAEEF3" },
};

export const pad = (n) => String(n).padStart(2, "0");

export const parse = (v) => {
  if (!v) return null;
  const d = new Date(String(v).replace(" ", "T"));
  return isNaN(d.getTime()) ? null : d;
};

export const ts = (v) => parse(v)?.getTime() ?? 0;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const fmt = (v) => {
  if (!v) return "—";
  const d = parse(v);
  if (!d) return String(v);
  let h = d.getHours();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${h}:${pad(d.getMinutes())} ${ap}`;
};

export const fmtShort = (v) => {
  const d = parse(v);
  if (!d) return v ? String(v) : "";
  let h = d.getHours();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${ap}`;
};

export const toNum = (v) =>
  v === undefined || v === null || v === "" ? 0 : Number(v) || 0;