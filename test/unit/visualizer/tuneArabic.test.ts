import { describe, expect, it } from 'vitest';
import { prepareLyrics, pixelFont } from '../../../src/components/visualizer/tune/lyrics';
import type { Line } from '../../../src/types';

// src/components/visualizer/tune/tuneArabic.test.ts
// Tune draws its own bitmap rows, so Arabic reaches the page font one cluster at a time: each has to be shaped in
// its word (the joiners) and the row has to read right to left.

const font = {
    height: 1,
    glyph: (char: string) => ({ width: Math.max(1, Array.from(char).length), pixels: [] }),
} as unknown as ReturnType<typeof pixelFont>;

const line = (text: string): Line => ({
    fullText: text,
    startTime: 0,
    endTime: 4,
    words: text.split(' ').map((word, i) => ({
        text: word,
        startTime: i,
        endTime: i + 1,
        syllables: Array.from(word).map((char, k) => ({
            text: char,
            startTime: i + k * 0.1,
            endTime: i + k * 0.1 + 0.1,
        })),
    })),
}) as unknown as Line;

describe('tune arabic lyrics', () => {
    it('lays an arabic line out right to left', () => {
        const [prepared] = prepareLyrics([line('أغلى من عمري')], font);
        expect(prepared.rtl).toBe(true);
        // The line's first character is drawn last, at the right-hand end of the row.
        expect(prepared.letters[prepared.letters.length - 1].at).toBe(0);
        expect(prepared.letters[0].at).toBeGreaterThan(0);
    });

    it('shapes each cluster in its word, so the letters join', () => {
        const [prepared] = prepareLyrics([line('أغلى من عمري')], font);
        const clusters = prepared.letters.map(letter => letter.char);
        expect(clusters.some(cluster => cluster.includes('\u200D') || /[\uFE70-\uFEFF]/u.test(cluster))).toBe(true);
    });

    it('leaves a latin line left to right and unshaped', () => {
        const [prepared] = prepareLyrics([line('Take on me')], font);
        expect(prepared.rtl).toBe(false);
        expect(prepared.letters.map(letter => letter.char).join('')).toBe('Take on me');
    });
});
