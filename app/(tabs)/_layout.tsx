import { Tabs } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';

import FloatingDockTabBar from '@/components/tabs_components/FloatingDockTabBar';
import { TabBarIcon } from '@/components/Tabbaricon';

export default function TabLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      tabBar={(props) => <FloatingDockTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name='index'
        options={{
          title: t('appTabs.home'),
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'home' : 'home-outline'}
              color={(color as string) ?? undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name='setup-game'
        options={{
          title: t('appTabs.setup'),
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'game-controller' : 'game-controller-outline'}
              color={(color as string) ?? undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name='game'
        options={{
          title: t('appTabs.game'),
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'musical-notes' : 'musical-notes-outline'}
              color={(color as string) ?? undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name='settings'
        options={{
          title: t('appTabs.settings'),
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'settings' : 'settings-outline'}
              color={(color as string) ?? undefined}
            />
          ),
        }}
      />
      <Tabs.Screen
        name='help'
        options={{
          title: t('appTabs.help'),
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'help-circle' : 'help-circle-outline'}
              color={(color as string) ?? undefined}
            />
          ),
        }}
      />
    </Tabs>
  );
}
