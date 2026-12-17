import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LayoutDashboard, CheckSquare, AlertCircle, User, BarChart3 } from 'lucide-react-native';
import { Colors } from '../../constants/colors';

export default function TabsLayout() {
    const insets = useSafeAreaInsets();
    const bottom = Math.max(insets.bottom, 8); // nav bar height, but never less than 8

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: Colors.primary,
                tabBarInactiveTintColor: Colors.textSecondary,
                tabBarStyle: {
                    backgroundColor: Colors.card,
                    borderTopColor: Colors.border,
                    height: 56 + bottom,
                    paddingBottom: bottom,
                    paddingTop: 6,
                },
                tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            }}
        >
            <Tabs.Screen
                name="dashboard"
                options={{
                    title: 'Dashboard',
                    tabBarIcon: ({ color }) => <LayoutDashboard size={22} color={color} />
                }}
            />
            <Tabs.Screen
                name="tasks"
                options={{
                    title: 'Tasks',
                    tabBarIcon: ({ color }) => <CheckSquare size={22} color={color} />
                }}
            />
            <Tabs.Screen
                name="complaints"
                options={{
                    title: 'Complaints',
                    tabBarIcon: ({ color }) => <AlertCircle size={22} color={color} />
                }}
            />

            {/* Reports Tab - Disabled via listener */}
            <Tabs.Screen
                name="reports"
                options={{
                    title: 'Reports',
                    tabBarIcon: ({ color }) => <BarChart3 size={22} color={color} />,
                }}
                listeners={{
                    tabPress: (e) => {
                        e.preventDefault(); // Blocks the navigation
                    },
                }}
            />

            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profile',
                    tabBarIcon: ({ color }) => <User size={22} color={color} />
                }}
            />
        </Tabs>
    );
}