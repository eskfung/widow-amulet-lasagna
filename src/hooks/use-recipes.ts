import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import type { Recipe } from '@/types/recipe';

// Loads the whole collection, text included: it is small, and makes search instant.
async function fetchRecipes(): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('id, title, body_markdown, folder_name, google_doc_id, source_url, synced_at')
    .is('archived_at', null)
    .order('title');
  if (error) throw error;
  return data;
}

export const useRecipes = () => useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes });
