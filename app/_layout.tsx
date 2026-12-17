import { useLanguageStore } from '../stores/useLanguageStore';
import React, { useEffect, useRef } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet, AppState, Alert } from 'react-native';
import { useAuthStore } from '../stores/useAuthStore';
import { useThemeStore } from '../stores/useThemeStore';
import { authService } from '../services/auth.service';

export default function RootLayout() {
  const { isAuthenticated, isLoading, loadAuthFromStorage, logout } = useAuthStore();
  const { initTheme, isDark, colors } = useThemeStore();
  const { ready: languageReady, initLanguage } = useLanguageStore();
  const segments = useSegments();
  const router = useRouter();
  const sessionAlertShownRef = useRef(false);

  useEffect(() => {
    loadAuthFromStorage();
    initTheme();
    void initLanguage();
  }, []);

  // Kiểm tra phiên đơn trên nền tảng MOBILE (nếu 1 điện thoại khác đăng nhập cùng tài khoản -> đăng xuất thiết bị cũ)
  useEffect(() => {
    if (!isAuthenticated) {
      sessionAlertShownRef.current = false;
      return;
    }

    const verifyMobileSession = async () => {
      if (sessionAlertShownRef.current) return;
      try {
        await authService.checkSessionStatus();
      } catch (err: any) {
        const status = err?.response?.status;
        const msg: string = err?.response?.data?.message || '';
        if (status === 401 && msg.includes('SESSION_REPLACED') && !sessionAlertShownRef.current) {
          sessionAlertShownRef.current = true;
          await logout();
          Alert.alert(
            'Phiên đăng nhập đã kết thúc',
            'Tài khoản đã được đăng nhập trên một thiết bị di động khác. Vui lòng đăng nhập lại.'
          );
          router.replace('/(auth)/login');
        }
      }
    };

    void verifyMobileSession();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        void verifyMobileSession();
      }
    }, 15000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void verifyMobileSession();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [isAuthenticated, logout, router]);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments]);

  if (isLoading || !languageReady) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="workspaces/[id]"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="spaces/[spaceId]"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F6F5EF',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
