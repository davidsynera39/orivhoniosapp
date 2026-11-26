/*
  Native (iOS / Capacitor) bridge. On the web every export here is a no-op, so
  the same files run in both places. Capacitor plugins are reached through the
  Capacitor.Plugins global, so no bundler is needed.
*/
(function () {
  const cfg = window.ORIVON_CONFIG || {};
  const cap = window.Capacitor;
  const isNative = !!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
  const plugin = (name) => (cap && cap.Plugins && cap.Plugins[name]) || null;
  const TOKEN_KEY = "orivon_token";
  let token = null;

  if (isNative) document.documentElement.classList.add("native");

  async function readToken() {
    const prefs = plugin("Preferences");
    try {
      if (prefs) return (await prefs.get({ key: TOKEN_KEY })).value || null;
      return localStorage.getItem(TOKEN_KEY);
    } catch { return null; }
  }
  async function writeToken(value) {
    const prefs = plugin("Preferences");
    try {
      if (prefs) {
        if (value) await prefs.set({ key: TOKEN_KEY, value });
        else await prefs.remove({ key: TOKEN_KEY });
      } else if (value) localStorage.setItem(TOKEN_KEY, value);
      else localStorage.removeItem(TOKEN_KEY);
    } catch { /* ignore */ }
  }

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] || "");
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }

  const Native = {
    isNative,
    apiBase: isNative ? String(cfg.API_BASE || "").replace(/\/$/, "") : "",
    paymentsEnabled: !isNative || cfg.ENABLE_IN_APP_PAYMENTS === true,
    getToken: () => token,
    setToken(value) { token = value || null; return writeToken(token); },
    authHeaders() {
      if (!isNative) return {};
      const h = { "X-Orivon-Client": "ios" };
      if (token) h.Authorization = "Bearer " + token;
      return h;
    },
    url(path) { return Native.apiBase && path.startsWith("/") ? Native.apiBase + path : path; },

    // Downloads need the Bearer token, so fetch the bytes, save to cache, open the share sheet.
    async download(path) {
      if (!isNative) { window.location.href = path; return; }
      const res = await fetch(Native.url(path), { headers: Native.authHeaders() });
      if (!res.ok) throw new Error("Download failed (" + res.status + ").");
      const cd = res.headers.get("content-disposition") || "";
      const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
      const filename = m ? decodeURIComponent(m[1]) : "orivon-export";
      const data = await toBase64(await res.blob());
      const fs = plugin("Filesystem"), share = plugin("Share");
      if (!fs || !share) throw new Error("File sharing isn't available.");
      const saved = await fs.writeFile({ path: filename, data, directory: "CACHE" });
      await share.share({ title: filename, url: saved.uri });
    },

    async openExternal(url) {
      const browser = plugin("Browser");
      if (isNative && browser) return browser.open({ url });
      window.open(url, "_blank", "noopener");
    },

    ready: Promise.resolve(),
  };

  if (isNative) {
    Native.ready = readToken().then((t) => { token = t; });

    // Paystack (or any web flow) sends people back with orivon://<route>?<query>.
    const app = plugin("App");
    if (app) {
      app.addListener("appUrlOpen", (e) => {
        try {
          const u = new URL(e.url);
          if (u.protocol !== "orivon:") return;
          const route = u.host + u.pathname.replace(/\/$/, "");
          const browser = plugin("Browser");
          if (browser) browser.close().catch(() => {});
          window.location.hash = "#/" + route + u.search;
        } catch { /* ignore malformed links */ }
      });
    }

    // target=_blank doesn't work in WKWebView: in-app routes navigate, real URLs open in Safari.
    document.addEventListener("click", (ev) => {
      const a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      const href = a.getAttribute("href") || "";
      // Export buttons (<a href="/api/..." download>) need the Bearer header, so fetch + share sheet.
      if (href.startsWith("/api/") && a.hasAttribute("download")) {
        ev.preventDefault();
        Native.download(href).catch((e) => alert((e && e.message) || "Download failed."));
        return;
      }
      if (href.startsWith("#")) { if (a.target === "_blank") { ev.preventDefault(); window.location.hash = href; } return; }
      if (/^https?:\/\//i.test(href)) { ev.preventDefault(); Native.openExternal(href); }
    });
  }

  window.OrivonNative = Native;
})();
