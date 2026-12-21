import type * as Pixi from 'pixi.js';
import type { Tones } from './keywords';
import { BANNER_SCALE, type Banner, type LyricLayout } from './lyrics';

// Lyric banners as sprites over the character grid. The grid only redraws at the scene's frame rate and moves
// in whole cells; banners slide at fractional positions on every display frame, so the drift reads smoothly.
// A banner is painted in its real colours (ink, keyword colours) with whole opaque pixels and sampled nearest, so a
// keyword's edges stay as crisp as the rest; only the not-yet-sung part fades, by the sprite's alpha.
const SCALE = BANNER_SCALE;

type Slot = { item: Banner; sung: Pixi.Sprite; rest: Pixi.Sprite; base: Pixi.Texture; used: boolean };

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

function paintBanner(item: Banner, height: number, weight: number, tones: Tones) {
    const rows = 2 * height;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, item.width * SCALE + SCALE);
    canvas.height = Math.max(1, rows * SCALE);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    const colors = tones.of(item);
    ctx.fillStyle = css(tones.ink);
    // Bold themes extend each stroke's right edge, light ones trim it, as the grid shader does.
    const extend = Math.round(weight * SCALE);
    item.letters.forEach((letter, i) => {
        if (colors) ctx.fillStyle = css(colors[i]);
        // A word the page's own font drew (Arabic, whose letters join) goes down at the banner's resolution, tinted
        // to the ink or the keyword's colour, so its curves and its joins survive.
        if (letter.glyph.image) {
            const tinted = document.createElement('canvas');
            tinted.width = Math.max(1, Math.round(letter.glyph.width * SCALE));
            tinted.height = Math.max(1, rows * SCALE);
            const paint = tinted.getContext('2d');
            if (paint) {
                paint.drawImage(letter.glyph.image, 0, 0);
                paint.globalCompositeOperation = 'source-in';
                paint.fillStyle = css(colors?.[i] ?? tones.ink);
                paint.fillRect(0, 0, tinted.width, tinted.height);
                ctx.drawImage(tinted, letter.offset * SCALE, 0);
            }
            return;
        }
        const on = new Set<string>();
        const bits: [number, number][] = [];
        for (const [x, row, block] of letter.glyph.pixels) {
            const code = block.charCodeAt(0);
            if (code !== 254) bits.push([x, row * 2]);
            if (code !== 253) bits.push([x, row * 2 + 1]);
        }
        for (const [x, y] of bits) on.add(`${x},${y}`);
        for (const [x, y] of bits) {
            const end = !on.has(`${x + 1},${y}`);
            const width = end ? Math.max(1, SCALE + extend) : SCALE;
            ctx.fillRect((letter.offset + x) * SCALE, y * SCALE, width, SCALE);
        }
    });
    return canvas;
}

export function lyricLayer(pixi: typeof Pixi, parent: Pixi.Container) {
    const layer = new pixi.Container();
    parent.addChild(layer);
    let slots = new Map<Banner, Slot>();
    let weight = 0;
    let tones: Tones = { key: '', ink: 0xffffff, of: () => null };

    function release(slot: Slot) {
        // A destroyed sprite drops its texture reference, so take the textures first.
        const pieces = [slot.sung.texture, slot.rest.texture];
        slot.sung.destroy();
        slot.rest.destroy();
        for (const piece of pieces) piece.destroy(false);
        slot.base.destroy(true);
    }

    function slotFor(item: Banner, height: number) {
        let slot = slots.get(item);
        if (slot) return slot;
        const source = new pixi.CanvasSource({ resource: paintBanner(item, height, weight, tones), scaleMode: 'nearest' });
        const base = new pixi.Texture({ source });
        // dynamic: a sprite only follows frame changes of a dynamic texture; otherwise it keeps the first UVs.
        const piece = () => new pixi.Texture({ source, frame: new pixi.Rectangle(0, 0, source.width, source.height), dynamic: true });
        slot = { item, sung: new pixi.Sprite(piece()), rest: new pixi.Sprite(piece()), base, used: false };
        layer.addChild(slot.sung, slot.rest);
        slots.set(item, slot);
        return slot;
    }

    function crop(sprite: Pixi.Sprite, from: number, to: number) {
        const texture = sprite.texture;
        const width = Math.max(0, to - from) * SCALE;
        sprite.visible = width > 0;
        if (!sprite.visible) return;
        if (texture.frame.x !== from * SCALE || texture.frame.width !== width) {
            texture.frame.x = from * SCALE;
            texture.frame.width = width;
            texture.update();
        }
    }

    return {
        /** Font weight as the grid shader's stroke adjustment; a change repaints every banner. */
        setWeight(next: number) {
            if (next === weight) return;
            weight = next;
            this.clear();
        },
        draw(layout: LyricLayout[], height: number, cellWidth: number, cellHeight: number, colors: Tones) {
            if (colors.key !== tones.key) this.clear();
            tones = colors;
            for (const slot of slots.values()) slot.used = false;
            for (const { item, left, lit, light } of layout) {
                const slot = slotFor(item, height);
                slot.used = true;
                // The highlight ends at the first glyph not yet sung, on a whole glyph. An Arabic line is drawn in
                // reading order (first word rightmost) and lights up from its right end, so the sung part is the
                // right-hand side of the banner, not the left.
                const sung = lit < 0 ? 0 : Math.min(lit, item.letters.length);
                const split = item.rtl
                    ? (sung <= 0 ? item.width + 1 : item.letters[item.letters.length - sung].offset)
                    : (lit < 0 ? 0 : lit >= item.letters.length ? item.width + 1 : item.letters[lit].offset);
                const x = left * cellWidth;
                const scaleX = cellWidth / SCALE;
                const scaleY = cellHeight / 2 / SCALE;
                const regions = item.rtl
                    ? [[slot.sung, split, item.width + 1, 1], [slot.rest, 0, split, light]] as const
                    : [[slot.sung, 0, split, 1], [slot.rest, split, item.width + 1, light]] as const;
                for (const [sprite, from, to, alpha] of regions) {
                    crop(sprite, from, to);
                    sprite.scale.set(scaleX, scaleY);
                    sprite.position.set(x + from * cellWidth, item.y * cellHeight);
                    sprite.alpha = alpha;
                }
            }
            for (const [item, slot] of slots) {
                if (slot.used) continue;
                release(slot);
                slots.delete(item);
            }
        },
        clear() {
            for (const slot of slots.values()) release(slot);
            slots = new Map();
        },
        destroy() {
            this.clear();
            layer.destroy();
        },
    };
}
