import { describe, expect, it } from 'vitest';
import { NebbiaSpot } from '@/components/visualizer/nebbia/nebbiaSpot';

// An Arabic line as the layout hands it over: screen order, so the first-sung word is LAST and rightmost.
const word = (ch: string, x: number, wt: number) => ({
    ch, x, y: 100, s: 100, appearDur: 0, wt, wd: 0.9, t: wt,
    glyph: { total: 1, strokes: [{ pts: [[1.5, 0], [-0.5, 0]] }] },
});

describe('nebbia spotlight on a right-to-left line', () => {
    it('stays on the word being written and sweeps it right to left', () => {
        const line = { t: 1, end: 4, chars: [word('ثالثة', 200, 3), word('ثانية', 500, 2), word('اولى', 800, 1)] };
        const spot = new NebbiaSpot();
        const seen: Record<string, number> = {};
        for (let f = 0; f <= 180; f += 1) {
            const T = 1 + f / 60;
            spot.update([line] as never, T, f ? 1 / 60 : 0);
            for (const at of [1.2, 1.7, 2.2, 2.7, 3.2, 3.7]) if (Math.abs(T - at) < 0.008) seen[at] = Math.round(spot.x);
        }
        // Each word spans x ± 100.
        for (const [at, x] of [[1.2, 800], [1.7, 800], [2.2, 500], [2.7, 500], [3.2, 200], [3.7, 200]]) {
            expect(Math.abs(seen[at] - x), `at ${at}s light ${seen[at]}`).toBeLessThanOrEqual(100);
        }
        expect(seen[2.2]).toBeGreaterThan(seen[2.7]);
    });
});
