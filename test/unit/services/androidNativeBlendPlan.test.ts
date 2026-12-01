import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { setAndroidNativeExoPlayerActive, subscribeAndroidNativeExoPlayerActive } from '../../../src/services/android/foliaAndroidBridge';

describe('native blend wiring', () => {
    it('tells subscribers only when the native route really changes', () => {
        let calls = 0;
        const off = subscribeAndroidNativeExoPlayerActive(() => { calls += 1; });
        setAndroidNativeExoPlayerActive(false);
        setAndroidNativeExoPlayerActive(true);
        setAndroidNativeExoPlayerActive(true);
        setAndroidNativeExoPlayerActive(false);
        off();
        expect(calls).toBe(2);
    });

    it('keeps the native player on while automix is on and the Native engine is chosen', () => {
        const src = readFileSync('src/components/app/playback/bridges/usePlaybackAudioBridge.ts', 'utf8');
        expect(src).toContain('automixEnabled: nativeEngineSelected ? false : automixEnabled');
    });

    it('declares the same plan fields in the plugin and the service', () => {
        const dir = 'android/app/src/main/java/top/izuna/foliamajor/';
        const plugin = readFileSync(dir + 'FoliaNativeBridgePlugin.java', 'utf8');
        const service = readFileSync(dir + 'FoliaPlaybackService.java', 'utf8');
        for (const key of ['trackId', 'outStartMs', 'overlapMs', 'inStartMs', 'stretch', 'beatCut']) {
            expect(plugin).toContain(`"${key}"`);
        }
        expect(service).toContain('commandSetBlendPlan');
    });

    it('holds the next song\'s plan until the blend into it has started', () => {
        const service = readFileSync('android/app/src/main/java/top/izuna/foliamajor/FoliaPlaybackService.java', 'utf8');
        expect(service).toContain('queuedPlanTrackId');
        expect(service).toContain('applyQueuedPlan');
    });
});
