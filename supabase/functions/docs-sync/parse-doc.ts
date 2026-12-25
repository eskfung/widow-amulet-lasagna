interface ParsedDoc {
  bodyMarkdown: string;
  sourceUrl: string | null;
}

const IMAGE_REFERENCE = /!\[[^\]]*\]\[[^\]]*\]/g;
const IMAGE_DEFINITION = /^\[[^\]]+\]:\s*<?data:image\/.*$/gm;
const INLINE_IMAGE = /!\[[^\]]*\]\(data:image\/[^)]*\)/g;
const SOURCE_LINE = /^(?:\[[^\]]*\]\((https?:\/\/[^\s)]+)\)|<?(https?:\/\/[^\s>]+)>?)$/;

/** Drops embedded images and lifts a leading link out of the body as the recipe's source. */
export function parseDoc(markdown: string): ParsedDoc {
  const body = markdown
    .replace(/\r\n/g, '\n')
    .replace(IMAGE_REFERENCE, '')
    .replace(IMAGE_DEFINITION, '')
    .replace(INLINE_IMAGE, '')
    // Google escapes the colon in link text, which would show up in previews and search.
    .replace(/(https?)\\:/g, '$1:')
    .trim();

  const [firstLine, ...otherLines] = body.split('\n');
  const source = firstLine.trim().match(SOURCE_LINE);
  if (!source) return { bodyMarkdown: body, sourceUrl: null };

  return { bodyMarkdown: otherLines.join('\n').trim(), sourceUrl: source[1] ?? source[2] };
}
