import { apiPublic } from "../service/api";
import { PUBLIC_ENDPOINTS } from "../utils/apiConfig";
import { useToastStore } from "../store/toastStore";

const unwrap = (data) => {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.message)) return data.message;
  return [];
};

// pulls the message the API sent, whatever shape it came in
const serverMessage = (data) => {
  if (typeof data === "string") return data.replace(/^[01]/, "").trim() || null;
  const parts = unwrap(data).filter((p) => typeof p === "string");
  if (!parts.length) {
    if (data && typeof data === "object") return data.error || null;
    return null;
  }
  return parts.join("\n").replace(/^[01]/, "").trim();
};

// show the message in the toast AND return it to the caller
const fail = (message) => {
  useToastStore.getState().showToast(message, "error");
  return { success: false, error: message };
};

const todayStr = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/* ── COMPANY LOGIN ──────────────────────────────────────────── */
export async function loginCompany({ name, password }) {
  const res = await apiPublic(PUBLIC_ENDPOINTS.loginCompany, {
    name,
    password,
  });
  if (!res.success) return res; // api.js already showed the toast

  const rows = Array.isArray(res.data) ? res.data : [res.data];
  const company = rows.find((r) => r && (r.compcd || r.compCd || r.id));
  if (!company) {
    return fail(serverMessage(res.data) || "Invalid company id or password");
  }

  if (company.activeyn && company.activeyn !== "Y") {
    return fail("This company account is inactive. Contact support.");
  }

  if (company.lockdt && company.lockdt < todayStr()) {
    return fail(`Access locked since ${company.lockdt}. Contact support`);
  }

  return { success: true, company };
}

/* ── EMPLOYEE LOGIN ─────────────────────────────────────────── */
export async function loginEmployee({ name, password, compcd }) {
  if (compcd == null) {
    return fail("Missing company id. Please log in to the company first.");
  }

  const res = await apiPublic(PUBLIC_ENDPOINTS.loginUser, {
    name,
    password,
    compcd: String(compcd),
  });
  if (!res.success) return res; // api.js already showed the toast

  const rows = Array.isArray(res.data) ? res.data : [res.data];
  const user = rows.find(
    (r) => r && (r.usercd != null || r.userCd != null || r.id != null),
  );
  if (!user) {
    return fail(serverMessage(res.data) || "Invalid username or password");
  }

  if (user.activeyn && user.activeyn !== "Y") {
    return fail("This user account is inactive. Contact your admin");
  }

  return { success: true, user };
}
