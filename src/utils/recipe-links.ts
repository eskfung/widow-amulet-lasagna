export const getGoogleDocUrl = (googleDocId: string) =>
  `https://docs.google.com/document/d/${googleDocId}/edit`;

/** "https://www.example.com/a/b" -> "example.com" */
export const getSourceName = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0];

/** Recipe text is often pasted from websites, so links like "javascript:" must not be opened. */
export const isWebUrl = (url: string) => /^https?:\/\//i.test(url);
