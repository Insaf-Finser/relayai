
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


  it('prefers sentence boundaries when splitting chunks', () => {
    const sentences = Array.from(
      { length: 30 },
      (_, index) => `Sentence ${index + 1} explains an important detail.`,
    );

    const chunks = chunkText(sentences.join(' '), 150, 30);

    expect(chunks.length).toBeGreaterThan(1);

    for (const chunk of chunks.slice(0, -1)) {
      expect(chunk.endsWith('.')).toBe(true);
    }
  });

  it('does not start overlapping chunks in the middle of a word', () => {
    const text = `${'alpha '.repeat(180)}${'bravo '.repeat(180)}`;

    const chunks = chunkText(text, 300, 75);

    expect(chunks.length).toBeGreaterThan(1);

    for (const chunk of chunks.slice(1)) {
      expect(chunk.startsWith(' ')).toBe(false);
      expect(chunk.startsWith('lpha')).toBe(false);
      expect(chunk.startsWith('ravo')).toBe(false);
    }
  });

  it('starts overlapping chunks at sentence boundaries when possible', () => {
    const sentences = Array.from(
      { length: 20 },
      (_, index) =>
        `Sentence ${index + 1} describes a useful detail for testing.`,
    );

    const chunks = chunkText(sentences.join(' '), 150, 70);

    expect(chunks.length).toBeGreaterThan(1);

    for (const chunk of chunks.slice(1)) {
      expect(chunk).toMatch(/^Sentence \d+ describes/);
    }
  });

  it('preserves all content across chunks', () => {
    const text = Array.from(
      { length: 80 },
      (_, index) => `Detail ${index + 1} is documented here.`,
    ).join(' ');

    const chunks = chunkText(text, 150, 30);

    for (let index = 0; index < 80; index++) {
      expect(chunks.some((chunk) =>
        chunk.includes(`Detail ${index + 1} `),
      )).toBe(true);
    }
  });

});
