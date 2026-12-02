import { Redirect, Tabs } from 'expo-router';

import { ChallengesIcon, DashboardIcon, ProfileIcon, ReportsIcon } from '@/components/icons';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { fonts } from '@/lib/theme/tokens';

export default function TabsLayout() {
  const { colors } = useTheme();
  const onboarded = useSettingsStore((s) => s.onboarded);

  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.speculum,
        tabBarInactiveTintColor: colors.silt,
        tabBarStyle: {
          backgroundColor: colors.shell,
          borderTopColor: colors.divider,
          borderTopWidth: 1,
          elevation: 0,
        },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.pondmist },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => <DashboardIcon color={color} filled={focused} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, focused }) => <ReportsIcon color={color} filled={focused} />,
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          title: 'Challenges',
          tabBarIcon: ({ color, focused }) => <ChallengesIcon color={color} filled={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => <ProfileIcon color={color} filled={focused} />,
        }}
      />
    </Tabs>
  );
}
