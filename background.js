// background.js (MV3 service worker) — shows a tiny badge with the chosen default quality.
// Minimal: no 'tabs' permission; badge is global (same on all tabs).

const DEFAULT_QUALITY = "medium";

// Map quality code -> short badge text (max ~4 chars is ideal)
function toBadgeText(q) {
  switch (q) {
    case "highres": return "8K";
    case "hd2880":  return "2880";
    case "hd2160":  return "4K";
    case "hd1440":  return "1440";
    case "hd1080":  return "1080";
    case "hd720":   return "720";
    case "large":   return "480";
    case "medium":  return "360";
    case "small":   return "240";
    case "tiny":    return "144";
    case "auto":    return "AUTO";
    default:        return "AUTO";
  }
}

async function readPref() {
  return new Promise((resolve) => {
    chrome.storage.sync.get({ preferredQuality: DEFAULT_QUALITY }, (res) => {
      resolve(res.preferredQuality || DEFAULT_QUALITY);
    });
  });
}

async function setBadgeFromPref() {
  const q = await readPref();
  const text = toBadgeText(q);
  chrome.action.setBadgeText({ text });
}

// Set a readable background color once
chrome.action.setBadgeBackgroundColor({ color: "#0ea5e9" }); // teal-ish

// On install / startup, initialize badge
chrome.runtime.onInstalled.addListener(() => { setBadgeFromPref(); });
chrome.runtime.onStartup.addListener(() => { setBadgeFromPref(); });

// When user changes the setting via popup, update immediately
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync") return;
  if (changes.preferredQuality) setBadgeFromPref();
});
