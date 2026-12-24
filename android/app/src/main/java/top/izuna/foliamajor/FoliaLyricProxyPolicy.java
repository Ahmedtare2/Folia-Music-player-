package top.izuna.foliamajor;

import java.net.MalformedURLException;
import java.net.URL;
import java.util.Locale;

/** Narrow URL policy for the native lyric relay; every redirect is checked again. */
final class FoliaLyricProxyPolicy {
    static final int MAX_REDIRECTS = 5;
    static final int MAX_REQUEST_BODY_BYTES = 64 * 1024;
    static final int MAX_RESPONSE_BYTES = 12 * 1024 * 1024;

    private FoliaLyricProxyPolicy() {}

    static URL parseAndValidate(String rawUrl) throws MalformedURLException {
        URL url = new URL(rawUrl);
        validate(url);
        return url;
    }

    static URL resolveRedirect(URL current, String location) throws MalformedURLException {
        if (location == null || location.trim().isEmpty()) {
            throw new MalformedURLException("Redirect has no Location header");
        }
        URL next = new URL(current, location.trim());
        validate(next);
        if ("https".equalsIgnoreCase(current.getProtocol()) && "http".equalsIgnoreCase(next.getProtocol())) {
            throw new MalformedURLException("HTTPS-to-HTTP redirects are not allowed");
        }
        return next;
    }

    static boolean isSameHost(URL first, URL second) {
        return first.getHost() != null && second.getHost() != null
            && first.getHost().equalsIgnoreCase(second.getHost());
    }

    static boolean isSafeRedirectHeader(String headerName) {
        if (headerName == null) return false;
        String header = headerName.toLowerCase(Locale.ROOT);
        return "accept".equals(header)
            || "accept-language".equals(header)
            || "user-agent".equals(header)
            || "content-type".equals(header)
            || "range".equals(header);
    }

    static boolean isAllowedHost(String hostname) {
        if (hostname == null || hostname.isEmpty()) return false;
        String host = hostname.toLowerCase(Locale.ROOT);
        return "qq.com".equals(host)
            || host.endsWith(".qq.com")
            || "y.gtimg.cn".equals(host)
            || "kugou.com".equals(host)
            || host.endsWith(".kugou.com")
            || "kgimg.com".equals(host)
            || host.endsWith(".kgimg.com")
            || "api.amll.dev".equals(host)
            || "163.com".equals(host)
            || host.endsWith(".163.com")
            || "lrclib.net".equals(host);
    }

    private static void validate(URL url) throws MalformedURLException {
        if (url == null) throw new MalformedURLException("Missing URL");
        String scheme = url.getProtocol() == null ? "" : url.getProtocol().toLowerCase(Locale.ROOT);
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            throw new MalformedURLException("Only HTTP and HTTPS lyric proxy URLs are allowed");
        }
        if (url.getAuthority() == null || url.getAuthority().contains("@")) {
            throw new MalformedURLException("URL user information is not allowed");
        }
        String host = url.getHost();
        if (!isAllowedHost(host)) {
            throw new MalformedURLException("Forbidden lyric proxy host: " + host);
        }
        int port = url.getPort();
        int expectedPort = "https".equals(scheme) ? 443 : 80;
        if (port != -1 && port != expectedPort) {
            throw new MalformedURLException("Non-standard ports are not allowed for lyric proxy URLs");
        }
        if ("http".equals(scheme) && !isAllowedCleartextHost(host)) {
            throw new MalformedURLException("Cleartext HTTP is not allowed for this lyric provider host");
        }
    }

    private static boolean isAllowedCleartextHost(String hostname) {
        String host = hostname == null ? "" : hostname.toLowerCase(Locale.ROOT);
        return "y.gtimg.cn".equals(host)
            || "kugou.com".equals(host)
            || host.endsWith(".kugou.com")
            || "kgimg.com".equals(host)
            || host.endsWith(".kgimg.com");
    }
}
