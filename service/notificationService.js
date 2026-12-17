import { Platform, Alert } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { apiGet } from "./api";

const DASHBOARD = "dashboard.php";
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const SEP = "|";
const isExpoToken = (t) => !!t && /^Expo(nent)?PushToken\[/.test(t);
const isExpoPushToken = (token) =>
  typeof token === "string" && /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);

// Stored value format:  "<deviceId>"  or  "<deviceId>|<ExpoPushToken>"
const packValue = (deviceId, token) =>
  token ? `${deviceId}${SEP}${token}` : String(deviceId);

const unpackValue = (raw) => {
  const s = raw ? String(raw) : "";
  const i = s.indexOf(SEP);
  if (i === -1) {
    return isExpoToken(s)
      ? { deviceid: null, token: s } // old row holding only a token
      : { deviceid: s || null, token: null };
  }
  const token = s.slice(i + 1);
  return {
    deviceid: s.slice(0, i) || null,
    token: isExpoToken(token) ? token : null,
  };
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// THIS PHONE'S STABLE DEVICE ID (null = unavailable)
export const getDeviceId = async () => {
  try {
    if (Platform.OS === "android") return Application.getAndroidId() || null;
    if (Platform.OS === "ios")
      return (await Application.getIosIdForVendorAsync()) || null;
    return null;
  } catch (e) {
    console.warn("[DEVICE ID] Failed:", e?.message || e);
    return null;
  }
};

// THIS PHONE'S EXPO PUSH TOKEN (null = unavailable, e.g. Firebase not set up)
export const getDevicePushToken = async () => {
  try {
    if (!Device.isDevice) {
      console.warn("[PUSH] Physical device required");
      return null;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    let { status } = await Notifications.getPermissionsAsync();

    if (status !== "granted") {
      ({ status } = await Notifications.requestPermissionsAsync());
    }

    if (status !== "granted") {
      console.warn("[PUSH] Permission denied");
      return null;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    if (!projectId) {
      throw new Error("Expo Project ID missing");
    }

    const { data } = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    console.log("[PUSH] Token generated:", !!data);

    return data;
  } catch (error) {
    console.warn("[PUSH] Token generation failed:", error.message);
    return null;
  }
};

// Backend: Saves the token and device ID
export const SaveDeviceToken = async ({ compcd, usercd, pushtoken }) => {
  if (!isExpoPushToken(pushtoken)) {
    throw new Error("Invalid Expo push token");
  }

  const deviceId = await getDeviceId();

  const res = await apiGet(DASHBOARD, {
    compcd,
    devtoken: "SAVE",
    usercd,
    pushtoken,
    platform: Platform.OS,
    deviceid: deviceId || "",
  });

  console.log("[DEVICE SAVE] Raw response:", JSON.stringify(res));

  const text = typeof res === "string" ? res : JSON.stringify(res ?? "");
  const ok = res?.success === true || /successfully updated/i.test(text);

  if (!ok) {
    throw new Error("Backend did not confirm token registration");
  }

  return res;
};

export const removeDeviceToken = ({ compcd, usercd }) =>
  apiGet(DASHBOARD, {
    compcd,
    devtoken: "REMOVE",
    usercd,
  });

// Returns [{ usercd, deviceid, token }]
export const getDeviceTokens = async ({ compcd, usercds }) => {
  const list = [
    ...new Set(
      []
        .concat(usercds ?? [])
        .filter((id) => id != null)
        .map((id) => String(id).trim())
        .filter((id) => id && id !== "0"),
    ),
  ].join(",");

  if (!list) {
    console.warn("[DEVICE GET] Empty user list");
    return [];
  }

  try {
    const res = await apiGet(DASHBOARD, {
      compcd,
      devtoken: "GET",
      usercds: list,
    });

    let d = res?.data ?? res;

    if (typeof d === "string") {
      try {
        d = JSON.parse(d);
      } catch (e) {
        console.error("[DEVICE GET] JSON parsing failed:", e);
        return [];
      }
    }

    if (Array.isArray(d?.data)) d = d.data;

    const rows = Array.isArray(d) ? d : d && typeof d === "object" ? [d] : [];

    const out = rows
      .map((r) => {
        const raw =
          r.pushtoken ?? r.token ?? r.devicetoken ?? r.push_token ?? null;
        return {
          usercd: String(r.usercd ?? r.user_cd ?? r.userCd ?? ""),
          deviceid: r.deviceid || null, // <-- Explicitly grab deviceid from DB
          token: unpackValue(raw).token, // <-- Just grab the token
        };
      })
      .filter((r) => r.usercd);

    return out;
  } catch (e) {
    console.error("[DEVICE GET] API failed:", e);
    throw e;
  }
};

// Login: match this phone with the device saved in the DB
export const checkDeviceOnLogin = async ({ compcd, usercd }) => {
  console.log("[DEVICE CHECK] Started:", { compcd, usercd });

  try {
    const myDeviceId = await getDeviceId();
    const pushToken = await getDevicePushToken();

    if (!myDeviceId || !pushToken) {
      console.warn("[DEVICE CHECK] Missing device ID or push token");
      return { ok: true, skipped: true };
    }

    const rows = await getDeviceTokens({ compcd, usercds: [String(usercd)] });
    const saved = rows.find((r) => r.usercd === String(usercd));

    // If no device ID is in the DB, or it matches our current device ID
    const isSameDevice = saved?.deviceid === myDeviceId || !saved?.deviceid;

    if (isSameDevice) {
      console.log(
        "[DEVICE CHECK] Same device or first login. Updating token if needed.",
      );
      if (saved?.token !== pushToken) {
        await SaveDeviceToken({ compcd, usercd, pushtoken: pushToken });
      }
      return { ok: true };
    }

    // NEW DEVICE FOUND - Ask the user for permission
    console.log(
      "[DEVICE CHECK] New device detected. Requesting user approval.",
    );

    const userApproved = await new Promise((resolve) => {
      Alert.alert(
        "New Device Detected",
        "You are logging in from a new device. Do you want to log out of the other device and continue here?",
        [
          { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
          {
            text: "Login Here",
            style: "destructive",
            onPress: () => resolve(true),
          },
        ],
        { cancelable: false },
      );
    });

    if (!userApproved) {
      throw new Error("Login cancelled: Device not authorized.");
    }

    // User approved. Remove the old device, then save the new one.
    console.log("[DEVICE CHECK] Removing old device and saving new one...");
    await removeDeviceToken({ compcd, usercd });
    await SaveDeviceToken({ compcd, usercd, pushtoken: pushToken });

    console.log("[DEVICE CHECK] New device registered successfully");
    return { ok: true };
  } catch (error) {
    console.warn("[DEVICE CHECK] Failed:", error.message);
    return { ok: false, error: error.message };
  }
};

export const clearDeviceOnLogout = async ({ compcd, usercd }) => {
  try {
    const myId = await getDeviceId();
    if (!myId) return;

    const rows = await getDeviceTokens({ compcd, usercds: [usercd] });
    const saved = rows.find((r) => r.usercd === String(usercd));

    // Only remove if the saved device matches THIS physical device
    if (saved?.deviceid === myId) {
      await removeDeviceToken({ compcd, usercd });
    }
  } catch (e) {
    console.warn("Device clear failed", e?.message || e);
  }
};

// SEND: GET tokens for the users, then push to each Expo token
export const notifyUsers = async ({
  compcd,
  comcd, // accepts old misspelled key too
  fromUsercd,
  usercds,
  title,
  body,
  data,
}) => {
  const cc = compcd ?? comcd;
  const ids = [
    ...new Set(
      []
        .concat(usercds ?? [])
        .filter((id) => id != null)
        .map(String),
    ),
  ].filter((id) => id && id !== "0");

  console.log("[NOTIFY] Sender:", fromUsercd);
  console.log("[NOTIFY] Target users:", ids);

  if (!ids.length) {
    console.log("[NOTIFY] Nothing to send (empty recipient list)");
    return { sent: 0 };
  }

  const rows = await getDeviceTokens({ compcd: cc, usercds: ids });
  const tokens = [...new Set(rows.map((r) => r.token).filter(isExpoPushToken))];

  console.log("[NOTIFY] Tokens found:", tokens.length);
  if (!tokens.length) return { sent: 0 };

  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(
      tokens.map((to) => ({
        to,
        title,
        body,
        data,
        sound: "default",
        channelId: "default",
      })),
    ),
  });

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(`Expo Push API failed: ${res.status}`);
  }

  const tickets = Array.isArray(json?.data)
    ? json.data
    : json?.data
      ? [json.data]
      : [];

  const sent = tickets.filter((ticket) => ticket.status === "ok").length;
  const failed = tickets.filter((ticket) => ticket.status === "error");

  console.log("[NOTIFY] Accepted:", sent);
  console.log("[NOTIFY] Failed:", failed.length);

  return {
    sent,
    failed: failed.length,
  };
};

export const buildTaskBody = ({ createdAt, status, assignedTo, note }) =>
  [
    createdAt && `Created: ${createdAt}`,
    status && `Status: ${status}`,
    assignedTo && `Assigned to: ${assignedTo}`,
    note && `Note: ${note}`,
  ]
    .filter(Boolean)
    .join("\n");
