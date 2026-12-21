import { describe, expect, it } from 'vitest';
import { prepareLyrics, pixelFont } from '../../../src/components/visualizer/tune/lyrics';
import type { Line } from '../../../src/types';

// src/components/visualizer/tune/tuneArabic.test.ts
// Tune draws its own bitmap rows, so Arabic is drawn a word at a time: the letters of a word only join when the
// canvas lays the whole word out, and the row has to read right to left.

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
    it('lays an arabic line out right to left, a word at a time', () => {
        const [prepared] = prepareLyrics([line('أغلى من عمري')], font);
        expect(prepared.rtl).toBe(true);
        // The row reads left to right on screen, so the line's first word is its last entry, at the right-hand end.
        const words = prepared.letters.map(letter => letter.char).filter(text => text.trim());
        expect(words).toEqual(['عمري', 'من', 'أغلى']);
        expect(prepared.letters[prepared.letters.length - 1].at).toBe(0);
    });

    it('keeps a word whole so its letters are drawn joined', () => {
        const [prepared] = prepareLyrics([line('أغلى من عمري')], font);
        const first = prepared.letters[prepared.letters.length - 1];
        expect(Array.from(first.char)).toHaveLength(4);
        expect(first.glyph.width).toBe(4);
        // The text stays as written: the canvas shapes it, so presentation forms would be shaped twice.
        expect(/[\uFE70-\uFEFF]/u.test(first.char)).toBe(false);
    });

    it('gives each word the time its first letter is sung', () => {
        const [prepared] = prepareLyrics([line('أغلى من عمري')], font);
        const first = prepared.letters[prepared.letters.length - 1];
        const second = prepared.letters[prepared.letters.length - 2];
        expect(first.startTime).toBeCloseTo(0);
        expect(second.startTime).toBeGreaterThan(first.startTime);
    });

    it('leaves a latin line left to right and one letter at a time', () => {
        const [prepared] = prepareLyrics([line('Take on me')], font);
        expect(prepared.rtl).toBe(false);
        expect(prepared.letters.map(letter => letter.char).join('')).toBe('Take on me');
    });
});
