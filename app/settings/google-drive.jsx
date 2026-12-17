import { useMemo, useRef, useState, useEffect } from 'react';
import {
    ScrollView,
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Lucide from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Typography } from '../../constants/theme';
import { useToast } from '../../hooks/useToast';
import { useAuthStore } from '../../store/authStore';
import {
    testDriveConnection,
    setupCompanyFolder,
} from '../../service/google/googleDrive.service';
import { useDriveStore } from '../../store/driveStore';

/*
 * Icon names differ between lucide-react-native versions
 * (CheckCircle2 → CircleCheck, AlertTriangle → TriangleAlert, XCircle → CircleX).
 * Rendering an icon that doesn't exist in the installed version is
 * "Element type is invalid" — that was the crash after Test Connection
 * succeeded. Pick whichever name exists.
 */
const Blank = () => null;
const icon = (...names) => names.map((n) => Lucide[n]).find(Boolean) || Blank;
const ArrowLeft = icon('ArrowLeft');
const Eye = icon('Eye');
const Lock = icon('Lock');
const EyeOff = icon('EyeOff');
const KeyRound = icon('KeyRound', 'Key');
const RefreshCw = icon('RefreshCw');
const Fingerprint = icon('Fingerprint');
const FileText = icon('FileText');
const Wifi = icon('Wifi');
const FolderPlus = icon('FolderPlus');
const CheckIcon = icon('CircleCheck', 'CheckCircle2', 'CheckCircle');
const AlertIcon = icon('TriangleAlert', 'AlertTriangle');
const ErrorIcon = icon('CircleX', 'XCircle');

/* Theme fallbacks so a missing color key never breaks styles */
const C = {
    primary: Colors.primary ?? '#2563eb',
    primarySoft: Colors.primarySoft ?? '#e8efff',
    success: Colors.success ?? '#16a34a',
    successSoft: Colors.successSoft ?? '#e7f7ee',
    danger: Colors.danger ?? Colors.error ?? '#dc2626',
    dangerSoft: Colors.dangerSoft ?? Colors.errorSoft ?? '#fdecec',
    warning: Colors.warning ?? '#d97706',
    warningSoft: Colors.warningSoft ?? '#fff6e5',
    text: Colors.text ?? '#111827',
    muted: Colors.textSecondary ?? '#6b7280',
    border: Colors.border ?? '#e5e7eb',
    card: Colors.card ?? '#ffffff',
    bg: Colors.background ?? '#f6f7f9',
};

const FIELDS = [
    { key: 'clientId', label: 'Client ID', icon: Fingerprint },
    { key: 'clientSecret', label: 'Client secret', icon: KeyRound },
    { key: 'refreshToken', label: 'Refresh token', icon: RefreshCw },
];

const mask = (v) => (!v ? '' : v.length <= 8 ? '••••••••' : `••••••••${v.slice(-4)}`);

/* Pull a readable message out of whatever the service throws */
const errText = (e, fallback) => {
    if (!e) return fallback;
    if (typeof e === 'string') return e;
    return (
        e?.error?.message ||
        e?.error_description ||
        (typeof e?.error === 'string' ? e.error : '') ||
        e?.message ||
        fallback
    );
};

export default function GoogleDriveSetupScreen() {
    const router = useRouter();
    const { showToast } = useToast();
    const company = useAuthStore((s) => s.company);
    const user = useAuthStore((s) => s.user);
    const isAdmin = user?.usernm === 'admin';
    const driveStatus = useDriveStore((s) => s.status);
    const driveFolderName = useDriveStore((s) => s.folderName);
    const checkDrive = useDriveStore((s) => s.check);
    const setDriveReady = useDriveStore((s) => s.setReady);
    const folderReady = driveStatus === 'ready';

    useEffect(() => {
        if (isAdmin) checkDrive(company);
    }, [isAdmin, company?.id]);


    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true; // must reset: Strict Mode / Fast Refresh run cleanup then re-mount
        return () => { mounted.current = false; };
    }, []);

    const values = useMemo(
        () => ({
            clientId: String(company?.gdclientid ?? ''),
            clientSecret: String(company?.gdclientsecret ?? ''),
            refreshToken: String(company?.gdrefreshtoken ?? ''),
        }),
        [company]
    );
    const hasCreds = FIELDS.every((f) => values[f.key].trim());

    const [revealed, setRevealed] = useState({});
    const [busy, setBusy] = useState(null); // 'test' | 'folder' | null
    const [connection, setConnection] = useState({ ok: false, email: '', error: '' });
    const [folder, setFolder] = useState({ result: null, error: '' }); // result: 'created' | 'exists' | null

    const safeSet = (fn) => mounted.current && fn();

    const handleTest = async () => {
        if (!hasCreds || busy) return;
        setBusy('test');
        setConnection({ ok: false, email: '', error: '' });
        try {
            const about = await testDriveConnection();
            const email = about?.user?.emailAddress ?? '';
            safeSet(() => setConnection({ ok: true, email, error: '' }));
            showToast?.(email ? `Connected as ${email}` : 'Connected to Drive', 'success');
        } catch (e) {
            console.warn('Drive test failed', e);
            const msg = errText(e, 'Could not reach Google Drive. Check the credentials and try again.');
            safeSet(() => setConnection({ ok: false, email: '', error: msg }));
            showToast?.(msg, 'error');
        } finally {
            safeSet(() => setBusy(null));
        }
    };

    const handleFolder = async () => {
        if (busy || folderReady) return;
        if (!company?.name || !company?.id) {
            setFolder({ result: null, error: 'Company details are missing. Log out and back in.' });
            return;
        }
        setBusy('folder');
        setFolder({ result: null, error: '' });
        try {
            const res = await setupCompanyFolder(company.name, company.id);
            const name = res?.name ?? 'TaskPilot';
            setDriveReady(name, company.id);
            safeSet(() => setFolder({ result: res?.existed ? 'exists' : 'created', error: '' }));
            showToast?.(
                res?.existed ? `Folder already exists: ${name}` : `Drive created: ${name}`,
                'success'
            );
        } catch (e) {
            console.warn('Drive folder failed', e);
            const msg = errText(e, 'Could not create the folder.');
            safeSet(() => setFolder({ result: null, error: msg }));
            showToast?.(msg, 'error');
        } finally {
            safeSet(() => setBusy(null));
        }
    };

    if (!isAdmin) {
        return (
            <SafeAreaView style={s.safe} edges={['top']}>
                <View style={s.topBar}>
                    <TouchableOpacity style={s.backBtn} onPress={() => router.back()} hitSlop={8}>
                        <ArrowLeft size={20} color={C.text} />
                    </TouchableOpacity>
                    <Text style={Typography?.h3}>Google Drive</Text>
                    <View style={{ width: 36 }} />
                </View>
                <View style={s.lockWrap}>
                    <Lock size={32} color={C.muted} />
                    <Text style={s.lockTitle}>Admin only</Text>
                    <Text style={s.lockText}>Only the admin can set up Google Drive.</Text>
                </View>
            </SafeAreaView>
        );
    }

    const steps = [
        {
            title: 'Credentials',
            done: hasCreds,
            body: hasCreds ? 'Saved for your company' : 'Not set up yet. Follow the setup guide below.',
        },
        {
            title: 'Test connection',
            done: connection.ok || folderReady,
            error: connection.error,
            body: connection.ok
                ? connection.email ? `Connected as ${connection.email}` : 'Connected'
                : folderReady ? 'Connected' : 'Checks the credentials with Google',
        },
        {
            title: 'Create folder',
            done: folderReady,
            error: folder.error,
            body: folderReady
                ? `Files are saved in “${driveFolderName}”`
                : 'Makes the folder where task files are stored',
        },
    ];

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <View style={s.topBar}>
                <TouchableOpacity style={s.backBtn} onPress={() => router.back()} hitSlop={8}>
                    <ArrowLeft size={20} color={C.text} />
                </TouchableOpacity>
                <Text style={Typography?.h3}>Google Drive</Text>
                <View style={{ width: 36 }} />
            </View>

            <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
                {/* Progress */}
                <View style={s.card}>
                    {steps.map((st, i) => {
                        const state = st.error ? 'error' : st.done ? 'done' : 'todo';
                        return (
                            <View key={st.title} style={s.stepRow}>
                                <View style={s.rail}>
                                    <View style={[s.dot, s[`dot_${state}`]]}>
                                        {state === 'done' ? (
                                            <CheckIcon size={14} color="#fff" />
                                        ) : state === 'error' ? (
                                            <ErrorIcon size={14} color="#fff" />
                                        ) : (
                                            <Text style={s.dotNum}>{i + 1}</Text>
                                        )}
                                    </View>
                                    {i < steps.length - 1 && (
                                        <View style={[s.line, st.done && { backgroundColor: C.success }]} />
                                    )}
                                </View>
                                <View style={s.stepText}>
                                    <Text style={s.stepTitle}>{st.title}</Text>
                                    <Text style={[s.stepBody, state === 'error' && { color: C.danger }]}>
                                        {st.error || st.body}
                                    </Text>
                                </View>
                            </View>
                        );
                    })}
                </View>

                {/* Credentials */}
                <Text style={s.sectionTitle}>Saved credentials</Text>
                <View style={s.card}>
                    {FIELDS.map((f, i) => {
                        const Icon = f.icon;
                        const raw = values[f.key];
                        const open = !!revealed[f.key];
                        return (
                            <View key={f.key} style={[s.field, i < FIELDS.length - 1 && s.divider]}>
                                <Icon size={16} color={C.primary} />
                                <View style={{ flex: 1 }}>
                                    <Text style={s.fieldLabel}>{f.label}</Text>
                                    <Text
                                        style={[s.fieldValue, !raw && { color: C.muted, fontStyle: 'italic' }]}
                                        numberOfLines={open ? 3 : 1}
                                        selectable={open}
                                    >
                                        {raw ? (open ? raw : mask(raw)) : 'Not configured'}
                                    </Text>
                                </View>
                                {raw ? (
                                    <TouchableOpacity
                                        onPress={() => setRevealed((p) => ({ ...p, [f.key]: !p[f.key] }))}
                                        hitSlop={10}
                                        accessibilityLabel={open ? `Hide ${f.label}` : `Show ${f.label}`}
                                    >
                                        {open ? <EyeOff size={18} color={C.muted} /> : <Eye size={18} color={C.muted} />}
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        );
                    })}
                </View>

                {/* Actions */}
                <TouchableOpacity
                    style={[s.btn, s.btnPrimary, (!hasCreds || busy) && s.btnOff]}
                    onPress={handleTest}
                    disabled={!hasCreds || !!busy}
                    activeOpacity={0.85}
                >
                    {busy === 'test' ? <ActivityIndicator color="#fff" /> : <Wifi size={18} color="#fff" />}
                    <Text style={s.btnPrimaryText}>
                        {busy === 'test' ? 'Testing…' : connection.ok ? 'Test again' : 'Test connection'}
                    </Text>
                </TouchableOpacity>

                {folderReady ? (
                    <View style={s.readyCard}>
                        <CheckIcon size={22} color={C.success} />
                        <View style={{ flex: 1 }}>
                            <Text style={s.readyTitle}>
                                {folder.result === 'exists'
                                    ? 'Folder already exists'
                                    : folder.result === 'created'
                                        ? 'Drive created'
                                        : 'Drive is set up'}
                            </Text>
                            <Text style={s.readyText}>Files are saved in “{driveFolderName}”</Text>
                        </View>
                    </View>
                ) : (
                    <>
                        <TouchableOpacity
                            style={[s.btn, s.btnSecondary, (!connection.ok || busy || driveStatus === 'checking') && s.btnOff]}
                            onPress={handleFolder}
                            disabled={!connection.ok || !!busy || driveStatus === 'checking'}
                            activeOpacity={0.85}
                        >
                            {busy === 'folder' || driveStatus === 'checking' ? (
                                <ActivityIndicator color={C.success} />
                            ) : (
                                <FolderPlus size={18} color={C.success} />
                            )}
                            <Text style={s.btnSecondaryText}>
                                {busy === 'folder' ? 'Creating…' : driveStatus === 'checking' ? 'Checking…' : 'Create folder'}
                            </Text>
                        </TouchableOpacity>
                        {!connection.ok && (
                            <Text style={s.hint}>Test the connection first to create the folder.</Text>
                        )}
                    </>
                )}

                {/* Guide */}
                <View style={s.note}>
                    <View style={s.noteHead}>
                        <AlertIcon size={15} color={C.warning} />
                        <Text style={s.noteTitle}>Read the guide before setting up</Text>
                    </View>
                    <Text style={s.noteText}>
                        Wrong credentials stop uploads for everyone in your company.
                    </Text>
                    <TouchableOpacity
                        style={s.docLink}
                        onPress={() => router.push('/settings/google-drive-docs')}
                        hitSlop={8}
                    >
                        <FileText size={14} color={C.primary} />
                        <Text style={s.docLinkText}>Open setup guide</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: C.bg },
    topBar: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: Spacing?.lg ?? 16, paddingVertical: Spacing?.md ?? 12,
        borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.card,
    },
    backBtn: {
        width: 36, height: 36, borderRadius: 10, alignItems: 'center',
        justifyContent: 'center', backgroundColor: C.primarySoft,
    },
    scroll: { padding: Spacing?.lg ?? 16, paddingBottom: 48 },
    card: {
        backgroundColor: C.card, borderRadius: Radius?.md ?? 12,
        borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 20,
    },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 8 },

    stepRow: { flexDirection: 'row' },
    rail: { alignItems: 'center', width: 28, marginRight: 12 },
    dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    dot_todo: { backgroundColor: C.bg, borderWidth: 1.5, borderColor: C.border },
    dot_done: { backgroundColor: C.success },
    dot_error: { backgroundColor: C.danger },
    dotNum: { fontSize: 12, fontWeight: '700', color: C.muted },
    line: { width: 2, flex: 1, minHeight: 18, backgroundColor: C.border, marginVertical: 3 },
    stepText: { flex: 1, paddingBottom: 14 },
    stepTitle: { fontSize: 15, fontWeight: '700', color: C.text },
    stepBody: { fontSize: 13, color: C.muted, marginTop: 2, lineHeight: 18 },

    field: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
    divider: { borderBottomWidth: 1, borderBottomColor: C.border },
    fieldLabel: { fontSize: 12, color: C.muted, marginBottom: 2 },
    fieldValue: {
        fontSize: 14, color: C.text,
        fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    },

    btn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 8, minHeight: 50, borderRadius: Radius?.md ?? 12, marginBottom: 10,
    },
    btnPrimary: { backgroundColor: C.primary },
    btnPrimaryText: { fontSize: 15, fontWeight: '700', color: '#fff' },
    btnSecondary: { backgroundColor: C.successSoft, borderWidth: 1, borderColor: C.success },
    btnSecondaryText: { fontSize: 15, fontWeight: '700', color: C.success },
    btnOff: { opacity: 0.45 },
    hint: { fontSize: 12, color: C.muted, textAlign: 'center', marginBottom: 8 },

    note: {
        marginTop: 12, padding: 14, borderRadius: Radius?.md ?? 12,
        backgroundColor: C.warningSoft, borderWidth: 1, borderColor: C.warning,
    },
    noteHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    noteTitle: { fontSize: 14, fontWeight: '700', color: C.text },
    noteText: { fontSize: 13, lineHeight: 19, color: C.text },
    docLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    docLinkText: { fontSize: 13, fontWeight: '700', color: C.primary, textDecorationLine: 'underline' },
    readyCard: {
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 10,
        borderRadius: Radius?.md ?? 12, backgroundColor: C.successSoft,
        borderWidth: 1, borderColor: C.success,
    },
    readyTitle: { fontSize: 15, fontWeight: '700', color: C.success },
    readyText: { fontSize: 13, color: C.text, marginTop: 2 },
    lockWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
    lockTitle: { fontSize: 17, fontWeight: '700', color: C.text },
    lockText: { fontSize: 13, color: C.muted, textAlign: 'center' },
});