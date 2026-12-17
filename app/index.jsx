import { useEffect, useMemo, useRef } from 'react';
import {
    Animated,
    Easing,
    Image,
    Platform,
    Pressable,
    StatusBar,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, Megaphone, Bell, LogIn } from 'lucide-react-native';

const BG = require('../assets/landing.png');
const BG_RATIO = 941 / 1672; // width / height of landing.png

// Portions of the image (as fraction of its height)
const TOP_PART = 0.66;    // top waves + logo + middle wave
const BOTTOM_PART = 0.10; // bottom wave strip
const CONTENT_START = 0.36; // just below the logo

const COLORS = {
    blue: '#0B4FB3',
    blueDark: '#072C74',
    orange: '#F26A00',
    orangePressed: '#D95F00',
    body: '#475569',
    blueSoft: '#EAF1FF',
    orangeSoft: '#FFF1E3',
};

const FEATURES = [
    {
        Icon: CheckCircle2,
        title: 'Manage tasks',
        text: 'Assign, track and complete work.',
        color: COLORS.blue,
        bg: COLORS.blueSoft,
    },
    {
        Icon: Megaphone,
        title: 'Raise complaints',
        text: 'Follow issues until resolved.',
        color: COLORS.orange,
        bg: COLORS.orangeSoft,
    },
    {
        Icon: Bell,
        title: 'Stay updated',
        text: 'Instant notifications, nothing missed.',
        color: COLORS.blue,
        bg: COLORS.blueSoft,
    },
];

/* Pieces */

function FeatureItem({ Icon, title, text, color, bg }) {
    return (
        <View style={styles.featureRow}>
            <View style={[styles.featureIcon, { backgroundColor: bg }]}>
                <Icon size={22} color={color} />
            </View>
            <View style={styles.featureTextWrap}>
                <Text style={styles.featureTitle}>{title}</Text>
                <Text style={styles.featureText}>{text}</Text>
            </View>
        </View>
    );
}

function LoginButton({ onPress }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel="Login"
            android_ripple={{ color: '#B94E00' }}
            style={({ pressed }) => [
                styles.primaryBtn,
                pressed && Platform.OS === 'ios' && styles.primaryBtnPressed,
            ]}
        >
            <LogIn size={22} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Login</Text>
        </Pressable>
    );
}

/* Screen */

export default function Index() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();

    // Image scaled to screen width: never cropped sideways
    const imgH = width / BG_RATIO;

    // Single driver for all animated sections
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animation = Animated.timing(anim, {
            toValue: 1,
            duration: 650,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        });
        animation.start();
        return () => animation.stop();
    }, [anim]);

    const { introStyle, listStyle, ctaStyle } = useMemo(() => {
        const fade = (s, e) => ({
            opacity: anim.interpolate({
                inputRange: [s, e],
                outputRange: [0, 1],
                extrapolate: 'clamp',
            }),
            transform: [
                {
                    translateY: anim.interpolate({
                        inputRange: [s, e],
                        outputRange: [16, 0],
                        extrapolate: 'clamp',
                    }),
                },
            ],
        });
        return {
            introStyle: fade(0, 0.55),
            listStyle: fade(0.2, 0.75),
            ctaStyle: fade(0.4, 1),
        };
    }, [anim]);

    const goToLogin = () => router.push('/login/company');

    const contentTop = imgH * CONTENT_START;
    const bottomPad = insets.bottom + imgH * BOTTOM_PART + 12;

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

            {/* Top artwork: top of image, full width */}
            <View
                pointerEvents="none"
                style={[styles.topClip, { width, height: imgH * TOP_PART }]}
            >
                <Image
                    source={BG}
                    resizeMode="stretch"
                    style={{ width, height: imgH }}
                />
            </View>

            {/* Bottom wave: bottom of image, full width */}
            <View
                pointerEvents="none"
                style={[styles.bottomClip, { width, height: imgH * BOTTOM_PART }]}
            >
                <Image
                    source={BG}
                    resizeMode="stretch"
                    style={[styles.bottomImg, { width, height: imgH }]}
                />
            </View>

            <View
                style={[
                    styles.container,
                    { paddingTop: contentTop, paddingBottom: bottomPad },
                ]}
            >
                <View>
                    <Animated.View renderToHardwareTextureAndroid style={introStyle}>
                        <Text style={styles.heading}>
                            Your team's tasks,{' '}
                            <Text style={styles.headingAccent}>on autopilot.</Text>
                        </Text>
                    </Animated.View>

                    <Animated.View
                        renderToHardwareTextureAndroid
                        style={[styles.list, listStyle]}
                    >
                        {FEATURES.map((f) => (
                            <FeatureItem key={f.title} {...f} />
                        ))}
                    </Animated.View>
                </View>

                <Animated.View renderToHardwareTextureAndroid style={ctaStyle}>
                    <LoginButton onPress={goToLogin} />
                </Animated.View>
            </View>
        </View>
    );
}

/* Styles */

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    topClip: {
        position: 'absolute',
        top: 0,
        left: 0,
        overflow: 'hidden',
    },
    bottomClip: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        overflow: 'hidden',
    },
    bottomImg: {
        position: 'absolute',
        bottom: 0,
        left: 0,
    },
    container: {
        flex: 1,
        paddingHorizontal: 28,
        justifyContent: 'space-between',
    },

    /* Intro */
    heading: {
        fontSize: 24,
        lineHeight: 32,
        fontWeight: '800',
        letterSpacing: -0.3,
        color: COLORS.blueDark,
        textAlign: 'center',
    },
    headingAccent: {
        color: COLORS.orange,
    },

    /* Features */
    list: {
        marginTop: 22,
    },
    featureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 9,
    },
    featureIcon: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    featureTextWrap: {
        flex: 1,
    },
    featureTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: COLORS.blueDark,
    },
    featureText: {
        marginTop: 1,
        fontSize: 13,
        lineHeight: 18,
        color: COLORS.body,
    },

    /* Button */
    primaryBtn: {
        width: '100%',
        height: 56,
        borderRadius: 16,
        backgroundColor: COLORS.orange,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        overflow: 'hidden',
    },
    primaryBtnPressed: {
        backgroundColor: COLORS.orangePressed,
    },
    primaryBtnText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: 0.2,
    },
});