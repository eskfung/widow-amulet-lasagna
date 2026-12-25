import { describe, expect, it } from 'vitest';

import { isWebUrl } from './recipe-links';

describe('isWebUrl', () => {
  it.each(['https://example.com/a', 'http://example.com', 'HTTPS://EXAMPLE.COM'])('accepts %s', (url) => {
    expect(isWebUrl(url)).toBe(true);
  });

  it.each(['javascript:alert(1)', ' javascript:alert(1)//https://', 'data:text/html,x', 'tel:123', '#heading', ''])(
    'rejects "%s"',
    (url) => {
      expect(isWebUrl(url)).toBe(false);
    }
  );
});
