// injected.js — executes in the page's MAIN world so it can talk to YouTube's internal player.
//
// Strategy:
// 1) Track a "preferredQuality" value sent via window.postMessage from the content script.
// 2) On player ready / video start / SPA navigation, pick the best ≤ preferredQuality
//    from getAvailableQualityLevels() and call setPlaybackQualityRange + setPlaybackQuality.
// 3) Retry a few times because YouTube can override quality early in playback.

(() => {
  const EXT_MSG_SOURCE = "hnedatasaver";

  // Highest -> lowest, then 'auto'
  const QUALITY_ORDER = [
    "highres", "hd2880", "hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny", "auto"
  ];

  let preferredQuality = "medium";
  let lastAppliedForVideoId = null;

  // Utility: find best quality not exceeding the preferred target
  function chooseQuality(available, preferred) {
    const orderIndex = (q) => {
      const i = QUALITY_ORDER.indexOf(q);
      return i === -1 ? QUALITY_ORDER.length : i;
    };

    // If preferred is 'auto', just return 'auto' if present
    if (preferred === "auto" && available.includes("auto")) {
      return "auto";
    }

    const targetIdx = orderIndex(preferred);
    // Pick the first available quality whose order index >= targetIdx (i.e., equal or lower)
    // Because QUALITY_ORDER is from highest -> lowest -> auto, we want the one with index >= targetIdx.
    const availableSorted = [...available].sort((a, b) => orderIndex(a) - orderIndex(b));
    for (const q of availableSorted) {
      if (orderIndex(q) >= targetIdx) return q;
    }
    // Fallback: the lowest available (last in sorted)
    return availableSorted[availableSorted.length - 1] || "auto";
  }

  function getPlayer() {
    // Common locations for the main player
    const el = document.getElementById("movie_player")
           || document.querySelector("#movie_player")
           || document.querySelector("ytd-player #movie_player")
           || document.querySelector("ytd-watch-flexy #movie_player");
    return el || null;
  }

  function getVideoId() {
    try {
      // Try extracting from player or URL
      const url = new URL(location.href);
      if (url.pathname.startsWith("/shorts/")) return url.pathname.split("/")[2] || null;
      if (url.searchParams.has("v")) return url.searchParams.get("v");
      // Sometimes YouTube exposes playerResponse on the player element:
      const p = getPlayer();
      const pr = p?.getPlayerResponse?.() || p?.playerResponse;
      return pr?.videoDetails?.videoId || null;
    } catch {
      return null;
    }
  }

  function applyQualityOnce(reason = "manual") {
    const player = getPlayer();
    if (!player) return false;

    try {
      const levels = player.getAvailableQualityLevels?.() || [];
      if (!levels.length) return false;

      const chosen = chooseQuality(levels, preferredQuality);

      // Apply twice (range + immediate)
      if (typeof player.setPlaybackQualityRange === "function") {
        player.setPlaybackQualityRange(chosen, chosen);
      }
      if (typeof player.setPlaybackQuality === "function") {
        player.setPlaybackQuality(chosen);
      }
      if (typeof player.updateVideoQuality === "function") {
        player.updateVideoQuality(chosen);
      }

      // Tag for current video to avoid spamming
      lastAppliedForVideoId = getVideoId();

      // console.debug("[HNEDatasaver] Applied:", chosen, "Reason:", reason, "Avail:", levels);
      return true;
    } catch {
      return false;
    }
  }

  function applyQualityWithRetries(reason = "retry") {
    // Hit a few times over the first seconds of playback/navigate to beat "Auto"
    const delays = [0, 250, 800, 2000, 5000];
    delays.forEach((d) => setTimeout(() => applyQualityOnce(reason), d));
  }

  // Hook YouTube lifecycle to re-apply when needed
  function hookPlayerEvents() {
    const p = getPlayer();
    if (!p || p._hnedatasaverHooked) return;

    p._hnedatasaverHooked = true;

    // onStateChange: 1=PLAYING, 3=BUFFERING often where YT picks auto
    try {
      p.addEventListener?.("onStateChange", (state) => {
        if (state === 1 || state === 3) applyQualityWithRetries("onStateChange");
      });
    } catch {}

    // API changes (when player swapped)
    try {
      p.addEventListener?.("onApiChange", () => applyQualityWithRetries("onApiChange"));
    } catch {}
  }

  // For SPA navigations and DOM morphing, observe and re-hook
  const mo = new MutationObserver(() => {
    hookPlayerEvents();

    const vid = getVideoId();
    if (vid && vid !== lastAppliedForVideoId) {
      applyQualityWithRetries("mutation-video-change");
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  // Listen to YouTube’s custom SPA events when they exist
  document.addEventListener("yt-navigate-finish", () => {
    hookPlayerEvents();
    applyQualityWithRetries("yt-navigate-finish");
  }, true);

  document.addEventListener("yt-page-data-updated", () => {
    hookPlayerEvents();
    applyQualityWithRetries("yt-page-data-updated");
  }, true);

  // Messages from content.js to update preference
  window.addEventListener("message", (e) => {
    if (e.source !== window) return;
    const data = e.data;
    if (!data || data.source !== EXT_MSG_SOURCE) return;

    if (data.type === "SET_QUALITY") {
      preferredQuality = String(data.quality || "medium");
      // Apply immediately on receipt
      hookPlayerEvents();
      applyQualityWithRetries("set-quality");
    }
  });

  // First pass in case the content script injected after the player was ready
  hookPlayerEvents();
  applyQualityWithRetries("boot");
})();
