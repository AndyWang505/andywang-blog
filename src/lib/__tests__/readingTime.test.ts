import { describe, expect, it } from 'vitest';
import { getWordCount } from '../utils/readingTime';

describe('getWordCount', () => {
  it('leaves out fenced code blocks', () => {
    expect(getWordCount('before\n\n```ts\nconst a: Array<string> = [`x`];\n```\n\nafter')).toBe(2);
  });

  it('counts inline code, Chinese characters and English words', () => {
    expect(getWordCount('使用 `useState` hook')).toBe(4);
  });
});
