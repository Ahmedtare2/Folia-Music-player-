import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SongResult, StageLoopMode } from '../types';
import {
    isAndroidNativeExoPlayerActive,
    setAndroidNativeBlendPlan,
    subscribeAndroidNativeExoPlayerActive,
} from '../services/android/foliaAndroidBridge';
import { getPlaybackSongKey } from '../utils/appPlaybackGuards';
import { nextTransitionSong } from '../utils/playbackNeighbors';
import { getTrackProfile } from '../services/automix/profileService';
import { planForMode, type TransitionSettings } from '../services/automix/transitionStrategy';

// src/hooks/useNativeBlendPlan.ts
// The native player (Android, Native engine) cannot run the web decks, so the page plans the blend for the
// song that is playing and hands the plan to the native player, which then does the timing in the
// background: it asks for the next song early, starts it on a second player and fades the two.
// The planners are called as they are; nothing here changes how a blend is chosen.

/** True while the native player is the one carrying the song. */
export const useAndroidNativeExoPlayerActive = (): boolean => (
    useSyncExternalStore(subscribeAndroidNativeExoPlayerActive, isAndroidNativeExoPlayerActive, () => false)
);

/** Plans again this long into a song, once the next song's analysis has had time to arrive. */
const REPLAN_AFTER_MS = 20000;

interface Options {
    enabled: boolean;
    currentSong: SongResult | null;
    playQueue: SongResult[];
    loopMode: StageLoopMode;
    isFmMode: boolean;
    settings: TransitionSettings;
}

export const useNativeBlendPlan = ({ enabled, currentSong, playQueue, loopMode, isFmMode, settings }: Options): void => {
    const nativeActive = useAndroidNativeExoPlayerActive();
    const sentRef = useRef(false);
    const songKey = currentSong ? getPlaybackSongKey(currentSong) : '';

    useEffect(() => {
        const clear = () => {
            if (sentRef.current) {
                sentRef.current = false;
                setAndroidNativeBlendPlan(null);
            }
        };
        if (!enabled || !nativeActive || !currentSong || loopMode === 'one') {
            clear();
            return undefined;
        }
        const plan = () => {
            const next = nextTransitionSong(playQueue, currentSong, loopMode, isFmMode);
            const fromDuration = currentSong.durationMs / 1000;
            if (!next || !(fromDuration > 0)) {
                clear();
                return;
            }
            const result = planForMode(
                settings,
                { duration: fromDuration, lines: null, profile: getTrackProfile(currentSong) },
                { duration: next.durationMs / 1000, lines: null, profile: getTrackProfile(next) },
            );
            if (!(result.overlap > 0) || !(result.outStart >= 0)) {
                clear();
                return;
            }
            sentRef.current = true;
            setAndroidNativeBlendPlan({
                trackId: String(currentSong.id),
                outStartMs: Math.round(result.outStart * 1000),
                overlapMs: Math.round(result.overlap * 1000),
                inStartMs: Math.round(Math.max(0, result.inStart) * 1000),
                stretch: result.stretch > 0 ? result.stretch : 1,
                beatCut: result.style === 'beatCut',
            });
        };
        plan();
        const timer = window.setTimeout(plan, REPLAN_AFTER_MS);
        return () => {
            window.clearTimeout(timer);
        };
        // currentSong is read through songKey so a metadata refresh of the same song does not replan.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, nativeActive, songKey, playQueue, loopMode, isFmMode, settings]);
};
