import * as SecureStore from "expo-secure-store";

// SecureStore keys: letters, digits, ".", "-", "_" only
const keyFor = (scope) => `taskpilot_creds_${scope}`;

export async function saveCredentials(scope, { name, password }) {
  try {
    await SecureStore.setItemAsync(
      keyFor(scope),
      JSON.stringify({ name, password }),
    );
  } catch (e) {
    console.warn("saveCredentials failed", e);
  }
}

export async function loadCredentials(scope) {
  try {
    const raw = await SecureStore.getItemAsync(keyFor(scope));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearCredentials(scope) {
  try {
    await SecureStore.deleteItemAsync(keyFor(scope));
  } catch {}
}
