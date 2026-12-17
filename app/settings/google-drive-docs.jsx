import {
    ScrollView,
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    ArrowLeft,
    ExternalLink,
    FolderPlus,
    Cloud,
    BadgeCheck,
    KeyRound,
    MonitorSmartphone,
    FlaskConical,
    Copy,
    ClipboardPaste,
    CheckCircle2,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Shadow, Spacing, Typography } from '../../constants/theme';

/* ── External links used in the walkthrough ─────────────── */
const LINKS = {
    console: 'https://console.cloud.google.com/',
    driveApi:
        'https://console.cloud.google.com/apis/library/drive.googleapis.com',
    branding:
        'https://console.cloud.google.com/auth/branding',
    credentials:
        'https://console.cloud.google.com/apis/credentials',
    playground: 'https://developers.google.com/oauthplayground/',
};

/* ── The step-by-step guide ─────────────────────────────── */
const STEPS = [
    {
        icon: FolderPlus,
        title: 'Open Google Cloud Console',
        body: 'Tap the button below to open the Google Cloud Console. Sign in with the Google account that owns the Drive you want to connect.',
        link: { label: 'Open Google Cloud Console', url: LINKS.console },
    },
    {
        icon: Cloud,
        title: 'Create a new project',
        body: 'At the top of the console, click the project dropdown → "New Project". Give it a name like "TaskPilot Drive" and click Create. Wait a few seconds, then make sure the new project is selected in the dropdown.',
    },
    {
        icon: BadgeCheck,
        title: 'Enable the Google Drive API',
        body: 'Go to "APIs & Services" → "Library" (or use the direct link below), search for "Google Drive API", open it, and click Enable.',
        link: { label: 'Enable Google Drive API', url: LINKS.driveApi },
    },
    {
        icon: MonitorSmartphone,
        title: 'Set up OAuth branding (consent screen)',
        body: 'Go to "APIs & Services" → "OAuth consent screen". Choose External (or Internal if you use Google Workspace), fill in the app name, support email, and developer contact. Save and continue through the scopes step (you can skip scopes for now).',
        link: { label: 'OAuth consent screen', url: LINKS.branding },
    },
    {
        icon: KeyRound,
        title: 'Create OAuth credentials (Web application)',
        body: 'Go to "APIs & Services" → "Credentials" → "Create Credentials" → "OAuth client ID". Choose Application type: Web application. Add an authorized redirect URI — you will get the exact value in the next step. Click Create, then copy the Client ID and Client Secret.',
        link: { label: 'Create credentials', url: LINKS.credentials },
    },
    {
        icon: FlaskConical,
        title: 'Open Google OAuth Playground',
        body: 'Go to the OAuth 2.0 Playground (link below). Click the gear icon ⚙️ in the top-right and check "Use your own OAuth credentials". Paste your Client ID and Client Secret from the previous step.',
        link: { label: 'Open OAuth Playground', url: LINKS.playground },
    },
    {
        icon: Copy,
        title: 'Authorize the Drive scope',
        body: 'In Step 1 of the Playground, scroll to "Drive API v3" and select the scope:\nhttps://www.googleapis.com/auth/drive.file\n\nClick "Authorize APIs". Sign in with the same Google account and allow access.',
    },
    {
        icon: ClipboardPaste,
        title: 'Exchange the code and copy the refresh token',
        body: 'In Step 2, click "Exchange authorization code for tokens". Copy the Refresh Token shown — this is the value you paste back into the setup screen.',
    },
    {
        icon: CheckCircle2,
        title: 'Paste everything into the setup screen',
        body: 'Return to the Google Drive Setup screen and paste:\n• Client ID\n• Client Secret\n• Refresh Token\n\nThen tap Save Configuration.'
    },
];

/* ── A single step card ─────────────────────────────────── */
function Step({ index, step }) {
    const Icon = step.icon;
    return (
        <View style={styles.stepCard}>
            <View style={styles.stepHeader}>
                <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.stepIconWrap}>
                    <Icon size={16} color={Colors.primary} />
                </View>
                <Text style={styles.stepTitle}>{step.title}</Text>
            </View>

            <Text style={styles.stepBody}>{step.body}</Text>

            {step.link && (
                <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => Linking.openURL(step.link.url)}
                    activeOpacity={0.8}
                >
                    <ExternalLink size={13} color={Colors.primary} />
                    <Text style={styles.linkBtnText}>{step.link.label}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

export default function GoogleDriveDocsScreen() {
    const router = useRouter();

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['top']}>
            {/* ── Top bar ─────────────────────────────────────── */}
            <View style={styles.topBar}>
                <TouchableOpacity
                    style={styles.backBtn}
                    onPress={() => router.back()}
                    activeOpacity={0.7}
                >
                    <ArrowLeft size={20} color={Colors.text} />
                </TouchableOpacity>
                <Text style={Typography.h3}>Setup Guide</Text>
                <View style={{ width: 36 }} />
            </View>

            <ScrollView
                contentContainerStyle={{ paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
            >
                {/* ── Intro ─────────────────────────────────────── */}
                <View style={styles.intro}>
                    <Text style={Typography.h3}>Connect Google Drive</Text>
                    <Text style={[Typography.body, { color: Colors.textSecondary, marginTop: 6 }]}>
                        Follow these steps once. You'll end up with three values —
                        Client ID, Client Secret, and a Refresh Token — that you paste into
                        the setup screen.
                    </Text>
                </View>

                {/* ── Steps ─────────────────────────────────────── */}
                <View style={styles.section}>
                    {STEPS.map((step, i) => (
                        <Step key={i} index={i} step={step} />
                    ))}
                </View>

                {/* ── Security note ─────────────────────────────── */}
                <View style={styles.noteCard}>
                    <Text style={styles.noteTitle}>Keep these secrets safe</Text>
                    <Text style={styles.noteText}>
                        The Client Secret and Refresh Token grant full access to your Drive.
                        Never share them, never commit them to source control, and rotate
                        the refresh token if you suspect it has leaked.
                    </Text>
                </View>

                {/* ── Back to setup ─────────────────────────────── */}
                <View style={{ paddingHorizontal: Spacing.lg, marginTop: Spacing.lg }}>
                    <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={() => router.back()}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.primaryBtnText}>Back to Setup</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
        backgroundColor: Colors.card,
    },
    backBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.primarySoft,
    },

    intro: {
        paddingHorizontal: Spacing.lg,
        paddingTop: Spacing.lg,
    },

    section: { paddingHorizontal: Spacing.lg, marginTop: Spacing.lg },

    stepCard: {
        backgroundColor: Colors.card,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: Colors.border,
        padding: Spacing.md,
        marginBottom: Spacing.sm,
        ...Shadow.sm,
    },
    stepHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.sm,
    },
    stepNumber: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: Colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepNumberText: { fontSize: 11, fontWeight: '800', color: '#fff' },
    stepIconWrap: {
        width: 28,
        height: 28,
        borderRadius: 8,
        backgroundColor: Colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepTitle: {
        flex: 1,
        fontSize: 14,
        fontWeight: '700',
        color: Colors.text,
    },
    stepBody: {
        fontSize: 12.5,
        lineHeight: 19,
        color: Colors.textSecondary,
    },

    linkBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: 'flex-start',
        marginTop: Spacing.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
        borderRadius: Radius.sm,
        backgroundColor: Colors.primarySoft,
    },
    linkBtnText: {
        fontSize: 12,
        fontWeight: '700',
        color: Colors.primary,
    },

    noteCard: {
        marginHorizontal: Spacing.lg,
        marginTop: Spacing.lg,
        padding: Spacing.md,
        borderRadius: Radius.md,
        backgroundColor: Colors.warningSoft,
        borderWidth: 1,
        borderColor: Colors.warning + '40',
    },
    noteTitle: { fontSize: 13, fontWeight: '800', color: Colors.warning, marginBottom: 4 },
    noteText: { fontSize: 12, lineHeight: 18, color: Colors.text },

    primaryBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.md,
        borderRadius: Radius.md,
        backgroundColor: Colors.primary,
        ...Shadow.sm,
    },
    primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});