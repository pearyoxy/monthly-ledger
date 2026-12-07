# iOS Home Screen PWA: local storage, file export/import, offline, GitHub Pages

Date: 2026-12-07. Scope: offline-first personal finance PWA, IndexedDB only, iPhone 13 (iOS 18/26), installed to Home Screen, hosted on GitHub Pages.

Method: pages fetched and read directly (webkit.org, bugs.webkit.org, developer.apple.com, w3c.github.io, github/docs and mdn/browser-compat-data source on GitHub). Every claim has a primary URL. "Unconfirmed" means no primary source states it. Quotes are verbatim.

Overall caveat: I found no primary source newer than the 2025 Safari 26 beta post that changes storage, eviction or file-handling behavior. Anything about iOS 18/26 specifically that is not in a cited page is marked unconfirmed.

---

## 1. Does WebKit evict IndexedDB (7-day cap)? Does it apply to Home Screen apps?

**In a Safari tab: yes, eviction is possible.**
- ITP's cap "deleting all of a website's script-writable storage after seven days of Safari use without user interaction on the site". Affected forms: Indexed DB, LocalStorage, Media keys, SessionStorage, Service Worker registrations and cache. Source: https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ (section "7-Day Cap on All Script-Writeable Storage").

**For Home Screen web apps: exempt.**
- "The first-party domain of home screen web applications is exempt from ITP's 7-day cap on all script-writeable storage, i.e. ITP always skips that domain in its website data removal algorithm." Source: https://webkit.org/tracking-prevention/ (section "Home Screen Web Application Domain Exempt From ITP").
- Same blog post: "Web applications added to the home screen are not part of Safari and thus have their own counter of days of use... We do not expect the first-party in such a web application to have its website data deleted." and "It is not the intention of Intelligent Tracking Prevention to delete website data for first parties in web applications." Source: https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ (section "A Note On Web Applications Added to the Home Screen").
- Note: the two pages describe the mechanism differently (own day counter in the 2020 blog vs. always skipped in the tracking-prevention page). The tracking-prevention page is the current one. Both reach the same result: no 7-day deletion for installed apps.

**Other eviction still applies (not ITP).**
- The 2023 storage policy post: "Eviction means automatic website data deletion that is not initiated by the user or website. It can happen under a few conditions: when exceeding the overall quota, when the system is under storage pressure, or when the site has not been interacted with by the user for some time (see Intelligent Tracking Prevention)." Data is evicted per origin as a whole, least-recently-used first. "By default, all origins use a best-effort mode, which means their persistence is not guaranteed and their data can be evicted." Source: https://webkit.org/blog/14403/updates-to-storage-policy/ (section "Storage Eviction").
- That post does not say whether the exemption above is repeated for Home Screen apps under storage pressure. Whether an installed app's IndexedDB can be evicted under device storage pressure: **unconfirmed** by any primary source (the post lists the condition without carving out Home Screen apps).
- WebKit's own stance: deletion of an installed web app's data "would [be] consider[ed] a serious bug" (same 2020 blog URL above).

## 2. navigator.storage.persist() and quotas

**Support**
- "Starting in Safari 17.0, and in WebKit apps for iOS 17, iPadOS 17 and macOS Sonoma, the Storage API is fully supported." Source: https://webkit.org/blog/14403/updates-to-storage-policy/ (section "Storage API"). Also https://webkit.org/blog/14445/webkit-features-in-safari-17-0/ ("Safari 17.0 and WebKit for iOS 17, iPadOS 17, and macOS now fully support the Storage API.").
- MDN browser-compat-data records `StorageManager.persist`/`persisted` from Safari 15.2 and `estimate` from Safari 17 (iOS mirrors desktop Safari). Source: https://github.com/mdn/browser-compat-data/blob/main/api/StorageManager.json

**What persist() does**
- "An origin can check whether storage is in persistent mode with StorageManager.persisted() and request to change the mode to be persistent with StorageManager.persist(). WebKit currently grants a request based on heuristics like whether the website is opened as a Home Screen Web App." Source: https://webkit.org/blog/14403/updates-to-storage-policy/
- "Origin might be excluded from eviction if it has active page at the time of eviction, or its storage is in persistent mode." (same page, "Storage Eviction").
- So: persist() is supported, the grant is heuristic (the exact heuristics are not published: **unconfirmed** beyond the Home Screen example), and a granted persistent origin is excluded from eviction. The code must check the returned boolean and not assume true.

**Quotas (iOS 17+)**
- Origin quota: "For a browser app, the origin quota is up to 60% of the total disk space. For other apps, the origin quota is up to 15% of the total disk space." Overall: 80% for a browser app, 20% for other apps. A "browser app" is "if it can be set as default browser".
- "When a web app is running standalone (as Home Screen Web App on iOS or Web App added to dock on macOS), it has the same origin quota and overall quota as when it is opened in a browser app."
- Source for all three: https://webkit.org/blog/14403/updates-to-storage-policy/ (section "Storage Quota"). Net: Home Screen app and Safari tab have the same quota (up to 60% of disk per origin).
- Previous behavior (pre-iOS 17): "an origin had a starting storage limit of 1 GB... the subsequent storage operation would fail in Home Screen web apps or prompt the user" (https://webkit.org/blog/14445/webkit-features-in-safari-17-0/).
- Quota is an upper bound, not a guarantee, and "quota might change based on factors like existing usage and site visit frequency". Handle `QuotaExceededError` (https://webkit.org/blog/14403/updates-to-storage-policy/).

## 3. Is Home Screen app storage separate from Safari's?

**Yes, separate. Data entered in a Safari tab will not appear in the installed app.**
- "Home Screen web apps have a standalone, app-like experience on iOS, with separate cookies and storage from the browser." Source: WWDC23 "What's new in web apps", https://developer.apple.com/videos/play/wwdc2023/10120/ (transcript).
- WebKit 17.2: when the user taps "Add to Home Screen", cookies are copied once ("including the information about login state"), but "No other kind of local storage is copied over. After a user adds a web app to the Home Screen or Dock, no other website data is shared". Source: https://webkit.org/blog/14787/webkit-features-in-safari-17-2/ (section "Login cookies").
- Tracking-prevention page: "the website data of home screen web applications is kept isolated from Safari". Source: https://webkit.org/tracking-prevention/
- Consequences: (a) data must be entered in the installed app, not in a Safari tab beforehand; (b) multiple installs are possible and each is identified by name plus manifest id (https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/: "iOS has supported multiple installs of the same web app since the very beginning"). Whether separate installs of the same origin have separate IndexedDB: **unconfirmed** (the post describes separate identities, not storage).
- Safari 26 beta: "By default, every website added to the Home Screen opens as a web app" (user can turn off "Open as Web App"). Source: https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/ . If the user turns that toggle off, the icon is a bookmark that opens in the browser, so it would use Safari's storage, not the app's. This is an inference from the two statements above; no primary page spells out the storage outcome of the toggle.

## 4. Exporting a file from an installed Home Screen app

**`<a download>` with a Blob**
- Safari iOS support for the download attribute: iOS 13 (MDN BCD `html.elements.a.download`: safari 10.1, safari_ios 13). Source: https://github.com/mdn/browser-compat-data/blob/main/html/elements/a.json . WebKit bug confirming it landed in iOS 13: https://bugs.webkit.org/show_bug.cgi?id=167341 (comment: "enabled in the iOS 13 Developer beta 1, along with true downloads support in MobileSafari").
- Blob URLs with download in Safari (iOS) work: Anne van Kesteren, comment 8, "on macOS and iOS Safari it downloads as expected." https://bugs.webkit.org/show_bug.cgi?id=216918 (that bug is about third-party WKWebView browsers, resolved as CONFIGURATION CHANGED).
- Home Screen specific: only one primary-source report found, from iOS 13 beta 6 (2019): in installed PWAs "a page pops up that shows the correct file-type, but 'unknown' as file name. After clicking this page ('Open in ...') the file target selection menu opens... and allows to select the target for the file". Same bug, comment 36: https://bugs.webkit.org/show_bug.cgi?id=167341 . Status of that behavior on iOS 18/26: **unconfirmed**. Treat `<a download>` in standalone mode as "may work with an extra step and a possibly wrong filename"; must be tested on the real device.

**Web Share API Level 2 (`navigator.share({files})` / `canShare`)**
- Safari/iOS support: `share()` from Safari 12.1, `canShare()` and the `files` parameter from Safari 14 (iOS mirrors Safari). Source: https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json
- Spec behavior: `share()` requires a secure context and transient activation ("If |global| does not have transient activation, return a promise rejected with a NotAllowedError"); `canShare()` "can be called without transient activation"; the user agent may reject files for security reasons with NotAllowedError; AbortError if the user cancels. Source: https://w3c.github.io/web-share/
- MDN's list of "usually shareable" file types includes `text/csv`, `text/plain`, `application/pdf`, but "you should always test with navigator.canShare()". `application/json` is not in that list. Source: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share . So for JSON, whether `canShare` returns true on iOS is **unconfirmed**; a fallback (share as `text/plain` with a `.json` name, or `<a download>`) is prudent.
- That the iOS share sheet offers "Save to Files" / iCloud Drive for a shared File, and that it works inside a standalone Home Screen app: **unconfirmed** by a primary source. WebKit's Web Share status for standalone apps is not documented in the pages I read.

## 5. Importing a file: `<input type="file">` in standalone mode

- `input type=file` is supported on Safari and iOS Safari since the earliest versions (BCD `html.elements.input.type_file`: safari 1, safari_ios mirror). Spec: https://html.spec.whatwg.org/multipage/input.html#file-upload-state-(type=file) . Source: https://github.com/mdn/browser-compat-data/blob/main/html/elements/input/file.json
- No primary source states a Home Screen-specific restriction on file input. Choosing from Files / iCloud Drive in standalone mode: **unconfirmed** by primary source (the picker options themselves are Safari-native UI).
- Known reliability bug class (2022, iOS 15.2, closed "CONFIGURATION CHANGED", split into bug 238318): in a Home Screen PWA left idle for hours, "The native file selector (Photo library / take photo or video / choose files) is not shown when tapping on a file field"; removing the app from the app switcher and reopening fixed it. Source: https://bugs.webkit.org/show_bug.cgi?id=235891 . Current status on iOS 18/26: **unconfirmed**. Mitigation for the app: keep a clear error/retry path and do not make restore-from-file the only recovery path.
- `webkitdirectory` is not usable on iOS (https://bugs.webkit.org/show_bug.cgi?id=271705). Irrelevant for single-file JSON import, noted for completeness.

## 6. Service worker offline support in Home Screen apps

- Service workers are available in Home Screen web apps: "Safari, applications that use SFSafariViewController, and web applications saved to your home screen". Source: https://webkit.org/blog/8090/workers-at-your-service/ (2018). Safari 26 beta post reaffirms: "If you want to provide an offline experience by using a Service Worker, great!" https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/
- Storage limits and eviction (2018 post, dated; current numbers superseded by the 2023 policy): "WebKit will remove unused service worker registrations after a period of a few weeks"; caches not opened for a few weeks are also removed; "Web Applications must be resilient to any individual cache, cache entry or service worker being removed." (https://webkit.org/blog/8090/workers-at-your-service/). The "50 MiB per partition" Cache API figure in that post predates the iOS 17 quota policy; whether it still applies is **unconfirmed**. The 2023 policy lists "Cache API" and "Service Worker" among types subject to the storage quota and eviction rules (https://webkit.org/blog/14403/updates-to-storage-policy/ "Scope").
- Service worker registrations and cache were in the ITP 7-day cap list for Safari tabs (https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/), with the Home Screen exemption described in section 1.
- Update behavior (spec): update-via-cache default is "imports"; a registration is stale after 86400 seconds (24h) since last update check, which forces a no-cache fetch of imported scripts. Source: https://w3c.github.io/ServiceWorker/ . A new worker waits until old clients close unless `skipWaiting()` is used ("The skip waiting flag of a service worker causes activation"). iOS-specific deviations from the spec for Home Screen apps (e.g., how quickly a killed app picks up a new worker): **unconfirmed**. Do not keep user data only in Cache Storage; keep it in IndexedDB.

## 7. GitHub Pages

**Private repo on the free plan: No.**
- "GitHub Pages is available in public repositories with GitHub Free and GitHub Free for organizations, and in public and private repositories with GitHub Pro, GitHub Team, GitHub Enterprise Cloud, and GitHub Enterprise Server." Source (docs source): https://raw.githubusercontent.com/github/docs/main/data/reusables/gated-features/pages.md . Corroborated by the plans page listing "GitHub Pages in public repositories" under Free: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- Even with a private repo on a paid plan, the site is public: "Pages sites are publicly available on the internet, even if the repository for the site is private (if your plan or organization allows it)". Private (access-controlled) publishing "you need to have an organization account. Additionally, your organization must use GitHub Enterprise Cloud." Sources: https://raw.githubusercontent.com/github/docs/main/content/pages/getting-started-with-github-pages/what-is-github-pages.md and https://docs.github.com/en/pages/getting-started-with-github-pages/changing-the-visibility-of-your-github-pages-site
- Implication: the app code on Pages is public regardless. This is fine because user data never leaves the device. Docs also say Pages shouldn't be used "for sensitive transactions like sending passwords or credit card numbers" (https://raw.githubusercontent.com/github/docs/main/data/reusables/pages/no_sensitive_data_pages.md): not applicable to a no-server app.
- Limits: published site no larger than 1 GB; soft bandwidth 100 GB/month; soft 10 builds/hour. Source: https://raw.githubusercontent.com/github/docs/main/content/pages/getting-started-with-github-pages/github-pages-limits.md

**HTTPS**
- "GitHub Pages sites created after June 15, 2016, and using github.io domains are served over HTTPS automatically." Source: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https . Admins can also "enforce HTTPS" (same page). A project site's default location is `<owner>.github.io/<repositoryname>` (https://raw.githubusercontent.com/github/docs/main/content/pages/getting-started-with-github-pages/what-is-github-pages.md). HTTPS is required for service workers and `navigator.share` (secure context: https://w3c.github.io/web-share/).

**/repo/ subpath gotchas (from the specs)**
- SW scope: default maximum scope "defaults to the path the script sits in" (e.g., `/js/sw.js` gets scope `/js/`). A worker at `/repo/sw.js` gets scope `/repo/`, which is what we want. A worker at a deeper path cannot widen scope without the `Service-Worker-Allowed` response header ("Servers can remove the path restriction by setting a Service-Worker-Allowed header"). Source: https://w3c.github.io/ServiceWorker/ . Whether GitHub Pages lets you set custom response headers: **unconfirmed** (no GitHub docs page states this; assume not), so place `sw.js` at the repo root of the site (`/repo/sw.js`).
- Manifest: relative `start_url` is resolved "using manifest URL as the base URL"; `start_url` must be within scope; default scope "defaults to the parent path of the manifest/start_url member". Source: https://w3c.github.io/manifest/ . So put `manifest.webmanifest` at `/repo/`, and use relative `start_url: "./"` (or `"/repo/"`) and `scope: "./"`. Absolute paths like `/index.html` would resolve to the user-site root and be outside scope.
- Because the origin is `username.github.io` (shared with all of that user's other project sites), IndexedDB, localStorage and Cache Storage are shared at the origin level across repos on that account. Origin definition is in the standard web model; not a GitHub-specific claim. If another repo under the same account ran script, it would see this origin's storage (inference; use unique DB names).
- Asset URLs in a built SPA must be relative to the base path (build tool "base" setting), and SPA deep links 404 on Pages (no rewrite rules): **unconfirmed** from GitHub docs; the usual mitigation is hash routing or a `404.html` fallback, but I have not found a primary source for Pages' handling.
- Cache-Control headers set by Pages for `sw.js`: **unconfirmed**. The spec's 24h stale rule above limits worst-case update delay for imports; for the main script the browser's HTTP cache semantics apply.

---

## Implications for the app

- Install-first workflow: the user must open the Home Screen icon and enter data there. Nothing entered in a Safari tab is carried over (only cookies at install). Show an in-app notice if the app detects it is running in a browser tab (`navigator.standalone` is not covered by a primary source I read; the `display-mode: standalone` media query is the standard route, but I did not verify its iOS behavior in a primary source: unconfirmed).
- The 7-day ITP wipe does not apply to the installed app (Apple/WebKit statement), but the same site opened in a Safari tab is at risk. Do not rely on Safari-tab use.
- Call `navigator.storage.persist()` at startup in the installed app, record the boolean, and surface it in settings. The grant is heuristic, may be false, and eviction under device storage pressure is not formally excluded for non-persistent origins.
- Quota is large on iOS 17+ (up to 60% of disk per origin); still handle `QuotaExceededError` and check `estimate()`.
- Do not treat on-device IndexedDB as the only copy. Provide manual export (backup) and import as first-class features, and nudge the user periodically ("last backup N days ago"). Deleting the app, "Offload", or removing website data destroys the data; WebKit pages treat eviction as best-effort (not guaranteed).
- Export UX: implement a share path first (`navigator.canShare({files})` then `navigator.share`, from a click handler), with `<a download>` + Blob URL as fallback. Prefer CSV or plain-text-typed files if `canShare` rejects `application/json`. Both paths are unconfirmed for standalone mode on iOS 18/26 and must be tested on the iPhone 13 before release.
- Import UX: `<input type="file">` is standard; test it in the installed app after the app has been idle/backgrounded (bug 235891 history) and keep a retry path. Validate and version imported JSON.
- Service worker: register at `/repo/sw.js` for scope `/repo/`; precache the app shell; keep data in IndexedDB, never in Cache Storage. Expect cache/registration removal after weeks of non-use and make the app recover from an empty cache when online. Plan an update strategy (version in cache name, `skipWaiting` + user-prompted reload) and test updates on the device.
- Manifest and paths: use relative `start_url`/`scope`, serve manifest and SW from the repo subpath, and set the build tool's base path to `/repo/`. Use hash routing or a `404.html` fallback (unconfirmed Pages behavior) and unique DB names, since `username.github.io` is a shared origin.
- Hosting: free plan means the repo must be public (Pages from private repos needs Pro/Team/Enterprise, and the published site is public anyway). Put no secrets or personal data in the repo. HTTPS is automatic on `github.io`.
- If the user disables "Open as Web App" on iOS 26 (or adds the site as a plain bookmark), the icon opens in Safari with different storage and the 7-day cap applies. Detect and warn.

## Open items needing on-device testing (iPhone 13)

1. `<a download>` Blob in standalone: works? filename correct?
2. `navigator.canShare({files:[JSON File]})` result; does the share sheet offer "Save to Files"?
3. File input from Files/iCloud Drive in standalone, including after backgrounding.
4. `navigator.storage.persist()` result in the installed app.
5. Service worker update pickup after a deploy when the app was force-quit.
