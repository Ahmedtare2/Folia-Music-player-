// src/utils/colorPalette.ts
// Builds a population-weighted palette for consumers that need representative cover colors.

interface WeightedColor {
    r: number;
    g: number;
    b: number;
    weight: number;
}

interface ColorBucket {
    colors: WeightedColor[];
    weight: number;
}

const QUANTIZATION_SHIFT = 4;
const MIN_ALPHA = 128;

const getChannelRange = (colors: WeightedColor[], channel: 'r' | 'g' | 'b') => {
    let min = 255;
    let max = 0;
    for (const color of colors) {
        min = Math.min(min, color[channel]);
        max = Math.max(max, color[channel]);
    }
    return max - min;
};

const splitBucket = (bucket: ColorBucket): [ColorBucket, ColorBucket] | null => {
    if (bucket.colors.length < 2) return null;

    const ranges = {
        r: getChannelRange(bucket.colors, 'r'),
        g: getChannelRange(bucket.colors, 'g'),
        b: getChannelRange(bucket.colors, 'b'),
    };
    const channel = (Object.keys(ranges) as Array<keyof typeof ranges>)
        .reduce((widest, candidate) => ranges[candidate] > ranges[widest] ? candidate : widest, 'r');
    const sorted = [...bucket.colors].sort((a, b) => a[channel] - b[channel]);
    const midpoint = bucket.weight / 2;
    let accumulatedWeight = 0;
    let splitIndex = 1;

    for (let index = 0; index < sorted.length - 1; index += 1) {
        accumulatedWeight += sorted[index].weight;
        splitIndex = index + 1;
        if (accumulatedWeight >= midpoint) break;
    }

    const left = sorted.slice(0, splitIndex);
    const right = sorted.slice(splitIndex);
    return [
        { colors: left, weight: left.reduce((sum, color) => sum + color.weight, 0) },
        { colors: right, weight: right.reduce((sum, color) => sum + color.weight, 0) },
    ];
};

const averageBucket = (bucket: ColorBucket): WeightedColor => {
    const totals = bucket.colors.reduce((result, color) => ({
        r: result.r + color.r * color.weight,
        g: result.g + color.g * color.weight,
        b: result.b + color.b * color.weight,
    }), { r: 0, g: 0, b: 0 });
    return {
        r: Math.round(totals.r / bucket.weight),
        g: Math.round(totals.g / bucket.weight),
        b: Math.round(totals.b / bucket.weight),
        weight: bucket.weight,
    };
};

const toHex = ({ r, g, b }: WeightedColor) => (
    `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
);

// Uses weighted median-cut so large cover regions matter more than small, highly saturated details.
export const extractRepresentativeColorsFromPixels = (
    pixels: Uint8ClampedArray,
    count: number = 5,
): string[] => {
    if (count <= 0) return [];

    const histogram = new Map<number, WeightedColor>();
    for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] < MIN_ALPHA) continue;
        const r = pixels[index];
        const g = pixels[index + 1];
        const b = pixels[index + 2];
        const key = ((r >> QUANTIZATION_SHIFT) << 8)
            | ((g >> QUANTIZATION_SHIFT) << 4)
            | (b >> QUANTIZATION_SHIFT);
        const existing = histogram.get(key);
        if (existing) {
            existing.r += r;
            existing.g += g;
            existing.b += b;
            existing.weight += 1;
        } else {
            histogram.set(key, { r, g, b, weight: 1 });
        }
    }

    const colors = [...histogram.values()].map(color => ({
        r: Math.round(color.r / color.weight),
        g: Math.round(color.g / color.weight),
        b: Math.round(color.b / color.weight),
        weight: color.weight,
    }));
    if (colors.length === 0) return [];

    const buckets: ColorBucket[] = [{
        colors,
        weight: colors.reduce((sum, color) => sum + color.weight, 0),
    }];
    while (buckets.length < Math.min(count, colors.length)) {
        let bucketIndex = -1;
        let bestScore = -1;
        for (let index = 0; index < buckets.length; index += 1) {
            const bucket = buckets[index];
            if (bucket.colors.length < 2) continue;
            const widestRange = Math.max(
                getChannelRange(bucket.colors, 'r'),
                getChannelRange(bucket.colors, 'g'),
                getChannelRange(bucket.colors, 'b'),
            );
            const score = widestRange * Math.sqrt(bucket.weight);
            if (score > bestScore) {
                bestScore = score;
                bucketIndex = index;
            }
        }
        if (bucketIndex < 0) break;
        const split = splitBucket(buckets[bucketIndex]);
        if (!split) break;
        buckets.splice(bucketIndex, 1, ...split);
    }

    return buckets
        .map(averageBucket)
        .sort((a, b) => b.weight - a.weight)
        .map(toHex);
};

// The theme's colours, read by hue family: shades of one colour count together and a small detail does not lead.
// A cover that is almost all grey returns a grey, so its theme stays neutral.
export const extractCoverThemeColors = (pixels: Uint8ClampedArray): string[] => {
    const chromatic: { r: number; g: number; b: number; h: number; w: number; }[] = [];
    const grey = { r: 0, g: 0, b: 0, n: 0 };
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
        if (a < 128) continue;
        total += 1;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const chroma = (max - min) / 255;
        const light = (max + min) / 510;
        if (chroma > 0.12 && light > 0.08 && light < 0.92) {
            const d = max - min;
            const h = ((max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
            chromatic.push({ r, g, b, h, w: Math.sqrt(chroma) }); // area counts for more than vividness
        } else {
            grey.r += r; grey.g += g; grey.b += b; grey.n += 1;
        }
    }
    if (total === 0) return [];

    const hex = (r: number, g: number, b: number) => `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    const greyColor = grey.n > 0 ? hex(grey.r / grey.n, grey.g / grey.n, grey.b / grey.n) : null;
    if (chromatic.length < total * 0.08) return greyColor ? [greyColor] : [];

    const bins = new Array<number>(36).fill(0);
    for (const p of chromatic) bins[Math.floor(p.h / 10) % 36] += p.w;
    const scores = bins.map((_, i) => [-2, -1, 0, 1, 2].reduce((sum, o) => sum + bins[(i + o + 36) % 36] * (3 - Math.abs(o)), 0));
    const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    const family = (bin: number) => {
        const sum = { r: 0, g: 0, b: 0, w: 0 };
        for (const p of chromatic) {
            if (gap(p.h, bin * 10 + 5) > 22) continue;
            sum.r += p.r * p.w; sum.g += p.g * p.w; sum.b += p.b * p.w; sum.w += p.w;
        }
        return hex(sum.r / sum.w, sum.g / sum.w, sum.b / sum.w);
    };
    const first = scores.indexOf(Math.max(...scores));
    let second = -1;
    scores.forEach((score, i) => {
        if (gap(i * 10, first * 10) >= 40 && score >= scores[first] * 0.2 && (second < 0 || score > scores[second])) second = i;
    });
    return [family(first), ...(second >= 0 ? [family(second)] : []), ...(greyColor ? [greyColor] : [])];
};
