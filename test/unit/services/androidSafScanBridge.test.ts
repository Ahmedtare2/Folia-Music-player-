import { afterEach, describe, expect, it, vi } from 'vitest';

// Tests for SAF chunk delivery, partial-scan rejection, and native cancellation.
import {
    cancelAndroidSafDirectoryTreeScans,
    scanAndroidDirectoryTree,
    type FoliaNativeBridgePluginContract,
    type FoliaSafEntryDescriptor,
} from '@/services/android/foliaAndroidBridge';

const treeUri = 'content://com.android.externalstorage.documents/tree/primary%3AMusic';

const entry = (name: string): FoliaSafEntryDescriptor => ({
    name,
    relativePath: name,
    kind: 'file',
    documentId: `primary:Music/${name}`,
    contentUri: `content://documents/${name}`,
    mimeType: 'audio/mpeg',
    size: 1024,
    lastModified: 1,
});

afterEach(() => {
    delete (globalThis as { __FOLIA_ANDROID_BRIDGE__?: unknown }).__FOLIA_ANDROID_BRIDGE__;
});

describe('Android SAF chunked scan bridge', () => {
    it('collects all chunks and verifies the native entry count', async () => {
        const listenerRef: { current?: (event: { scanId?: string; entries?: unknown[] }) => void } = {};
        const remove = vi.fn(async () => {});
        const plugin: FoliaNativeBridgePluginContract = {
            addListener: vi.fn(async (_eventName, listener) => {
                listenerRef.current = listener;
                return { remove };
            }),
            cancelDirectoryTreeScan: vi.fn(async () => ({ ok: true })),
            scanDirectoryTree: vi.fn(async ({ scanId }) => {
                listenerRef.current?.({ scanId, entries: [entry('first.mp3')] });
                listenerRef.current?.({ scanId, entries: [entry('second.flac')] });
                return { scanId, complete: true, cancelled: false, entryCount: 2, failedDirectories: 0 };
            }),
        };
        (globalThis as { __FOLIA_ANDROID_BRIDGE__?: FoliaNativeBridgePluginContract }).__FOLIA_ANDROID_BRIDGE__ = plugin;

        const entries = await scanAndroidDirectoryTree(treeUri, 'primary:Music');

        expect(entries.map(item => item.name)).toEqual(['first.mp3', 'second.flac']);
        expect(remove).toHaveBeenCalledOnce();
    });

    it('rejects an incomplete native scan rather than returning partial entries', async () => {
        const plugin: FoliaNativeBridgePluginContract = {
            addListener: vi.fn(async () => ({ remove: vi.fn(async () => {}) })),
            cancelDirectoryTreeScan: vi.fn(async () => ({ ok: true })),
            scanDirectoryTree: vi.fn(async () => ({ complete: false, cancelled: false, entryCount: 1, failedDirectories: 1 })),
        };
        (globalThis as { __FOLIA_ANDROID_BRIDGE__?: FoliaNativeBridgePluginContract }).__FOLIA_ANDROID_BRIDGE__ = plugin;

        await expect(scanAndroidDirectoryTree(treeUri)).rejects.toThrow(/incomplete/i);
    });

    it('signals the native scanner when its active scan is cancelled', async () => {
        const scanResolver: { current?: (value: { complete: boolean; cancelled: boolean; entryCount: number }) => void } = {};
        const plugin: FoliaNativeBridgePluginContract = {
            addListener: vi.fn(async () => ({ remove: vi.fn(async () => {}) })),
            cancelDirectoryTreeScan: vi.fn(async () => ({ ok: true, cancelled: true })),
            scanDirectoryTree: vi.fn(() => new Promise<{ complete: boolean; cancelled: boolean; entryCount: number }>(resolve => {
                scanResolver.current = resolve;
            })),
        };
        (globalThis as { __FOLIA_ANDROID_BRIDGE__?: FoliaNativeBridgePluginContract }).__FOLIA_ANDROID_BRIDGE__ = plugin;

        const result = scanAndroidDirectoryTree(treeUri);
        await Promise.resolve();
        await Promise.resolve();
        cancelAndroidSafDirectoryTreeScans(treeUri);
        scanResolver.current?.({ complete: false, cancelled: true, entryCount: 0 });

        await expect(result).rejects.toHaveProperty('name', 'AbortError');
        expect(plugin.cancelDirectoryTreeScan).toHaveBeenCalledOnce();
    });
});
