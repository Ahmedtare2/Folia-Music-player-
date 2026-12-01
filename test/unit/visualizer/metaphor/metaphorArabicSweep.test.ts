import { describe, expect, it } from 'vitest';
import { DEFAULT_METAPHOR_TUNING, METAPHOR_BOOLEAN_KEYS } from '../../../../src/components/visualizer/metaphor/types';
import { normalizeMetaphorTuning } from '../../../../src/components/visualizer/metaphor/tuning';
import { METAPHOR_GLYPH_FRAGMENT, METAPHOR_GLYPH_VERTEX } from '../../../../src/components/visualizer/metaphor/metaphorShaders';

describe('Metaphor Arabic word sweep option', () => {
    it('is off by default and read back from stored settings', () => {
        expect(DEFAULT_METAPHOR_TUNING.arabicSweep).toBe(false);
        expect(METAPHOR_BOOLEAN_KEYS).toContain('arabicSweep');
        expect(normalizeMetaphorTuning({ arabicSweep: true }).arabicSweep).toBe(true);
        expect(normalizeMetaphorTuning({ arabicSweep: 'yes' }).arabicSweep).toBe(false);
        expect(normalizeMetaphorTuning(null).arabicSweep).toBe(false);
    });

    it('sweeps each cursive word from its right edge to its left in the glyph shader', () => {
        expect(METAPHOR_GLYPH_VERTEX).toContain('aSweep');
        expect(METAPHOR_GLYPH_FRAGMENT).toContain('uSweep * vSweep');
        expect(METAPHOR_GLYPH_FRAGMENT).toContain('(1.0 - vQuad.x) * 0.5');
    });
});
