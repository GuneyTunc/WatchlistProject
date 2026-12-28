// Importing i18n first initialises translations before any screen renders.
import i18n from '@/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, LoadingView, Screen } from '@/components/ui';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      // Keep data a day so the persisted cache can serve offline reads.
      gcTime: 24 * 3600 * 1000,
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'online' },
  },
});

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'query-cache' });

export default function RootLayout() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: 24 * 3600 * 1000, buster: 'v1' }}
    >
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}

function AppNavigator() {
  const { t } = useTranslation();
  const { session, loading } = useAuth();
  const { scheme, colors } = useTheme();
  const language = useSettings((s) => s.language);

  useEffect(() => {
    if (language && i18n.language !== language) i18n.changeLanguage(language);
  }, [language]);

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <AppText variant="heading">{t('config.missingTitle')}</AppText>
        <AppText>{t('config.missingBody')}</AppText>
      </Screen>
    );
  }
  if (loading) return <LoadingView />;

  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...navTheme,
        colors: {
          ...navTheme.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
        },
      }}
    >
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Protected guard={!session} redirectTo="/">
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ title: t('auth.signUp') }} />
          <Stack.Screen name="reset" options={{ title: t('auth.resetTitle') }} />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(session)} redirectTo="/sign-in">
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="title/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="title/[id]/season/[n]" options={{ title: '' }} />
          <Stack.Screen name="person/[id]" options={{ title: '' }} />
          <Stack.Screen name="list/[id]" options={{ title: '' }} />
          <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
          <Stack.Screen name="log/[titleId]" options={{ presentation: 'modal', title: t('log.title') }} />
          <Stack.Screen name="add-to-list/[titleId]" options={{ presentation: 'modal', title: t('lists.pick') }} />
          <Stack.Screen name="list-add/[listId]" options={{ presentation: 'modal', title: t('lists.addTitles') }} />
          <Stack.Screen name="list-edit" options={{ presentation: 'modal', title: t('lists.new') }} />
          <Stack.Screen name="custom-title" options={{ presentation: 'modal', title: t('custom.title') }} />
          <Stack.Screen name="search-filters" options={{ presentation: 'modal', title: t('search.filters') }} />
        </Stack.Protected>
        {/* Outside both groups: the reset link signs the user in while this screen is open. */}
        <Stack.Screen name="new-password" options={{ title: t('auth.newPasswordTitle') }} />
      </Stack>
    </ThemeProvider>
  );
}
