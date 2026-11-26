/*
  Runtime config. On the web this file is left as-is (the app talks to its own
  origin). The iOS build script (scripts/build-ios-web.js) rewrites this file
  inside www/ with your real server URL.
*/
window.ORIVON_CONFIG = {
  // Base URL of the Orivon server the native app talks to, no trailing slash.
  API_BASE: "",
  // Apple requires In-App Purchase for digital subscriptions sold inside iOS apps
  // (App Store Guideline 3.1.1). Leave false for App Store builds; the Pro screen
  // then explains how to manage the plan instead of opening Paystack.
  ENABLE_IN_APP_PAYMENTS: false,
};
