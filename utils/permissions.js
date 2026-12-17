import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import * as MediaLibrary from "expo-media-library";
import { Camera } from "expo-camera";
import { AudioModule } from "expo-audio";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ask(name, request) {
  try {
    const res = await request();
    console.log(`[perm] ${name}:`, res.status, "canAskAgain:", res.canAskAgain);
    return res.granted;
  } catch (e) {
    console.warn(`[perm] ${name} failed:`, e.message);
    return false;
  }
}

export async function requestAllPermissions() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  return {
    notifications: await ask("notifications", () =>
      Notifications.requestPermissionsAsync(),
    ),
    camera: await ask("camera", () => Camera.requestCameraPermissionsAsync()),
    microphone: await ask("microphone", () =>
      AudioModule.requestRecordingPermissionsAsync(),
    ),
    location: await ask("location", () =>
      Location.requestForegroundPermissionsAsync(),
    ),
    media: await ask("media", () =>
      MediaLibrary.requestPermissionsAsync(false, ["photo", "video"]),
    ),
  };
}
