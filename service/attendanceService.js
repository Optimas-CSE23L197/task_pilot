import * as Location from "expo-location";
import { apiSave } from "./api";
import { AEDL } from "../utils/apiConfig";
import { notifyUsers } from "./notificationService";
import { parseSavedItem } from "./taskNotify";

// The admin is always user 1 in every company
const ADMIN_USERCD = "1";

const pad = (n) => String(n).padStart(2, "0");

export const localDateKey = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const timeText = (d = new Date()) =>
  d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

const getMapUrl = async () => {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== "granted") return "";
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 6000),
      ),
    ]);

    return `https://www.google.com/maps?q=${pos.coords.latitude},${pos.coords.longitude}`;
  } catch {
    return "";
  }
};

// PUNCH ATTENDANCE
const punch = async (kind, { usercd, compcd, date = localDateKey() }) => {
  const mapurl = await getMapUrl();

  const res = await apiSave("attendance.php", AEDL.ADD, {
    intno: 0,
    staffcd: usercd,
    usercd,
    compcd,
    date,
    mapurl,
  });

  console.log(`attendance ${kind} response:`, JSON.stringify(res));

  return res;
};

export const markAttendanceIn = (args) => punch("in", args);
export const markAttendanceOut = (args) => punch("out", args);

export const notifyAdminAttendance = async ({
  compcd,
  actorUsercd,
  name,
  kind,
}) => {
  try {
    const now = new Date();
    await notifyUsers({
      compcd,
      fromUsercd: actorUsercd,
      usercds: [ADMIN_USERCD],
      title:
        kind === "in" ? "Attendance . Punched in" : "Attendance . Punched out",
      body: `${name || "A Staff member"} marked ${kind === "in" ? "IN" : "OUT"} at ${timeText(now)}\n${now.toLocaleDateString(
        "en-IN",
        {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        },
      )}`,
      data: { type: "A", kind },
    });
  } catch (e) {
    console.warn("attendance notify failed:", e?.message || e);
  }
};
