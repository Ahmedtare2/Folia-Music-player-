package top.izuna.foliamajor;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

/** Walks one SAF tree off the UI thread and emits bounded bridge batches. */
final class FoliaSafDirectoryScanner {
    static final int BATCH_SIZE = 200;
    static final int MAX_ENTRIES = 100_000;

    interface ChunkListener {
        void onChunk(String scanId, JSArray entries);
    }

    private FoliaSafDirectoryScanner() {}

    static JSObject scan(
        Context context,
        String rawTreeUri,
        String rootDocIdParam,
        String scanId,
        boolean streamChunks,
        AtomicBoolean cancelled,
        ChunkListener chunkListener
    ) throws Exception {
        JSArray batch = new JSArray();
        JSArray legacyEntries = streamChunks ? null : new JSArray();
        int entryCount = 0;
        int failedDirectories = 0;
        boolean wasCancelled = false;
        boolean complete = true;

        Uri treeUri = Uri.parse(rawTreeUri);
        String rootDocId = (rootDocIdParam != null && !rootDocIdParam.isEmpty())
            ? rootDocIdParam
            : DocumentsContract.getTreeDocumentId(treeUri);

        ContentResolver resolver = context.getContentResolver();
        Set<String> visitedDocs = new HashSet<>();
        Deque<FolderQueueItem> queue = new ArrayDeque<>();
        queue.add(new FolderQueueItem(rootDocId, ""));
        String[] projection = new String[] {
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE,
            DocumentsContract.Document.COLUMN_LAST_MODIFIED,
        };

        while (!queue.isEmpty()) {
            if (cancelled.get()) {
                wasCancelled = true;
                complete = false;
                break;
            }
            FolderQueueItem current = queue.removeFirst();
            if (current.documentId == null || !visitedDocs.add(current.documentId)) continue;

            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, current.documentId);
            try (Cursor cursor = resolver.query(childrenUri, projection, null, null, null)) {
                if (cursor == null) {
                    failedDirectories += 1;
                    complete = false;
                    continue;
                }
                while (cursor.moveToNext()) {
                    if (cancelled.get()) {
                        wasCancelled = true;
                        complete = false;
                        break;
                    }
                    String docId = cursor.getString(0);
                    String name = cursor.getString(1);
                    String mimeType = cursor.getString(2);
                    long size = cursor.isNull(3) ? 0L : cursor.getLong(3);
                    long lastModified = cursor.isNull(4) ? 0L : cursor.getLong(4);
                    if (docId == null || name == null || name.isEmpty()) continue;

                    String relPath = current.relativePrefix.isEmpty()
                        ? name
                        : current.relativePrefix + "/" + name;
                    boolean isDirectory = DocumentsContract.Document.MIME_TYPE_DIR.equals(mimeType);
                    Uri contentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
                    JSObject entry = null;

                    if (isDirectory) {
                        entry = new JSObject();
                        entry.put("name", name);
                        entry.put("relativePath", relPath);
                        entry.put("kind", "directory");
                        entry.put("documentId", docId);
                        entry.put("contentUri", contentUri.toString());
                        entry.put("mimeType", mimeType);
                        entry.put("size", 0);
                        entry.put("lastModified", lastModified);
                        if (!".foliaignore".equalsIgnoreCase(name)) {
                            queue.addLast(new FolderQueueItem(docId, relPath));
                        }
                    } else if (isRelevantMusicOrLyricOrCoverFile(name)) {
                        if (size > 0L) FoliaSafStreamHandler.cacheResolvedSize(contentUri.toString(), size);
                        entry = new JSObject();
                        entry.put("name", name);
                        entry.put("relativePath", relPath);
                        entry.put("kind", "file");
                        entry.put("documentId", docId);
                        entry.put("contentUri", contentUri.toString());
                        entry.put("mimeType", mimeType != null ? mimeType : "application/octet-stream");
                        entry.put("size", size);
                        entry.put("lastModified", lastModified);
                    }

                    if (entry != null) {
                        if (entryCount >= MAX_ENTRIES) {
                            throw new IllegalStateException("Folder contains more than " + MAX_ENTRIES + " relevant entries; scan stopped to protect memory.");
                        }
                        entryCount += 1;
                        if (streamChunks) {
                            batch.put(entry);
                            if (batch.length() >= BATCH_SIZE) {
                                chunkListener.onChunk(scanId, batch);
                                batch = new JSArray();
                            }
                        } else {
                            legacyEntries.put(entry);
                        }
                    }
                }
            } catch (Exception directoryError) {
                if (cancelled.get()) {
                    wasCancelled = true;
                    complete = false;
                    break;
                }
                if (directoryError instanceof IllegalStateException
                    && directoryError.getMessage() != null
                    && directoryError.getMessage().startsWith("Folder contains more than ")) {
                    throw directoryError;
                }
                failedDirectories += 1;
                complete = false;
                android.util.Log.w("FoliaNativeBridge", "SAF scan could not read directory " + current.relativePrefix, directoryError);
            }
        }

        if (streamChunks && batch.length() > 0) chunkListener.onChunk(scanId, batch);
        if (cancelled.get()) {
            wasCancelled = true;
            complete = false;
        }

        JSObject result = new JSObject();
        if (!streamChunks) result.put("entries", legacyEntries != null ? legacyEntries : new JSArray());
        result.put("scanId", scanId);
        result.put("complete", complete && failedDirectories == 0 && !wasCancelled);
        result.put("cancelled", wasCancelled);
        result.put("entryCount", entryCount);
        result.put("failedDirectories", failedDirectories);
        return result;
    }

    static boolean isRelevantMusicOrLyricOrCoverFile(String fileName) {
        if (fileName == null || fileName.isEmpty()) return false;
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (".foliaignore".equals(lower)
            || "cover.png".equals(lower)
            || "cover.jpg".equals(lower)
            || "cover.jpeg".equals(lower)) {
            return true;
        }
        return lower.endsWith(".mp3")
            || lower.endsWith(".flac")
            || lower.endsWith(".m4a")
            || lower.endsWith(".alac")
            || lower.endsWith(".wav")
            || lower.endsWith(".aif")
            || lower.endsWith(".aiff")
            || lower.endsWith(".caf")
            || lower.endsWith(".ogg")
            || lower.endsWith(".opus")
            || lower.endsWith(".aac")
            || lower.endsWith(".wma")
            || lower.endsWith(".wv")
            || lower.endsWith(".ape")
            || lower.endsWith(".tta")
            || lower.endsWith(".lrc")
            || lower.endsWith(".vtt")
            || lower.endsWith(".ttml")
            || lower.endsWith(".qrc")
            || lower.endsWith(".yrc")
            || lower.endsWith(".krc")
            || lower.endsWith(".fia")
            || lower.endsWith(".mp4")
            || lower.endsWith(".webm")
            || lower.endsWith(".mkv")
            || lower.endsWith(".m4v")
            || lower.endsWith(".mov")
            || lower.endsWith(".3gp");
    }

    private static final class FolderQueueItem {
        final String documentId;
        final String relativePrefix;

        FolderQueueItem(String documentId, String relativePrefix) {
            this.documentId = documentId;
            this.relativePrefix = relativePrefix;
        }
    }
}
