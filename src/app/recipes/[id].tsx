import { useLocalSearchParams } from 'expo-router';
import { Linking, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { RecipeMarkdown } from '@/components/recipe-markdown';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useRecipes } from '@/hooks/use-recipes';
import { getGoogleDocUrl, getSourceName } from '@/utils/recipe-links';

export default function RecipeScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipes, error, isPending } = useRecipes();
  const recipe = recipes?.find((candidate) => candidate.id === id);

  if (!recipe) {
    return (
      <ThemedText style={styles.content}>
        {getMissingMessage({ isPending, errorMessage: error?.message })}
      </ThemedText>
    );
  }

  const { title, body_markdown, folder_name, google_doc_id, source_url, synced_at } = recipe;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
      <ThemedText type="subtitle" role="heading">
        {title}
      </ThemedText>
      {folder_name && <ThemedText themeColor="textSecondary">From {folder_name}</ThemedText>}
      {source_url && (
        <ThemedText
          role="link"
          type="linkPrimary"
          onPress={() => Linking.openURL(source_url)}>
          {getSourceName(source_url)}
        </ThemedText>
      )}
      {google_doc_id && (
        <Button
          label="Edit in Docs"
          onPress={() => Linking.openURL(getGoogleDocUrl(google_doc_id))}
        />
      )}
      {synced_at && (
        <ThemedText type="small" themeColor="textSecondary">
          Synced {new Date(synced_at).toLocaleString()}. Edits take up to 15 minutes to appear.
        </ThemedText>
      )}
      <RecipeMarkdown markdown={body_markdown} />
    </ScrollView>
  );
}

function getMissingMessage({
  isPending,
  errorMessage,
}: {
  isPending: boolean;
  errorMessage?: string;
}) {
  if (isPending) return 'Loading recipe…';
  if (errorMessage) return `Couldn’t load this recipe: ${errorMessage}`;
  return 'This recipe is no longer in your Google Docs folder.';
}

const styles = StyleSheet.create({
  content: {
    alignSelf: 'center',
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    padding: Spacing.three,
    width: '100%',
  },
});
