
import { describe, expect, it } from 'vitest';
import { chunkText } from './document-chunker.js';

describe('chunkText', () => {
  it('returns an empty array for empty text', () => {
    expect(chunkText('')).toEqual([]);
  });

  it('returns one chunk for short text', () => {
    expect(chunkText('Hello RelayAI')).toEqual([
      'Hello RelayAI',
    ]);
  });

  it('splits long text into multiple chunks', () => {
    const text = 'word '.repeat(500);

    const chunks = chunkText(text, 1000, 150);

    expect(chunks.length).toBeGreaterThan(1);

    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(1000);
    }
  });

  it('preserves overlapping context', () => {
    const text = 'A'.repeat(900) + ' ' + 'B'.repeat(900);

    const chunks = chunkText(text, 1000, 150);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[1]).toContain('B');
  });

  it('rejects invalid chunk settings', () => {
    expect(() => chunkText('Hello', 100, 100)).toThrow();
    expect(() => chunkText('Hello', 0, 0)).toThrow();
  });
});
