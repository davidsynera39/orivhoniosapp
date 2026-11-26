# Orivon for iOS

The iOS app is a [Capacitor](https://capacitorjs.com) shell: it bundles the `public/` frontend inside a native
WKWebView and talks to your **deployed** Orivon server over HTTPS (the Express/Supabase backend can't run on a phone).

## What changed vs. the web app

| Area | Change |
|---|---|
| `public/index.html` | Loads `config.js` + `native.js`; `viewport-fit=cover` for the notch. All no-ops on the web. |
| `public/app.js` | API calls go to `API_BASE` with a `Bearer` token (not cookies) in the app; exports use the share sheet; Paystack screen replaced by a notice; app opens at login (no marketing/pricing/APK page). |
| `public/style.css` | `html.native` block: safe areas, no input zoom, tap/selection tweaks. |
| `server/lib/auth.js`, `routes/auth.js`, `routes/settings.js` | Accept `Authorization: Bearer <session token>` as well as the cookie; login/register/password-change return the token **only** to requests sent with `X-Orivon-Client: ios`. Web behaviour is unchanged. |
| `server/index.js` | CORS for `capacitor://localhost` (exact-match allowlist, no credentials). |
| `scripts/build-ios-web.js`, `capacitor.config.json`, `ios/` | Build script, Capacitor config, generated Xcode project (Swift Package Manager, no CocoaPods). |

**Deploy the updated server before testing the app** (the app needs the Bearer + CORS changes).

## Build it (on a Mac)

```bash
npm install
ORIVON_API_BASE=https://your-app.onrender.com npm run ios:sync   # copies public/ -> www/ -> ios/, sets the server URL
npm run ios:open                                                  # opens Xcode
```

In Xcode: select the **App** target -> *Signing & Capabilities* -> pick your Team, change the Bundle Identifier
from `com.orivon.app` to one you own (also update `appId` in `capacitor.config.json`), then Run on a simulator or device.
Re-run `npm run ios:sync` whenever you change anything in `public/`.

`ORIVON_API_BASE` must be `https://` (iOS blocks plain http). Also set `APP_URL` on the server to the same URL.

### Mac / Xcode version
This project uses Capacitor 8, which needs a current Xcode (26). A Mac stuck on macOS Monterey can't run that, and
App Store uploads require a recent Xcode regardless. Options: a newer Mac, or a cloud Mac (Xcode Cloud, Codemagic,
GitHub Actions `macos-latest`). Capacitor 5 + Xcode 14.2 can still run on a Monterey simulator, but can't ship.

## Before App Store submission
- **Payments**: Apple requires In-App Purchase for digital subscriptions, so Paystack is off in the app
  (`ENABLE_IN_APP_PAYMENTS=false`). Pro bought on the web still applies to the account. Adding StoreKit/RevenueCat is a separate piece of work.
- **Account deletion** already exists in Settings (Apple requires it). Provide a public **Privacy Policy URL** in App Store Connect.
- Email verification / password-reset links open in Safari (they point at `APP_URL`); the user then returns and logs in.
  Universal Links would open them in-app, as a later step.
- The app icon is your 512px icon upscaled to 1024; supply a native 1024x1024 for crisp results
  (`ios/App/App/Assets.xcassets/AppIcon.appiconset`). Splash is the mark on your paper colour.
- Apple's 4.2 "minimum functionality" review rule: the app is a real authenticated product, so it should pass, but keep it in mind.
- Not yet run on a device or simulator (no Mac here). Logic was tested headlessly with a mocked Capacitor bridge.

## Build on GitHub (no Mac needed)
Push this folder as the repo root (`.env` is git-ignored). `.github/workflows/ios.yml` builds on a macOS runner.

1. Repo -> Settings -> Secrets and variables -> Actions -> **Variables**: add `ORIVON_API_BASE` (your https server URL).
2. Push to `main` (or Actions -> *iOS build* -> Run workflow). The **simulator-build** job compiles the app unsigned
   and attaches `Orivon-simulator.zip` (useful only on a Mac simulator; it can't be installed on an iPhone).
3. To get it onto a real iPhone you need a paid Apple Developer account. Create an App Store Connect API key
   (Users and Access -> Integrations, role *App Manager* or Admin), register your bundle ID and create the app in App Store Connect, then add **Secrets**:
   `APPLE_TEAM_ID`, `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID`, `APPSTORE_KEY_P8` (the full .p8 file contents).
   Run the workflow with **upload_to_testflight** ticked; the build appears in TestFlight after Apple processes it,
   and you install it with the TestFlight app. Build numbers use the run number automatically.
