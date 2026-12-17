import { useState, useRef, useEffect } from 'react';
import {
    View, Text, StyleSheet, TextInput, TouchableOpacity,
    Platform, ScrollView, Keyboard, ActivityIndicator, Image, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    Building2, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, AlertCircle, ChevronLeft,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { loginCompany } from '../../service/authService';
import { saveCredentials, loadCredentials } from '../../service/savedCredentials';

const APP_ICON = require('../../assets/IconKitchen-Output/android/play_store_512.png');

const BUTTON_TEXT = 'Continue';

export default function CompanyLoginScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const setCompany = useAuthStore((s) => s.setCompany);

    const scrollRef = useRef(null);
    const passwordRef = useRef(null);

    const [companyId, setCompanyId] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [focused, setFocused] = useState(null);
    const [kbHeight, setKbHeight] = useState(0);

    useEffect(() => {
        const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const show = Keyboard.addListener(showEvt, (e) => {
            setKbHeight(e.endCoordinates?.height || 0);
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
        });
        const hide = Keyboard.addListener(hideEvt, () => setKbHeight(0));
        return () => { show.remove(); hide.remove(); };
    }, []);

    useEffect(() => {
        let alive = true;
        loadCredentials('company').then((c) => {
            if (!alive || !c) return;
            setCompanyId(c.name || '');
            setPassword(c.password || '');
        });
        return () => { alive = false; };
    }, []);

    const handleLogin = async () => {
        if (loading) return;
        if (!companyId.trim() || !password.trim()) {
            setError('Please fill in all fields');
            return;
        }
        Keyboard.dismiss();
        setLoading(true);
        setError('');

        const res = await loginCompany({ name: companyId.trim(), password });
        setLoading(false);

        if (res.cancelled) return;
        if (!res.success) {
            setError(res.error || 'Login failed. Please try again.');
            return;
        }

        await saveCredentials('company', { name: companyId.trim(), password });
        setCompany(res.company);
        router.push('/login/user');
    };

    const hasError = !!error;

    return (
        <SafeAreaView style={styles.safeArea} edges={['bottom']}>
            <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={[styles.container, { paddingBottom: Spacing.lg + kbHeight }]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
            >
                <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
                    <View pointerEvents="none" style={styles.heroCircleA} />
                    <View pointerEvents="none" style={styles.heroCircleB} />
                    <View pointerEvents="none" style={styles.heroCircleC} />
                    <View pointerEvents="none" style={styles.heroGloss} />
                    <View style={styles.headerRow}>
                        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}
                            hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back">
                            <ChevronLeft size={22} color="#fff" />
                            <Text style={styles.backText}>Back</Text>
                        </TouchableOpacity>
                    </View>
                    <View style={styles.logoWrap}>
                        <Image source={APP_ICON} style={styles.logo} resizeMode="contain"
                            accessibilityLabel="TaskPilot" />
                    </View>
                    <Text style={styles.subtitle}>Company Access Portal</Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Company Login</Text>
                    <Text style={styles.cardSub}>Enter your organization credentials to continue</Text>

                    <View style={[styles.inputWrap, focused === 'id' && styles.inputFocused, hasError && styles.inputError]}>
                        <Building2 size={18} color={focused === 'id' ? Colors.primary : Colors.textSecondary} />
                        <TextInput
                            value={companyId}
                            onChangeText={(v) => { setCompanyId(v); setError(''); }}
                            onFocus={() => setFocused('id')}
                            onBlur={() => setFocused(null)}
                            placeholder="Company ID / Admin Username"
                            placeholderTextColor={Colors.textSecondary}
                            style={styles.input}
                            autoCapitalize="none"
                            autoCorrect={false}
                            editable={!loading}
                            returnKeyType="next"
                            onSubmitEditing={() => passwordRef.current?.focus()}
                            blurOnSubmit={false}
                        />
                    </View>

                    <View style={[styles.inputWrap, focused === 'pw' && styles.inputFocused, hasError && styles.inputError]}>
                        <Lock size={18} color={focused === 'pw' ? Colors.primary : Colors.textSecondary} />
                        <TextInput
                            ref={passwordRef}
                            value={password}
                            onChangeText={(v) => { setPassword(v); setError(''); }}
                            onFocus={() => setFocused('pw')}
                            onBlur={() => setFocused(null)}
                            placeholder="Company Password"
                            placeholderTextColor={Colors.textSecondary}
                            secureTextEntry={!showPassword}
                            style={styles.input}
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="password"
                            editable={!loading}
                            returnKeyType="go"
                            onSubmitEditing={handleLogin}
                        />
                        <TouchableOpacity
                            onPress={() => setShowPassword((v) => !v)}
                            hitSlop={12}
                            accessibilityRole="button"
                            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        >
                            {showPassword
                                ? <EyeOff size={18} color={Colors.textSecondary} />
                                : <Eye size={18} color={Colors.textSecondary} />}
                        </TouchableOpacity>
                    </View>

                    {hasError ? (
                        <View style={styles.errorBox}>
                            <AlertCircle size={14} color={Colors.danger} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : null}

                    <TouchableOpacity
                        style={[styles.btn, loading && styles.btnDisabled]}
                        onPress={handleLogin}
                        activeOpacity={0.85}
                        disabled={loading}
                        accessibilityRole="button"
                        accessibilityLabel={BUTTON_TEXT}
                        accessibilityState={{ disabled: loading, busy: loading }}
                    >
                        {loading ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <>
                                <Text style={styles.btnText}>{BUTTON_TEXT}</Text>
                                <ArrowRight size={18} color="#fff" />
                            </>
                        )}
                    </TouchableOpacity>

                    <View style={styles.secureRow}>
                        <ShieldCheck size={14} color={Colors.textSecondary} />
                        <Text style={styles.secureText}>Secure & Authorized Access Only</Text>
                    </View>
                </View>

                <Text style={styles.copyright}>
                    Copyright © 2026 · All Rights Reserved · Abatech Solutions
                </Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.background },
    container: { flexGrow: 1 },
    hero: {
        alignItems: 'center', backgroundColor: Colors.primary,
        borderBottomLeftRadius: 34, borderBottomRightRadius: 34,
        paddingHorizontal: Spacing.lg, paddingBottom: 62, overflow: 'hidden',
    },
    heroCircleA: {
        position: 'absolute', top: -90, right: -70, width: 260, height: 260,
        borderRadius: 130, backgroundColor: 'rgba(255,255,255,0.10)',
    },
    heroCircleB: {
        position: 'absolute', top: 120, left: -90, width: 200, height: 200,
        borderRadius: 100, backgroundColor: Colors.primaryDark, opacity: 0.35,
    },
    heroCircleC: {
        position: 'absolute', bottom: -60, right: 30, width: 150, height: 150,
        borderRadius: 75, backgroundColor: 'rgba(255,180,0,0.22)',
    },
    heroGloss: {
        position: 'absolute', top: 0, left: 0, right: 0, height: '45%',
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderBottomLeftRadius: 200, borderBottomRightRadius: 200,
    },
    headerRow: { alignSelf: 'stretch', flexDirection: 'row', marginBottom: 20 },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 8 },
    backText: { fontSize: 14, fontWeight: '600', color: '#fff' },
    logoWrap: {
        width: '100%', maxWidth: 300, height: 144, borderRadius: 20,
        backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden',
    },
    logo: { width: '100%', height: '100%', transform: [{ scale: 1.85 }] },
    subtitle: { marginTop: 18, fontSize: 14, color: '#fff', fontWeight: '600' },
    card: {
        marginHorizontal: Spacing.lg, marginTop: -28,
        backgroundColor: Colors.card, borderRadius: Radius.lg,
        padding: Spacing.xl, borderWidth: 1, borderColor: Colors.border,
    },
    cardTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, marginBottom: 4 },
    cardSub: { fontSize: 12, color: Colors.textSecondary, marginBottom: 20 },
    inputWrap: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border,
        borderRadius: Radius.md, height: 52, paddingHorizontal: Spacing.md, marginBottom: 14,
    },
    inputFocused: { borderColor: Colors.primary, backgroundColor: Colors.card },
    inputError: { borderColor: Colors.danger },
    input: { flex: 1, fontSize: 14, color: Colors.text, paddingVertical: 0 },
    errorBox: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: Colors.dangerSoft || '#FEE2E2', borderRadius: Radius.md,
        paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14,
    },
    errorText: { flex: 1, fontSize: 12, fontWeight: '600', color: Colors.danger },
    btn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: Colors.primary, height: 52, borderRadius: Radius.md, marginTop: 4,
        shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2, shadowRadius: 8, elevation: 4,
    },
    btnDisabled: { opacity: 0.7 },
    btnText: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.3 },
    secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 },
    secureText: { fontSize: 11, color: Colors.textSecondary },
    copyright: { textAlign: 'center', fontSize: 11, color: Colors.textSecondary, marginTop: 28, marginBottom: 8, paddingHorizontal: Spacing.lg },
});