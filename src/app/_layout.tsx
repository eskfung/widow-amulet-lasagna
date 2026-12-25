import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { SessionProvider, useSession } from '@/hooks/use-session';
import { queryClient } from '@/lib/query-client';

SplashScreen.preventAutoHideAsync();

// Keeps the list behind a recipe opened from a link, so there is somewhere to go back to.
export const unstable_settings = { anchor: 'index' };

const LightNavigationTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Colors.light.background },
};
const DarkNavigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: Colors.dark.background },
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkNavigationTheme : LightNavigationTheme}>
          <RootStack />
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

function RootStack() {
  const { isLoading, session } = useSession();
  const isSignedIn = Boolean(session);

  useEffect(() => {
    if (!isLoading) SplashScreen.hide();
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <Stack>
      <Stack.Protected guard={isSignedIn} redirectTo="sign-in">
        <Stack.Screen name="index" options={{ title: 'Recipes' }} />
        <Stack.Screen name="recipes/[id]" options={{ title: '' }} />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
      </Stack.Protected>
    </Stack>
  );
}
