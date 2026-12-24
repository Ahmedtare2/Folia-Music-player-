import { describe, expect, it, vi } from 'vitest';
import type { FoliaNativeBridgePluginContract } from '../../src/services/android/foliaAndroidBridge';
import { explore, type FormalAction } from './explorer';

// test/formal/androidSafScanBridge.model.test.ts
// Explores the ordering of SAF scan start, native completion and user cancellation. The contract is
// that a cancelled scan never resolves with a partial library listing and every started scan settles.

interface ScanResponse {
    complete: boolean;
    cancelled: boolean;
    entryCount: number;
}

interface System {
    scanModule: typeof import('../../src/services/android/androidSafDirectoryScan');
    plugin?: FoliaNativeBridgePluginContract;
    started: boolean;
    cancelled: boolean;
    nativeSettled: boolean;
    result: 'not-started' | 'pending' | 'fulfilled' | 'rejected';
    cancelCalls: number;
    resolveNative?: (response: ScanResponse) => void;
}

const treeUri = 'content://com.android.externalstorage.documents/tree/primary%3AMusic';
const flush = async () => {
    for (let index = 0; index < 6; index += 1) await Promise.resolve();
};

const completeNativeScan = async (system: System) => {
    if (!system.started || system.nativeSettled) return;
    system.nativeSettled = true;
    system.resolveNative?.({
        complete: !system.cancelled,
        cancelled: system.cancelled,
        entryCount: 0,
    });
    await flush();
};

const observe = (system: System) => ({
    started: system.started,
    cancelled: system.cancelled,
    nativeSettled: system.nativeSettled,
    result: system.result,
    cancelCalls: system.cancelCalls,
});

describe('Android SAF scan cancellation model', () => {
    it('never commits a cancelled scan and eventually settles a started scan', async () => {
        const result = await explore<System, ReturnType<typeof observe>>({
            name: 'androidSafScanBridge',
            setup: async () => {
                vi.resetModules();
                const scanModule = await import('../../src/services/android/androidSafDirectoryScan');
                const system: System = {
                    scanModule,
                    started: false,
                    cancelled: false,
                    nativeSettled: false,
                    result: 'not-started',
                    cancelCalls: 0,
                };
                const plugin: FoliaNativeBridgePluginContract = {
                    addListener: vi.fn(async () => ({ remove: async () => {} })),
                    cancelDirectoryTreeScan: vi.fn(async () => {
                        system.cancelCalls += 1;
                        return { ok: true, cancelled: true };
                    }),
                    scanDirectoryTree: vi.fn(() => new Promise<ScanResponse>(resolve => {
                        system.resolveNative = resolve;
                    })),
                };
                system.plugin = plugin;
                return system;
            },
            actions: system => {
                const actions: FormalAction<System>[] = [];
                if (!system.started) {
                    actions.push({
                        label: 'start',
                        run: async current => {
                            current.started = true;
                            current.result = 'pending';
                            const plugin = current.plugin;
                            if (!plugin) throw new Error('Missing native bridge fake');
                            void current.scanModule.scanAndroidDirectoryTree(plugin, treeUri).then(
                                () => { current.result = 'fulfilled'; },
                                () => { current.result = 'rejected'; },
                            );
                            await flush();
                        },
                    });
                }
                if (system.started && !system.cancelled && !system.nativeSettled) {
                    actions.push({
                        label: 'cancel',
                        run: async current => {
                            current.cancelled = true;
                            const plugin = current.plugin;
                            if (!plugin) throw new Error('Missing native bridge fake');
                            current.scanModule.cancelAndroidSafDirectoryTreeScans(plugin, treeUri);
                            await flush();
                        },
                    });
                }
                if (system.started && !system.nativeSettled) {
                    actions.push({ label: 'native-complete', run: completeNativeScan });
                }
                return actions;
            },
            observe,
            invariants: {
                'cancelled scans never resolve successfully': observed => (
                    observed.cancelled && observed.result === 'fulfilled'
                        ? 'cancelled scan resolved with a library listing'
                        : null
                ),
                'native cancellation is forwarded exactly once': observed => (
                    observed.cancelCalls !== (observed.cancelled ? 1 : 0)
                        ? `native cancellation count was ${observed.cancelCalls}`
                        : null
                ),
                'a settled result follows native completion': observed => (
                    observed.result !== 'pending' && observed.result !== 'not-started' && !observed.nativeSettled
                        ? 'scan result settled before the native scan completed'
                        : null
                ),
            },
            eventually: {
                'every started scan can settle': {
                    drive: completeNativeScan,
                    holds: observed => (
                        observed.started && observed.result === 'pending'
                            ? 'native scan remained pending after its completion response'
                            : null
                    ),
                },
            },
            maxDepth: 3,
        });
        expect(result.exhausted).toBe(true);
    });
});
