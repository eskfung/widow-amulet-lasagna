import { Link, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useRecipes } from '@/hooks/use-recipes';
import { supabase } from '@/lib/supabase';
import type { Recipe } from '@/types/recipe';
import { getSourceName } from '@/utils/recipe-links';
import { searchRecipes } from '@/utils/search-recipes';

export default function RecipesScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const { data: recipes, error, isPending, isRefetching, refetch } = useRecipes();
  const results = useMemo(() => searchRecipes(recipes ?? [], query), [recipes, query]);

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => <Button label="Sign out" onPress={() => supabase.auth.signOut()} />,
        }}
      />
      <TextField
        accessibilityLabel="Search recipes"
        autoCorrect={false}
        onChangeText={setQuery}
        placeholder="Search titles, ingredients, classes"
        style={styles.search}
        value={query}
      />
      {error && (
        <ThemedView style={styles.message}>
          <ThemedText role="alert">Couldn’t load recipes: {error.message}</ThemedText>
          <Button label="Try again" onPress={() => refetch()} />
        </ThemedView>
      )}
      <FlatList
        data={results}
        keyExtractor={(recipe) => recipe.id}
        renderItem={({ item }) => <RecipeRow recipe={item} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.three }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onRefresh={refetch}
        refreshing={isRefetching}
        ListEmptyComponent={
          error ? undefined : (
            <ThemedText themeColor="textSecondary" style={styles.message}>
              {getEmptyMessage({ isPending, hasRecipes: Boolean(recipes?.length) })}
            </ThemedText>
          )
        }
      />
    </ThemedView>
  );
}

function getEmptyMessage({ isPending, hasRecipes }: { isPending: boolean; hasRecipes: boolean }) {
  if (isPending) return 'Loading recipes…';
  if (hasRecipes) return 'No recipes match your search.';
  return 'No recipes yet. They appear here after the first Google Docs sync.';
}

function RecipeRow({ recipe }: { recipe: Recipe }) {
  const origin = recipe.folder_name ?? (recipe.source_url && getSourceName(recipe.source_url));

  return (
    <Link href={{ pathname: '/recipes/[id]', params: { id: recipe.id } }} asChild>
      <Pressable style={styles.row}>
        <ThemedText>{recipe.title}</ThemedText>
        {origin && (
          <ThemedText type="small" themeColor="textSecondary">
            {origin}
          </ThemedText>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  message: {
    gap: Spacing.three,
    padding: Spacing.three,
  },
  row: {
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  screen: {
    alignSelf: 'center',
    flex: 1,
    maxWidth: MaxContentWidth,
    width: '100%',
  },
  search: {
    margin: Spacing.three,
  },
});
