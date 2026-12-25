import { describe, expect, it } from 'vitest';

import { parseDoc } from './parse-doc.ts';

const URL = 'https://cooking.example.com/recipes/1-tuna';

describe('parseDoc', () => {
  it.each([
    ['an exported link with an escaped colon', `[https\\://cooking.example.com/recipes/1-tuna](${URL})`],
    ['a bare URL', URL],
    ['a titled link', `[Tuna](${URL})`],
  ])('lifts the source out of the body for %s', (_, firstLine) => {
    expect(parseDoc(`${firstLine}\n\n* 2 cans tuna  \n`)).toEqual({
      bodyMarkdown: '* 2 cans tuna',
      sourceUrl: URL,
    });
  });

  it('keeps a first line that only mentions a link', () => {
    const markdown = `Adapted from [Tuna](${URL})\n\nMix.`;
    expect(parseDoc(markdown)).toEqual({ bodyMarkdown: markdown, sourceUrl: null });
  });

  it('removes embedded images but keeps the text around them', () => {
    const markdown = 'Before ![][image1] after\n\n[image1]: <data:image/png;base64,AAAA+/=>';
    expect(parseDoc(markdown).bodyMarkdown).toBe('Before  after');
  });

  it('handles an empty Doc', () => {
    expect(parseDoc('')).toEqual({ bodyMarkdown: '', sourceUrl: null });
  });
});
