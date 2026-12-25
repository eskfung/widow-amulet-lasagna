import { describe, expect, it } from 'vitest';

import { searchRecipes } from './search-recipes';

const mockRecipe = (overrides = {}) => ({
  title: 'Tuna Salad',
  body_markdown: '',
  folder_name: null,
  source_url: null,
  ...overrides,
});

describe('searchRecipes', () => {
  const subject = (recipes: ReturnType<typeof mockRecipe>[], query: string) =>
    searchRecipes(recipes, query).map(({ title }) => title);

  it('returns everything in the original order for a blank query', () => {
    expect(subject([mockRecipe({ title: 'B' }), mockRecipe({ title: 'A' })], '  ')).toEqual(['B', 'A']);
  });

  it('ignores case and accents', () => {
    expect(subject([mockRecipe({ title: 'Jalapeño Poppers' })], 'JALAPENO')).toHaveLength(1);
  });

  it('requires every term, in any order and any field', () => {
    const recipe = mockRecipe({ body_markdown: '* 3 capers', folder_name: 'Knife Skills Class' });
    expect(subject([recipe], 'class capers tuna')).toHaveLength(1);
    expect(subject([recipe], 'capers eggplant')).toHaveLength(0);
  });

  it('puts title matches before text matches', () => {
    const recipes = [
      mockRecipe({ title: 'Stir Fry', body_markdown: 'cabbage' }),
      mockRecipe({ title: 'Cabbage Soup' }),
    ];
    expect(subject(recipes, 'cabbage')).toEqual(['Cabbage Soup', 'Stir Fry']);
  });
});
