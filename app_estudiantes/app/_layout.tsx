import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { ActiveOrderProvider } from '@/context/active-order';
import { StudentAuthProvider } from '@/context/student-auth';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <ThemeProvider value={DefaultTheme}>
      <StudentAuthProvider>
        <ActiveOrderProvider>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
        </ActiveOrderProvider>
      </StudentAuthProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}