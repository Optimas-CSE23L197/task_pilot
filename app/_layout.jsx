import 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useAuthStore } from '../store/authStore';
import { requestAllPermissions } from '../utils/permissions';
import Toast from '../components/common/Toast';

/* Roots that actually exist as folders/files under app/ */
const ALLOWED_ROOTS = [
    '(tabs)',
    'notifications',
    'tasks',
    'complaints',
    'login',
    'media',
    'settings'
];

export default function RootLayout() {
    const company = useAuthStore((s) => s.company);
    const user = useAuthStore((s) => s.user);
    const hydrated = useAuthStore((s) => s.hydrated);
    const segments = useSegments();
    const router = useRouter();
    const navState = useRootNavigationState();

    /* True once the saved session has been cleared for this app launch */
    const [sessionCleared, setSessionCleared] = useState(false);

    /* ── Every app launch: wipe the saved session so the login page always opens ── */
    useEffect(() => {
        if (!hydrated || sessionCleared) return;
        Promise.resolve(useAuthStore.getState().logout())
            .catch((e) => console.warn('Logout on launch failed', e))
            .finally(() => setSessionCleared(true));
    }, [hydrated, sessionCleared]);

    /* ── Permissions (skip the whole thing in Expo Go on Android) ── */
    useEffect(() => {
        if (Platform.OS === 'android' && Constants.appOwnership === 'expo') return;
        requestAllPermissions().catch((e) =>
            console.warn('Permission request failed', e)
        );
    }, []);

    /* ── Auth-based redirect ── */
    useEffect(() => {
        if (!navState?.key || !hydrated || !sessionCleared) return;

        const rootSegment = segments[0];
        const subSegment = segments[1];
        const inLoginGroup = rootSegment === 'login';
        const onLanding = segments.length === 0; // app/index.jsx

        // 0. Logged out → the landing page (index) is allowed; it sends people to login
        if (onLanding && !user?.id) return;

        // 1. No company → force /login/company
        if (!company?.id) {
            if (!inLoginGroup || subSegment !== 'company') {
                router.replace('/login/company');
            }
            return;
        }

        // 2. Company OK, no user → force /login/user
        if (!user?.id) {
            if (!inLoginGroup || subSegment !== 'user') {
                router.replace('/login/user');
            }
            return;
        }

        // 3. Fully authenticated (logged in during this launch) — never sit inside login or on an unknown root
        if (inLoginGroup || !ALLOWED_ROOTS.includes(rootSegment)) {
            router.replace('/(tabs)/dashboard');
        }
    }, [company, user, hydrated, sessionCleared, segments, navState?.key]);

    if (!hydrated || !sessionCleared) return null;

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Screen name="index" />
                    <Stack.Screen name="login/company" />
                    <Stack.Screen name="login/user" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
                    <Stack.Screen name="media" options={{ animation: 'slide_from_right' }} />
                    {/* `<Stack.Screen name="tasks/create" />` — add back when file exists */}
                    <Stack.Screen name="tasks/[id]" />
                    {/* `<Stack.Screen name="complaints/create" />` — add back when file exists */}
                    <Stack.Screen name="complaints/[id]" />
                </Stack>

                <Toast />

            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}