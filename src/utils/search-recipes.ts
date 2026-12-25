import type { Recipe } from '@/types/recipe';

type SearchableRecipe = Pick<Recipe, 'title' | 'body_markdown' | 'folder_name' | 'source_url'>;

/** Ignores case and accents, so "jalapeno" finds "Jalapeño". */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const includesEvery = (text: string, terms: string[]) => terms.every((term) => text.includes(term));

/** Matches recipes containing every search term, with title matches first. */
export function searchRecipes<T extends SearchableRecipe>(recipes: T[], query: string): T[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return recipes;

  const titleMatches: T[] = [];
  const otherMatches: T[] = [];
  for (const recipe of recipes) {
    const { title, body_markdown, folder_name, source_url } = recipe;
    if (includesEvery(normalize(title), terms)) {
      titleMatches.push(recipe);
    } else if (
      includesEvery(normalize([title, body_markdown, folder_name, source_url].join('\n')), terms)
    ) {
      otherMatches.push(recipe);
    }
  }
  return [...titleMatches, ...otherMatches];
}
