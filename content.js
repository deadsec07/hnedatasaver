// content.js — runs in the content-script (isolated) world.
// It injects "injected.js" into the page (MAIN world) so we can call the YouTube player API,
// and passes the user's preferred quality via postMessage.

const EXT_MSG_SOURCE = "hnedatasaver";
const DEFAULT_QUALITY = "medium"; // 360p default if user hasn’t chosen yet

let preferred = null;

// Inject the MAIN-world script as early as possible
(function injectMainWorld() {
  try {
    const s = document.createElement("script");
    s.src = chrome.runtime.getURL("injected.js");
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {
    // Ignore
  }
})();

// Send the latest preference to page
function sendPrefToPage(q) {
  window.postMessage({ source: EXT_MSG_SOURCE, type: "SET_QUALITY", quality: q }, "*");
}

// Load stored preference and push it to page
chrome.storage.sync.get({ preferredQuality: DEFAULT_QUALITY }, (res) => {
  preferred = res.preferredQuality || DEFAULT_QUALITY;
  sendPrefToPage(preferred);
});

// Listen for storage changes (user flips option while tab is open)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  if (changes.preferredQuality) {
    preferred = changes.preferredQuality.newValue || DEFAULT_QUALITY;
    sendPrefToPage(preferred);
  }
});

// On SPA navigations, nudge the page to re-apply (YouTube fires custom events)
const reapply = () => sendPrefToPage(preferred || DEFAULT_QUALITY);
document.addEventListener("yt-navigate-start", reapply, true);
document.addEventListener("yt-navigate-finish", reapply, true);
document.addEventListener("yt-page-data-updated", reapply, true);

// As a fallback (when custom events don’t fire), watch URL changes
let lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    reapply();
  }
}).observe(document, { subtree: true, childList: true });
