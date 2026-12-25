import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

async function signIn(credentials: { email: string; password: string }) {
  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) throw error;
}

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { mutate, isPending, error } = useMutation({ mutationFn: signIn });

  const canSubmit = Boolean(email && password) && !isPending;
  const submit = () => {
    if (canSubmit) mutate({ email: email.trim(), password });
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <TextField
        accessibilityLabel="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onChangeText={setEmail}
        placeholder="Email"
        value={email}
      />
      <TextField
        accessibilityLabel="Password"
        autoComplete="current-password"
        onChangeText={setPassword}
        onSubmitEditing={submit}
        placeholder="Password"
        secureTextEntry
        value={password}
      />
      {error && <ThemedText role="alert">{error.message}</ThemedText>}
      <Button
        label={isPending ? 'Signing in…' : 'Sign in'}
        disabled={!canSubmit}
        onPress={submit}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: 'center',
    gap: Spacing.three,
    maxWidth: 400,
    padding: Spacing.four,
    width: '100%',
  },
});
