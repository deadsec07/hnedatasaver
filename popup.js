const DEFAULT_QUALITY = "medium";
const select = document.getElementById("quality");
const statusEl = document.getElementById("status");

function flashSaved() {
  statusEl.style.display = "inline";
  setTimeout(() => (statusEl.style.display = "none"), 900);
}

// Load current
chrome.storage.sync.get({ preferredQuality: DEFAULT_QUALITY }, (res) => {
  const q = res.preferredQuality || DEFAULT_QUALITY;
  const opt = [...select.options].some(o => o.value === q) ? q : DEFAULT_QUALITY;
  select.value = opt;
});

// Save on change (no extra permissions)
select.addEventListener("change", () => {
  chrome.storage.sync.set({ preferredQuality: select.value }, flashSaved);
});

// show version in header
const verEl = document.getElementById("ver");
if (verEl && chrome?.runtime?.getManifest) verEl.textContent = "v" + chrome.runtime.getManifest().version;
