// ==========================================
// CENTRAL (ADMIN) DRIVE TOKEN - FRONTEND ONLY
// ------------------------------------------
// All users upload into ONE admin Google Drive.
// The app exchanges the admin's refresh token for a short-lived
// access token (about 1 hour) and caches it.
// ==========================================

const TOKEN_URL = "https://oauth2.googleapis.com/token";
let companyCreds = null;

export const setGoogleCredentials = (creds) => {
  companyCreds = creds;
  cachedToken = null;
  inFlight = null;
};

export const clearGoogleCredentials = () => {
  companyCreds = null;
  cachedToken = null;
  inFlight = null;
};

let cachedToken = null;
let inFlight = null;

const refreshAccessToken = async () => {
  const clientId = companyCreds?.clientId;
  const clientSecret = companyCreds?.clientSecret;
  const refreshToken = companyCreds?.refreshToken;

  if (!clientId || !clientSecret || !refreshToken)
    throw new Error("Google Drive credentials missing, Please set them up");

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  }).toString();

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await response.json();

  if (!response.ok || !data.access_token) {
    throw new Error(
      `Google token refresh failed (${response.status}): ${
        data.error_description || data.error || "unknown error"
      }`,
    );
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3000) * 1000,
  };

  return cachedToken.token;
};

// Same name and shape as before, so googleDrive.service.js needs no change.
export const getGoogleAccessToken = async () => {
  // Reuse the token while it has more than 1 minute left
  if (cachedToken && cachedToken.expiresAt - Date.now() > 60 * 1000) {
    return cachedToken.token;
  }

  // Avoid parallel refreshes
  if (!inFlight) {
    inFlight = refreshAccessToken().finally(() => {
      inFlight = null;
    });
  }

  return inFlight;
};

export const clearGoogleAccessToken = () => {
  cachedToken = null;
};
