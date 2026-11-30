import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { LoginScreen } from '@/components/login-screen';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useActiveOrder } from '@/context/active-order';
import { useStudentAuth } from '@/context/student-auth';

export default function TabLayout() {
  const { pedido } = useActiveOrder();
  const { estudiante } = useStudentAuth();

  if (!estudiante) {
    return <LoginScreen />;
  }

  const listoParaRecoger = pedido?.estado === 'Listo';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#0F294A',
        tabBarInactiveTintColor: '#64748B',
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
        tabBarButton: (props) => (
          <HapticTab {...(props as React.ComponentProps<typeof HapticTab>)} />
        ),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Menú',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="fork.knife" color={color} />,
        }}
      />
      <Tabs.Screen
        name="mi-pedido"
        options={{
          title: 'Mi pedido',
          tabBarBadge: listoParaRecoger ? '!' : undefined,
          tabBarBadgeStyle: {
            backgroundColor: '#10B981',
            color: '#FFFFFF',
            fontWeight: '800',
          },
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="bag.fill" color={color} />,
        }}
      />
    </Tabs>
  );
}