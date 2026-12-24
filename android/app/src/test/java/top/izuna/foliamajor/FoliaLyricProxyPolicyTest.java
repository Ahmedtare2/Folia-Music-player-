package top.izuna.foliamajor;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.net.MalformedURLException;
import java.net.URL;
import org.junit.Test;

// Unit tests for the Android lyric relay URL and redirect policy.
public class FoliaLyricProxyPolicyTest {
    @Test
    public void acceptsKnownHttpsProviderHosts() throws Exception {
        assertEquals("u.y.qq.com", FoliaLyricProxyPolicy.parseAndValidate("https://u.y.qq.com/cgi-bin/musicu.fcg").getHost());
        assertEquals("api.amll.dev", FoliaLyricProxyPolicy.parseAndValidate("https://api.amll.dev/ttml").getHost());
        assertEquals("lrclib.net", FoliaLyricProxyPolicy.parseAndValidate("https://lrclib.net/api/get").getHost());
    }

    @Test
    public void allowsOnlyKnownLegacyCleartextProviderHosts() throws Exception {
        assertEquals("complexsearch.kugou.com", FoliaLyricProxyPolicy.parseAndValidate("http://complexsearch.kugou.com/v2/search/song").getHost());
        assertEquals("y.gtimg.cn", FoliaLyricProxyPolicy.parseAndValidate("http://y.gtimg.cn/music/photo_new/test.jpg").getHost());
        assertThrows(MalformedURLException.class, () -> FoliaLyricProxyPolicy.parseAndValidate("http://u.y.qq.com/cgi-bin/musicu.fcg"));
        assertThrows(MalformedURLException.class, () -> FoliaLyricProxyPolicy.parseAndValidate("http://lrclib.net/api/get"));
    }

    @Test
    public void rejectsLookalikeHostsCredentialsAndNonstandardPorts() {
        assertFalse(FoliaLyricProxyPolicy.isAllowedHost("evilqq.com"));
        assertFalse(FoliaLyricProxyPolicy.isAllowedHost("kugou.com.attacker.invalid"));
        assertThrows(MalformedURLException.class, () -> FoliaLyricProxyPolicy.parseAndValidate("https://user@lrclib.net/api/get"));
        assertThrows(MalformedURLException.class, () -> FoliaLyricProxyPolicy.parseAndValidate("https://lrclib.net:8443/api/get"));
    }

    @Test
    public void validatesEveryRedirectAndBlocksHttpsDowngrade() throws Exception {
        URL current = FoliaLyricProxyPolicy.parseAndValidate("https://y.gtimg.cn/music/photo_new/cover.jpg");
        assertEquals("https://y.gtimg.cn/music/photo_new/cover-2.jpg", FoliaLyricProxyPolicy.resolveRedirect(current, "cover-2.jpg").toString());
        assertThrows(MalformedURLException.class, () -> FoliaLyricProxyPolicy.resolveRedirect(current, "http://y.gtimg.cn/music/photo_new/cover.jpg"));
        assertThrows(MalformedURLException.class, () -> FoliaLyricProxyPolicy.resolveRedirect(current, "https://attacker.invalid/redirect"));
    }

    @Test
    public void appliesBoundedRequestResponseAndRedirectLimits() {
        assertEquals(5, FoliaLyricProxyPolicy.MAX_REDIRECTS);
        assertEquals(64 * 1024, FoliaLyricProxyPolicy.MAX_REQUEST_BODY_BYTES);
        assertEquals(12 * 1024 * 1024, FoliaLyricProxyPolicy.MAX_RESPONSE_BYTES);
    }

    @Test
    public void onlyHarmlessHeadersCanCrossAHostRedirect() {
        assertTrue(FoliaLyricProxyPolicy.isSafeRedirectHeader("Accept"));
        assertTrue(FoliaLyricProxyPolicy.isSafeRedirectHeader("User-Agent"));
        assertFalse(FoliaLyricProxyPolicy.isSafeRedirectHeader("Authorization"));
        assertFalse(FoliaLyricProxyPolicy.isSafeRedirectHeader("X-Api-Key"));
        assertFalse(FoliaLyricProxyPolicy.isSafeRedirectHeader("Cookie"));
    }

    @Test
    public void onlySameHostRedirectRetainsCredentialForwardingEligibility() throws Exception {
        URL first = new URL("https://music.163.com/api/song/lyric");
        URL same = new URL("https://music.163.com/api/song/detail");
        URL different = new URL("https://lrclib.net/api/get");
        assertTrue(FoliaLyricProxyPolicy.isSameHost(first, same));
        assertFalse(FoliaLyricProxyPolicy.isSameHost(first, different));
    }
}
