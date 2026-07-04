/**
 * Halo Moments Live Photo progressive enhancement.
 *
 * This script keeps list pages bandwidth friendly: posters load first, preview videos are attached
 * only when an item is near the viewport or the user starts interacting with it.
 */
(function () {
  "use strict";

  const config = {
    rootMargin: "240px",
    maxWarmups: 2,
    touchDelay: 120,
  };

  let activeWarmups = 0;
  let gallery;
  let galleryMedia = [];
  let galleryIndex = 0;
  let longPressTimer;
  let warmupObserver;

  function injectStyles() {
    if (document.getElementById("halo-live-photo-style")) {
      return;
    }
    const style = document.createElement("style");
    style.id = "halo-live-photo-style";
    style.textContent = `
      .halo-live-photo{position:relative!important;display:inline-block!important;overflow:hidden!important;cursor:pointer!important;border-radius:8px!important;background:#f3f4f6!important;-webkit-tap-highlight-color:transparent!important;user-select:none!important;-webkit-user-select:none!important;-webkit-touch-callout:none!important;transform:scale(1)!important;transition:transform .35s cubic-bezier(.2,0,0,1)!important}
      .halo-live-photo.is-playing,.halo-live-photo.playing{transform:scale(1.01)!important;z-index:10!important}
      .halo-live-photo>img,.halo-live-photo>video{display:block!important;width:100%!important;height:100%!important;object-fit:cover!important;margin:0!important;padding:0!important;border:0!important}
      .halo-live-photo>img{opacity:1!important;transition:opacity .25s ease!important}
      .halo-live-photo>video{position:absolute!important;inset:0!important;opacity:0!important;pointer-events:none!important;transition:opacity .18s ease!important}
      .halo-live-photo>video::-webkit-media-controls,.halo-live-photo-gallery__body.is-live-photo video::-webkit-media-controls,.halo-live-photo>video::-webkit-media-controls-enclosure,.halo-live-photo-gallery__body.is-live-photo video::-webkit-media-controls-enclosure{display:none!important}
      .halo-live-photo.is-playing>video,.halo-live-photo.playing>video{opacity:1!important}
      .halo-live-photo.is-playing>img,.halo-live-photo.playing>img{opacity:0!important}
      .halo-live-photo__badge,.live-badge{position:absolute!important;left:8px!important;top:8px!important;z-index:3!important;display:block!important;width:auto!important;height:auto!important;min-width:0!important;min-height:0!important;border-radius:4px!important;background:rgba(255,255,255,.25)!important;backdrop-filter:blur(20px) saturate(180%)!important;-webkit-backdrop-filter:blur(20px) saturate(180%)!important;color:#fff!important;font:600 10px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;letter-spacing:.08em!important;padding:4px 8px!important;text-transform:uppercase!important;pointer-events:none!important;box-sizing:border-box!important;border:.5px solid rgba(255,255,255,.3)!important;opacity:1!important;transform:scale(1)!important;white-space:nowrap!important}
      .halo-live-photo.is-playing .halo-live-photo__badge,.halo-live-photo.is-playing .live-badge,.halo-live-photo.playing .halo-live-photo__badge,.halo-live-photo.playing .live-badge{background:rgba(255,204,0,.5)!important;border-color:rgba(255,204,0,.6)!important}
      .halo-live-photo-gallery{position:fixed!important;inset:0!important;z-index:99999!important;display:none!important;background:rgba(0,0,0,.94)!important;color:#fff!important;align-items:center!important;justify-content:center!important;-webkit-tap-highlight-color:transparent!important}
      .halo-live-photo-gallery.is-open{display:flex!important}
      .halo-live-photo-gallery button{all:unset!important;appearance:none!important;-webkit-appearance:none!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;overflow:hidden!important;white-space:nowrap!important;padding:0!important;margin:0!important;border:0!important;text-align:center!important;cursor:pointer!important;user-select:none!important;-webkit-user-select:none!important}
      .halo-live-photo-gallery button::before,.halo-live-photo-gallery button::after{content:none!important;display:none!important}
      .halo-live-photo-gallery__close{position:absolute!important;right:18px!important;top:16px!important;width:36px!important;height:36px!important;min-width:36px!important;min-height:36px!important;max-width:36px!important;max-height:36px!important;inline-size:36px!important;block-size:36px!important;border-radius:50%!important;background:rgba(255,255,255,.16)!important;color:#fff!important;font:300 24px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;z-index:4!important}
      .halo-live-photo-gallery__counter{position:absolute!important;left:20px!important;top:22px!important;font:500 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;color:rgba(255,255,255,.78)!important;z-index:4!important}
      .halo-live-photo-gallery__body{max-width:92vw!important;max-height:84vh!important;position:relative!important;line-height:0!important;user-select:none!important;-webkit-user-select:none!important;-webkit-touch-callout:none!important;transform:scale(1)!important;transition:transform .35s cubic-bezier(.2,0,0,1)!important}
      .halo-live-photo-gallery__body.is-playing,.halo-live-photo-gallery__body.playing{transform:scale(1.01)!important}
      .halo-live-photo-gallery__body img,.halo-live-photo-gallery__body video{display:block!important;max-width:92vw!important;max-height:84vh!important;border-radius:10px!important;object-fit:contain!important;margin:0!important;padding:0!important;border:0!important;transition:opacity .18s ease!important}
      .halo-live-photo-gallery__body video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;opacity:0!important;pointer-events:none!important}
      .halo-live-photo-gallery__body.is-playing img,.halo-live-photo-gallery__body.playing img{opacity:0!important}
      .halo-live-photo-gallery__body.is-playing video,.halo-live-photo-gallery__body.playing video{opacity:1!important}
      .halo-live-photo-gallery__badge,.gallery-live-badge{position:absolute!important;left:12px!important;top:12px!important;z-index:3!important;display:block!important;width:auto!important;min-width:0!important;min-height:0!important;border-radius:5px!important;background:rgba(255,255,255,.22)!important;backdrop-filter:blur(20px) saturate(180%)!important;-webkit-backdrop-filter:blur(20px) saturate(180%)!important;color:#fff!important;font:600 11px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;letter-spacing:.08em!important;padding:5px 9px!important;text-transform:uppercase!important;pointer-events:none!important;border:.5px solid rgba(255,255,255,.28)!important;white-space:nowrap!important;box-sizing:border-box!important}
      .halo-live-photo-gallery__body.is-playing .halo-live-photo-gallery__badge,.halo-live-photo-gallery__body.is-playing .gallery-live-badge,.halo-live-photo-gallery__body.playing .halo-live-photo-gallery__badge,.halo-live-photo-gallery__body.playing .gallery-live-badge{background:rgba(255,204,0,.5)!important;border-color:rgba(255,204,0,.6)!important}
      .halo-live-photo-gallery__nav{position:absolute!important;top:50%!important;width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;max-width:48px!important;max-height:48px!important;inline-size:48px!important;block-size:48px!important;margin-top:-24px!important;border-radius:50%!important;background:rgba(255,255,255,.16)!important;color:#fff!important;font:400 28px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;z-index:4!important}
      .halo-live-photo-gallery__nav.prev{left:18px!important}
      .halo-live-photo-gallery__nav.next{right:18px!important}
    `;
    document.head.appendChild(style);
  }

  function supportsMotion() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection && connection.saveData) {
      return false;
    }
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function previewUrl(media) {
    return media.previewVideoUrl || media.videoUrl;
  }

  function posterUrl(media) {
    return media.posterUrl || media.url;
  }

  function thumbnailUrl(url, size) {
    if (!url) {
      return "";
    }
    return `/apis/api.storage.halo.run/v1alpha1/thumbnails/-/via-uri?uri=${encodeURIComponent(
      url
    )}&size=${size}`;
  }

  async function fetchMoment(name) {
    const response = await fetch(`/apis/api.moment.halo.run/v1alpha1/moments/${name}`, {
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      return null;
    }
    return response.json();
  }

  function ensureVideo(container, src) {
    if (!src || container.querySelector("video")) {
      return container.querySelector("video");
    }
    const video = document.createElement("video");
    configureLiveVideo(video, "metadata");
    video.src = src;
    container.appendChild(video);
    return video;
  }

  function configureLiveVideo(video, preload) {
    video.controls = false;
    video.removeAttribute("controls");
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = preload;
    video.loop = false;
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.setAttribute("x5-playsinline", "");
    video.setAttribute("x5-video-player-type", "h5-page");
    video.setAttribute("disablepictureinpicture", "");
    video.setAttribute("controlsList", "nodownload nofullscreen noremoteplayback");
  }

  function warmup(container, src) {
    if (!supportsMotion() || container.dataset.warmed || activeWarmups >= config.maxWarmups) {
      return;
    }
    container.dataset.warmed = "true";
    activeWarmups++;
    const video = ensureVideo(container, src);
    const release = () => {
      activeWarmups = Math.max(0, activeWarmups - 1);
      video?.removeEventListener("loadedmetadata", release);
      video?.removeEventListener("error", release);
    };
    video?.addEventListener("loadedmetadata", release);
    video?.addEventListener("error", release);
  }

  function play(container, src) {
    if (!supportsMotion()) {
      return;
    }
    const video = ensureVideo(container, src);
    if (!video) {
      return;
    }
    container.classList.add("is-playing", "playing");
    video.currentTime = 0;
    video.play().catch(() => {
      container.classList.remove("is-playing", "playing");
    });
    video.addEventListener(
      "ended",
      () => {
        container.classList.remove("is-playing", "playing");
      },
      { once: true }
    );
  }

  function stop(container) {
    const video = container.querySelector("video");
    if (video) {
      video.pause();
    }
    container.classList.remove("is-playing", "playing");
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = undefined;
    }
  }

  function createLivePhoto(media, mediaList, index) {
    const src = previewUrl(media);
    const container = document.createElement("span");
    container.className = "halo-live-photo fancybox mo_img";
    container.dataset.previewSrc = src || "";

    const img = document.createElement("img");
    img.alt = "Live Photo";
    img.draggable = false;
    img.loading = "lazy";
    img.src = thumbnailUrl(posterUrl(media), "m");
    img.addEventListener("load", () => container.classList.add("loaded"), { once: true });
    container.appendChild(img);

    const badge = document.createElement("span");
    badge.className = "halo-live-photo__badge live-badge";
    badge.textContent = "LIVE";
    container.appendChild(badge);

    container.addEventListener("mouseenter", () => warmup(container, src));
    container.addEventListener("mouseleave", () => stop(container));
    container.addEventListener("mousedown", () => play(container, src));
    container.addEventListener("mouseup", () => stop(container));
    container.addEventListener(
      "touchstart",
      () => {
        warmup(container, src);
        longPressTimer = window.setTimeout(() => play(container, src), config.touchDelay);
      },
      { passive: true }
    );
    container.addEventListener("touchend", () => stop(container));
    container.addEventListener("touchcancel", () => stop(container));
    container.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openGallery(mediaList, index);
    });
    container.addEventListener("contextmenu", (event) => event.preventDefault());

    return container;
  }

  function createPhoto(media, mediaList, index) {
    const span = document.createElement("span");
    span.className = "fancybox mo_img";
    span.style.cursor = "pointer";
    const img = document.createElement("img");
    img.loading = "lazy";
    img.src = thumbnailUrl(media.url, "m");
    span.appendChild(img);
    span.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openGallery(mediaList, index);
    });
    return span;
  }

  function createVideo(media) {
    const video = document.createElement("video");
    video.src = media.url;
    video.controls = true;
    video.preload = "metadata";
    video.style.maxWidth = "100%";
    return video;
  }

  function normalizeMedia(media) {
    if (media.type !== "LIVE_PHOTO") {
      return media;
    }
    return {
      ...media,
      posterUrl: posterUrl(media),
      previewVideoUrl: previewUrl(media),
    };
  }

  async function processMomentElement(element) {
    if (element.dataset.livePhotoProcessed) {
      return;
    }
    const id = element.id || "";
    if (!id.startsWith("post-moment-")) {
      return;
    }
    const name = id.replace("post-", "");
    const imgList = element.querySelector(".img_list .list_inner");
    if (!imgList) {
      return;
    }
    element.dataset.livePhotoProcessed = "true";

    const moment = await fetchMoment(name);
    const medium = moment?.spec?.content?.medium;
    if (!Array.isArray(medium) || !medium.some((item) => item.type === "LIVE_PHOTO")) {
      return;
    }

    const mediaList = medium.map(normalizeMedia);
    imgList.innerHTML = "";
    mediaList.forEach((media, index) => {
      if (media.type === "LIVE_PHOTO") {
        imgList.appendChild(createLivePhoto(media, mediaList, index));
      } else if (media.type === "PHOTO") {
        imgList.appendChild(createPhoto(media, mediaList, index));
      } else if (media.type === "VIDEO") {
        imgList.appendChild(createVideo(media));
      }
    });
    imgList.setAttribute("num", String(mediaList.length));
  }

  function scan() {
    document.querySelectorAll("[id^='post-moment-']").forEach(processMomentElement);
  }

  function observeWarmups() {
    if (!("IntersectionObserver" in window)) {
      return;
    }
    if (!warmupObserver) {
      warmupObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) {
              return;
            }
            const target = entry.target;
            warmup(target, target.dataset.previewSrc);
            warmupObserver.unobserve(target);
          });
        },
        { rootMargin: config.rootMargin }
      );
    }
    document.querySelectorAll(".halo-live-photo:not([data-warmup-observed])").forEach((element) => {
      element.dataset.warmupObserved = "true";
      warmupObserver.observe(element);
    });
  }

  function createGallery() {
    if (gallery) {
      return;
    }
    gallery = document.createElement("div");
    gallery.className = "halo-live-photo-gallery";
    gallery.innerHTML = `
      <button class="halo-live-photo-gallery__close" aria-label="Close">×</button>
      <div class="halo-live-photo-gallery__counter"></div>
      <button class="halo-live-photo-gallery__nav prev" aria-label="Previous">‹</button>
      <div class="halo-live-photo-gallery__body"></div>
      <button class="halo-live-photo-gallery__nav next" aria-label="Next">›</button>
    `;
    gallery.querySelector(".halo-live-photo-gallery__close").addEventListener("click", closeGallery);
    gallery.querySelector(".prev").addEventListener("click", () => showGalleryItem(galleryIndex - 1));
    gallery.querySelector(".next").addEventListener("click", () => showGalleryItem(galleryIndex + 1));
    gallery.addEventListener("click", (event) => {
      if (event.target === gallery) {
        closeGallery();
      }
    });
    document.body.appendChild(gallery);
    document.addEventListener("keydown", (event) => {
      if (!gallery.classList.contains("is-open")) {
        return;
      }
      if (event.key === "Escape") {
        closeGallery();
      } else if (event.key === "ArrowLeft") {
        showGalleryItem(galleryIndex - 1);
      } else if (event.key === "ArrowRight") {
        showGalleryItem(galleryIndex + 1);
      }
    });
  }

  function openGallery(mediaList, startIndex) {
    createGallery();
    galleryMedia = mediaList;
    galleryIndex = startIndex;
    gallery.classList.add("is-open");
    document.body.style.overflow = "hidden";
    showGalleryItem(startIndex);
  }

  function closeGallery() {
    if (!gallery) {
      return;
    }
    gallery.classList.remove("is-open");
    document.body.style.overflow = "";
    const video = gallery.querySelector("video");
    if (video) {
      video.pause();
    }
  }

  function showGalleryItem(index) {
    if (!galleryMedia.length) {
      return;
    }
    galleryIndex = Math.max(0, Math.min(index, galleryMedia.length - 1));
    const media = galleryMedia[galleryIndex];
    const body = gallery.querySelector(".halo-live-photo-gallery__body");
    const counter = gallery.querySelector(".halo-live-photo-gallery__counter");
    body.classList.remove("is-playing", "playing", "is-live-photo");
    body.innerHTML = "";
    body.onmousedown = null;
    body.ontouchstart = null;
    body.onmouseup = null;
    body.ontouchend = null;
    body.ontouchcancel = null;
    body.oncontextmenu = null;
    counter.textContent = `${galleryIndex + 1} / ${galleryMedia.length}`;

    const img = document.createElement("img");
    img.src = media.type === "LIVE_PHOTO" ? posterUrl(media) : media.url;
    img.draggable = false;
    body.appendChild(img);

    if (media.type === "LIVE_PHOTO" && previewUrl(media)) {
      body.classList.add("is-live-photo");
      const video = document.createElement("video");
      video.src = previewUrl(media);
      configureLiveVideo(video, "metadata");
      video.poster = posterUrl(media);
      body.appendChild(video);
      const badge = document.createElement("span");
      badge.className = "halo-live-photo-gallery__badge gallery-live-badge";
      badge.textContent = "LIVE";
      body.appendChild(badge);
      const playPreview = () => {
        body.classList.add("is-playing", "playing");
        video.currentTime = 0;
        video.play().catch(() => body.classList.remove("is-playing", "playing"));
      };
      const stopPreview = () => {
        video.pause();
        body.classList.remove("is-playing", "playing");
      };
      video.addEventListener("ended", stopPreview);
      body.onmousedown = playPreview;
      body.ontouchstart = playPreview;
      body.onmouseup = stopPreview;
      body.ontouchend = stopPreview;
      body.ontouchcancel = stopPreview;
      body.oncontextmenu = (event) => event.preventDefault();
    } else if (media.type === "VIDEO") {
      const video = document.createElement("video");
      video.src = media.url;
      video.controls = true;
      video.preload = "metadata";
      body.innerHTML = "";
      body.appendChild(video);
    }
  }

  function observeDom() {
    const observer = new MutationObserver(() => {
      scan();
      observeWarmups();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    injectStyles();
    scan();
    window.setTimeout(observeWarmups, 300);
    observeDom();
  }

  window.HaloLivePhoto = {
    init,
    scan,
    openGallery,
    closeGallery,
    config,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
