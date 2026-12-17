import { useAuthStore } from "../store/authStore";
import { API_CONFIG, TEST_CREDENTIALS, AEDL } from "../utils/apiConfig";
import { useToastStore } from "../store/toastStore";

/* ── Show an error toast and return a failed result ──────────────
   Use in services for failures the API layer can't see
   (e.g. "Complaint not found", inactive account).               */
export function fail(message, extra = {}) {
  useToastStore.getState().showToast(message, "error");
  return { success: false, error: message, data: null, ...extra };
}

/* ── Session credentials (user -> company from login -> test fallback) ── */
export function getSessionCredentials() {
  try {
    const { user, company } = useAuthStore.getState();
    const compCd = user?.compcd ?? user?.compCd ?? company?.id;

    if (compCd && Number(compCd) > 0) {
      return {
        compCd,
        userCd: user?.usercd ?? user?.userCd ?? user?.id ?? null,
      };
    }
  } catch (err) {}

  return TEST_CREDENTIALS;
}

/* ── Params: drop undefined, null -> "", booleans -> Y/N ───────── */
function cleanParams(params = {}) {
  const out = {};
  Object.entries(params).forEach(([key, val]) => {
    if (val === undefined) return;
    if (val === null) {
      out[key] = "";
      return;
    }
    out[key] = typeof val === "boolean" ? (val ? "Y" : "N") : String(val);
  });
  return out;
}

/* ── Build URL with common params ─────────────────────────────── */
function buildUrl(endpoint, aedl, params) {
  const { compCd, userCd } = getSessionCredentials();
  const isWrite = aedl && aedl !== AEDL.LIST;

  const qs = new URLSearchParams({
    apipass: API_CONFIG.API_PASS,
    compcd: String(compCd),
    ...(aedl ? { aedl } : {}),
    ...(isWrite && userCd != null ? { usercd: String(userCd) } : {}),
    ...cleanParams(params), // caller can override compcd / usercd
  }).toString();

  return `${API_CONFIG.BASE_URL}${endpoint}?${qs}`;
}

/* ── Normalise any response body ─────────────────────────────── */
const LOOKS_LIKE_PHP_ERROR =
  /<b>\s*(warning|fatal|notice|parse)|fatal error|<html/i;

function normalize(res, json) {
  if (!res.ok) {
    return {
      success: false,
      error: `Server error (${res.status}). Please try again.`,
      data: null,
    };
  }
  if (typeof json === "string" && LOOKS_LIKE_PHP_ERROR.test(json)) {
    return {
      success: false,
      error: "Server error. Please try again.",
      data: null,
    };
  }

  // Plain-text replies from dashboard.php: "1Task Has been Assigned..." / "0Invalid ..."
  if (typeof json === "string") {
    const t = json.trim();
    if (t.startsWith("0")) {
      return {
        success: false,
        error: t.slice(1).trim() || "Request failed",
        data: null,
      };
    }
  }

  if (Array.isArray(json)) {
    return { success: true, data: json };
  }
  if (json && Array.isArray(json.message)) {
    const joined = json.message.join("\n"); // one message per line
    const success = joined.startsWith("1") || json.success === true;
    return {
      success,
      data: json,
      error: success ? null : joined.replace(/^0/, ""),
      raw: json.message,
    };
  }
  if (json && typeof json === "object") {
    if (json.error || json.status === false) {
      return {
        success: false,
        error: json.error || json.message || "Request failed",
        data: json,
      };
    }
    return { success: true, data: json };
  }
  return { success: true, data: json };
}

const humanizeError = (e) => {
  if (e?.name === "AbortError")
    return "Request timed out. Check your connection and try again.";
  if (/network request failed/i.test(e?.message || ""))
    return "Couldn't reach the server. Check your internet connection.";
  return "Something went wrong. Please try again.";
};

/* ── One GET for everything ──────────────────────────────────── */
async function get(url) {
  if (__DEV__)
    console.log("API", url.replace(/(apipass|password)=[^&]*/g, "$1=***"));

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT);

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    // read text first so HTML / PHP warnings don't throw a JSON parse error
    const raw = await res.text();
    let json;
    try {
      json = JSON.parse(raw);
    } catch {
      json = raw;
    }

    const result = normalize(res, json);

    // Any failed API call -> toast with the message the API returned
    if (!result.success) {
      useToastStore
        .getState()
        .showToast(result.error || "Something went wrong.", "error");
    }

    return result;
  } catch (e) {
    const errorMsg = humanizeError(e);
    useToastStore.getState().showToast(errorMsg, "error");
    return { success: false, error: errorMsg, data: null, raw: e };
  } finally {
    clearTimeout(t);
  }
}

/* ── LIST (aedl=L) ───────────────────────────────────────────── */
export async function apiList(endpoint, extra = {}) {
  return get(buildUrl(endpoint, AEDL.LIST, extra));
}

/* ── SAVE (ADD / EDIT / DELETE / ACTIVATE) ───────────────────── */
export async function apiSave(endpoint, aedl, payload = {}) {
  return get(buildUrl(endpoint, aedl, payload));
}

/* ── PLAIN GET: apipass + compcd + params, no aedl (dashboard.php) ── */
export async function apiGet(endpoint, params = {}) {
  return get(buildUrl(endpoint, null, params));
}

/* ── PUBLIC GET (pre-login: apipass + params only, no compcd/aedl) ── */
export async function apiPublic(endpoint, params = {}) {
  const qs = new URLSearchParams({
    apipass: API_CONFIG.API_PASS,
    ...cleanParams(params),
  }).toString();

  return get(`${API_CONFIG.BASE_URL}${endpoint}?${qs}`);
}
