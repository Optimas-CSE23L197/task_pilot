import { Colors } from "./colors";

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const Radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };

export const Typography = {
  h1: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.text,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.text,
    letterSpacing: -0.2,
  },
  h3: { fontSize: 16, fontWeight: "600", color: Colors.text },
  body: { fontSize: 14, fontWeight: "400", color: Colors.text },
  bodyBold: { fontSize: 14, fontWeight: "600", color: Colors.text },
  caption: { fontSize: 12, fontWeight: "400", color: Colors.textSecondary },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textSecondary,
    letterSpacing: 0.2,
  },
};

export const Shadow = {
  sm: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  lg: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
};

export const STATUS_COLORS = {
  Open: { bg: Colors.primarySoft, fg: Colors.primary },
  Assigned: { bg: Colors.purpleSoft, fg: Colors.purple },
  "In Progress": { bg: Colors.warningSoft, fg: Colors.warning },
  "On Hold": { bg: "#F1F5F9", fg: Colors.textSecondary },
  Completed: { bg: Colors.successSoft, fg: Colors.success },
  Resolved: { bg: Colors.successSoft, fg: Colors.success },
  Closed: { bg: "#E2E8F0", fg: Colors.textSecondary },
  Reopened: { bg: Colors.dangerSoft, fg: Colors.danger },
  Cancelled: { bg: Colors.dangerSoft, fg: Colors.danger },
};

export const PRIORITY_COLORS = {
  Low: { bg: "#F1F5F9", fg: Colors.textSecondary },
  Medium: { bg: Colors.primarySoft, fg: Colors.primary },
  High: { bg: Colors.warningSoft, fg: Colors.warning },
  Critical: { bg: Colors.dangerSoft, fg: Colors.danger },
};
