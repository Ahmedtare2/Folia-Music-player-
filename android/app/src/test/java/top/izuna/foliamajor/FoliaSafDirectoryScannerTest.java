package top.izuna.foliamajor;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

// Unit tests for file filtering and bounded SAF scan configuration.
public class FoliaSafDirectoryScannerTest {
    @Test
    public void recognizesSupportedAudioLyricAndCoverFiles() {
        assertTrue(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile("track.FLAC"));
        assertTrue(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile("lyrics.ttml"));
        assertTrue(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile("cover.jpg"));
        assertTrue(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile(".foliaignore"));
    }

    @Test
    public void ignoresUnrelatedFilesAndEmptyNames() {
        assertFalse(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile("notes.txt"));
        assertFalse(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile(""));
        assertFalse(FoliaSafDirectoryScanner.isRelevantMusicOrLyricOrCoverFile(null));
    }

    @Test
    public void keepsBridgeBatchesAndScanLimitsBounded() {
        assertEquals(200, FoliaSafDirectoryScanner.BATCH_SIZE);
        assertEquals(100_000, FoliaSafDirectoryScanner.MAX_ENTRIES);
    }
}
