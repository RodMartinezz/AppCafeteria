import { Tabs } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { HapticTab } from '@/components/haptic-tab';
import { LoginScreen } from '@/components/login-screen';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useActiveOrder } from '@/context/active-order';
import { useStudentAuth } from '@/context/student-auth';

function CargandoSesion() {
  return (
    <View style={styles.cargando}>
      <ActivityIndicator size="large" color="#F59E0B" />
      <Text style={styles.cargandoTxt}>Cargando tu sesión…</Text>
    </View>
  );
}

/** React Navigation puede entregar colores numéricos; los iconos esperan string. */
function colorDeIcono(color: unknown): string | undefined {
  return typeof color === 'string' ? color : undefined;
}

export default function TabLayout() {
  const { pedido } = useActiveOrder();
  const { estudiante, cargando } = useStudentAuth();

  if (cargando) {
    return <CargandoSesion />;
  }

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
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="fork.knife" color={colorDeIcono(color)} />
          ),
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
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="bag.fill" color={colorDeIcono(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="historial"
        options={{
          title: 'Historial',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name="clock.arrow.circlepath" color={colorDeIcono(color)} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  cargando: {
    flex: 1,
    backgroundColor: '#0F294A',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  cargandoTxt: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '600',
  },
});