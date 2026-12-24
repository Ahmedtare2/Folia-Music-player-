import type {
    FoliaNativeBridgePluginContract,
    FoliaSafEntryDescriptor,
} from './foliaAndroidBridge';

// src/services/android/androidSafDirectoryScan.ts
// Coordinates a single SAF scan's chunk listener, cancellation token and completion validation.

let nextSafScanSequence = 0;
const activeSafDirectoryScans = new Map<string, { treeUri: string; cancel: () => void }>();

const makeSafScanAbortError = (): DOMException => (
    new DOMException('Android folder scan was cancelled.', 'AbortError')
);

/** Cancels native SAF traversal as well as JavaScript that is waiting for its batches. */
export const cancelAndroidSafDirectoryTreeScans = (
    plugin: FoliaNativeBridgePluginContract | null,
    treeUri?: string,
): void => {
    for (const [scanId, active] of activeSafDirectoryScans) {
        if (treeUri && active.treeUri !== treeUri) continue;
        active.cancel();
        if (plugin?.cancelDirectoryTreeScan) {
            void plugin.cancelDirectoryTreeScan({ scanId }).catch(error => {
                console.warn('[AndroidBridge] Failed to cancel native SAF scan:', error);
            });
        }
    }
};

/** Collects bounded native batches and rejects partial scans before they can update the library. */
export const scanAndroidDirectoryTree = async (
    plugin: FoliaNativeBridgePluginContract | null,
    treeUri: string,
    documentId?: string,
): Promise<FoliaSafEntryDescriptor[]> => {
    if (!plugin?.scanDirectoryTree) return [];

    // Keep compatibility with older native bridge builds and lightweight test bridges.
    if (!plugin.addListener || !plugin.cancelDirectoryTreeScan) {
        const legacy = await plugin.scanDirectoryTree({ treeUri, documentId });
        if (legacy?.complete === false || legacy?.cancelled) {
            throw new Error('Android folder scan did not complete. The existing library was left unchanged.');
        }
        return Array.isArray(legacy?.entries) ? legacy.entries : [];
    }

    const scanId = `saf-${Date.now().toString(36)}-${(++nextSafScanSequence).toString(36)}`;
    const entries: FoliaSafEntryDescriptor[] = [];
    let cancelled = false;
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    const cancel = () => {
        cancelled = true;
    };
    // Register before awaiting listener creation so a user cancellation cannot miss this scan.
    activeSafDirectoryScans.set(scanId, { treeUri, cancel });

    try {
        listenerHandle = await plugin.addListener('directoryScanChunk', event => {
            if (event?.scanId !== scanId || !Array.isArray(event.entries)) return;
            for (const entry of event.entries) entries.push(entry as FoliaSafEntryDescriptor);
        });
        if (cancelled) throw makeSafScanAbortError();
        const response = await plugin.scanDirectoryTree({ treeUri, documentId, scanId });
        if (cancelled || response?.cancelled) throw makeSafScanAbortError();
        if (response?.complete === false) {
            throw new Error(
                `Android folder scan was incomplete (${response.failedDirectories ?? 0} unreadable folders). ` +
                'The existing library was left unchanged; check folder permissions and try again.',
            );
        }
        // A response containing entries is accepted for bridge implementations that do not stream yet.
        if (entries.length === 0 && Array.isArray(response?.entries)) entries.push(...response.entries);
        if (typeof response?.entryCount === 'number' && response.entryCount !== entries.length) {
            throw new Error(`Android folder scan returned ${entries.length} of ${response.entryCount} entries; the existing library was left unchanged.`);
        }
        return entries;
    } finally {
        activeSafDirectoryScans.delete(scanId);
        if (listenerHandle) await listenerHandle.remove();
    }
};
