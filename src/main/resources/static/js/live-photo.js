/**
 * Halo Moments Live Photo Library
 * Apple-style Live Photo experience with Gallery
 *
 * iOS Live Photo 效果：
 * - 打开时短暂"晃动"约 200ms，提示用户这是 Live Photo
 * - 长按约 100ms 后完整播放
 * - 过渡自然流畅
 */
(function() {
  'use strict';

  // ==================== 配置 ====================
  const CONFIG = {
    // 长按延迟（ms）
    longPressDelay: 100,
    // 打开时的短暂提示时长（ms）
    hintDuration: 300,
    // 预加载策略
    preloadStrategy: 'lazy',
    // 震动反馈时长（ms）
    vibrateDuration: 8,
    // 播放时缩放
    playingScale: 1.01,
  };

  // ==================== 样式 ====================
  const STYLES = `
    /* 骨架屏动画 */
    @keyframes halo-live-photo-shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }

    /* Live Photo 容器 */
    .halo-live-photo {
      position: relative !important;
      overflow: hidden !important;
      cursor: pointer !important;
      user-select: none !important;
      -webkit-user-select: none !important;
      display: inline-block !important;
      border-radius: 8px !important;
      background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
      background-size: 200% 100%;
      animation: halo-live-photo-shimmer 1.5s infinite;
      min-height: 100px;
      transform: scale(1);
      transform-origin: center center;
      transition: transform 0.35s cubic-bezier(0.2, 0, 0, 1) !important;
      -webkit-tap-highlight-color: transparent;
    }

    .halo-live-photo.loaded {
      background: none;
      animation: none;
    }

    .halo-live-photo.playing {
      transform: scale(1.01) !important;
      z-index: 10;
    }

    .halo-live-photo > img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      display: block !important;
      margin: 0 !important;
      padding: 0 !important;
      opacity: 0;
      transition: opacity 0.3s ease !important;
    }

    .halo-live-photo.loaded > img {
      opacity: 1;
    }

    .halo-live-photo > video {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      opacity: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      pointer-events: none;
      transition: opacity 0.15s ease !important;
    }

    .halo-live-photo.playing > img {
      opacity: 0 !important;
      transition: opacity 0.15s ease !important;
    }

    .halo-live-photo.playing > video {
      opacity: 1 !important;
    }

    /* LIVE 角标 - Apple 风格 */
    .halo-live-photo > .live-badge {
      position: absolute;
      top: 8px;
      left: 8px;
      background: rgba(255, 255, 255, 0.25);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      color: #fff;
      font-size: 10px;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 4px;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
      pointer-events: none;
      z-index: 10;
      letter-spacing: 1px;
      text-transform: uppercase;
      border: 0.5px solid rgba(255,255,255,0.3);
      opacity: 0;
      transform: scale(0.9);
      transition: opacity 0.2s ease, transform 0.2s ease, background 0.3s ease !important;
    }

    .halo-live-photo.loaded > .live-badge {
      opacity: 1;
      transform: scale(1);
    }

    .halo-live-photo.playing > .live-badge {
      background: rgba(255, 204, 0, 0.5);
      border-color: rgba(255, 204, 0, 0.6);
    }

    /* ==================== 画廊模态框 ==================== */
    .halo-gallery-modal {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      background: rgba(0, 0, 0, 0) !important;
      z-index: 99999 !important;
      display: flex !important;
      flex-direction: column !important;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.3s ease, visibility 0.3s ease, background 0.3s ease !important;
      -webkit-tap-highlight-color: transparent;
    }

    .halo-gallery-modal.active {
      opacity: 1 !important;
      visibility: visible !important;
      background: rgba(0, 0, 0, 0.95) !important;
    }

    /* 画廊顶部栏 */
    .halo-gallery-modal .gallery-header {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 20px;
      z-index: 100;
    }

    .halo-gallery-modal .gallery-counter {
      color: rgba(255, 255, 255, 0.8);
      font-size: 15px;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
      font-weight: 500;
    }

    .halo-gallery-modal .gallery-close {
      all: unset !important;
      width: 36px !important;
      height: 36px !important;
      background: rgba(255, 255, 255, 0.15) !important;
      border: none !important;
      border-radius: 50% !important;
      color: rgba(255, 255, 255, 0.8) !important;
      font-size: 24px !important;
      font-weight: 300 !important;
      cursor: pointer !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      transition: background 0.2s ease, transform 0.2s ease !important;
      backdrop-filter: blur(10px) !important;
      -webkit-backdrop-filter: blur(10px) !important;
    }

    .halo-gallery-modal .gallery-close:hover {
      background: rgba(255, 255, 255, 0.25) !important;
      transform: scale(1.05) !important;
    }

    /* 画廊容器 */
    .halo-gallery-modal .gallery-container {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      overflow: hidden !important;
    }

    /* 画廊轨道 */
    .halo-gallery-modal .gallery-track {
      display: flex !important;
      width: max-content !important;
      height: 100% !important;
      transition: transform 0.35s cubic-bezier(0.2, 0, 0, 1);
    }

    .halo-gallery-modal .gallery-track.dragging {
      transition: none !important;
    }

    /* 画廊项目 */
    .halo-gallery-modal .gallery-item {
      flex: 0 0 100vw !important;
      width: 100vw !important;
      height: 100vh !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      padding: 60px 20px 80px !important;
      box-sizing: border-box !important;
    }

    .halo-gallery-modal .gallery-item-content {
      position: relative !important;
      max-width: 90vw !important;
      max-height: calc(100vh - 140px) !important;
      user-select: none !important;
      transform: scale(1);
      transition: transform 0.35s cubic-bezier(0.2, 0, 0, 1) !important;
    }

    .halo-gallery-modal .gallery-item-content.playing {
      transform: scale(1.01) !important;
    }

    .halo-gallery-modal .gallery-item-content img {
      max-width: 90vw !important;
      max-height: calc(100vh - 140px) !important;
      width: auto !important;
      height: auto !important;
      object-fit: contain !important;
      border-radius: 12px !important;
      display: block !important;
      transition: opacity 0.15s ease !important;
    }

    .halo-gallery-modal .gallery-item-content video {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      object-fit: contain !important;
      border-radius: 12px !important;
      opacity: 0 !important;
      transition: opacity 0.15s ease !important;
    }

    .halo-gallery-modal .gallery-item-content.playing img {
      opacity: 0 !important;
    }

    .halo-gallery-modal .gallery-item-content.playing video {
      opacity: 1 !important;
    }

    /* Live Photo 角标 */
    .halo-gallery-modal .gallery-live-badge {
      position: absolute;
      top: 16px;
      left: 16px;
      background: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      color: #fff;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 6px;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
      letter-spacing: 1px;
      text-transform: uppercase;
      border: 0.5px solid rgba(255,255,255,0.25);
      z-index: 10;
      transition: background 0.3s ease, border-color 0.3s ease !important;
    }

    .halo-gallery-modal .gallery-item-content.playing .gallery-live-badge {
      background: rgba(255, 204, 0, 0.5);
      border-color: rgba(255, 204, 0, 0.6);
    }

    /* 提示文字 */
    .halo-gallery-modal .gallery-hint {
      position: absolute;
      bottom: 30px;
      left: 50%;
      transform: translateX(-50%);
      color: rgba(255, 255, 255, 0.5);
      font-size: 13px;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
      transition: opacity 0.3s ease !important;
      white-space: nowrap;
    }

    /* 加载指示器 */
    .halo-gallery-modal .gallery-loading {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 40px;
      height: 40px;
      border: 3px solid rgba(255, 255, 255, 0.2);
      border-top-color: rgba(255, 255, 255, 0.8);
      border-radius: 50%;
      animation: halo-gallery-spin 0.8s linear infinite;
      opacity: 0;
      transition: opacity 0.2s ease;
      pointer-events: none;
    }

    .halo-gallery-modal .gallery-loading.visible {
      opacity: 1;
    }

    @keyframes halo-gallery-spin {
      to { transform: translate(-50%, -50%) rotate(360deg); }
    }

    /* 底部指示器 */
    .halo-gallery-modal .gallery-dots {
      position: absolute;
      bottom: 50px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 8px;
      z-index: 10;
    }

    .halo-gallery-modal .gallery-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.3);
      transition: background 0.2s ease, transform 0.2s ease;
    }

    .halo-gallery-modal .gallery-dot.active {
      background: rgba(255, 255, 255, 0.9);
      transform: scale(1.2);
    }
  `;

  // ==================== 工具函数 ====================
  function hapticFeedback(duration = CONFIG.vibrateDuration) {
    if ('vibrate' in navigator) {
      navigator.vibrate(duration);
    }
  }

  // 获取缩略图 URL (Halo 附件系统)
  // size: 's' (小), 'm' (中), 'l' (大)
  function getThumbnailUrl(url, size = 's') {
    if (!url) return url;
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}thumbnail=${size}`;
  }

  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const videoCache = new Map();

  function preloadVideo(url) {
    if (videoCache.has(url)) return videoCache.get(url);

    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;

      const onReady = () => {
        videoCache.set(url, video);
        resolve(video);
      };

      video.addEventListener('canplaythrough', onReady, { once: true });
      video.addEventListener('loadeddata', onReady, { once: true });
      video.addEventListener('error', () => resolve(null), { once: true });

      video.src = url;
      video.load();

      setTimeout(() => resolve(video), 5000);
    });
  }

  // ==================== 样式注入 ====================
  function injectStyles() {
    if (document.getElementById('halo-live-photo-styles')) return;
    const style = document.createElement('style');
    style.id = 'halo-live-photo-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  // ==================== 画廊模态框 ====================
  let gallery = null;
  let galleryTrack = null;
  let galleryCounter = null;
  let galleryDots = null;
  let galleryHint = null;
  let currentMediaList = [];
  let currentIndex = 0;
  let isPlaying = false;
  let longPressTimer = null;

  // 滑动相关
  let isDragging = false;
  let startX = 0;
  let currentTranslate = 0;
  let prevTranslate = 0;

  function createGallery() {
    if (gallery) return;

    gallery = document.createElement('div');
    gallery.className = 'halo-gallery-modal';

    // 头部
    const header = document.createElement('div');
    header.className = 'gallery-header';

    galleryCounter = document.createElement('span');
    galleryCounter.className = 'gallery-counter';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'gallery-close';
    closeBtn.innerHTML = '×';
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      closeGallery();
    };

    header.appendChild(galleryCounter);
    header.appendChild(closeBtn);

    // 画廊容器
    const container = document.createElement('div');
    container.className = 'gallery-container';

    galleryTrack = document.createElement('div');
    galleryTrack.className = 'gallery-track';

    container.appendChild(galleryTrack);

    // 底部指示器
    galleryDots = document.createElement('div');
    galleryDots.className = 'gallery-dots';

    // 提示
    galleryHint = document.createElement('div');
    galleryHint.className = 'gallery-hint';

    gallery.appendChild(header);
    gallery.appendChild(container);
    gallery.appendChild(galleryDots);
    gallery.appendChild(galleryHint);
    document.body.appendChild(gallery);

    // 背景点击关闭
    gallery.addEventListener('click', (e) => {
      if (e.target === gallery || e.target.classList.contains('gallery-container')) {
        closeGallery();
      }
    });

    // ESC 关闭
    document.addEventListener('keydown', handleKeydown);

    // 滑动支持
    bindSwipeEvents();
  }

  function bindSwipeEvents() {
    galleryTrack.addEventListener('touchstart', handleTouchStart, { passive: true });
    galleryTrack.addEventListener('touchmove', handleTouchMove, { passive: false });
    galleryTrack.addEventListener('touchend', handleTouchEnd);

    galleryTrack.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }

  function handleTouchStart(e) {
    isDragging = true;
    startX = e.touches[0].clientX;
    galleryTrack.classList.add('dragging');
  }

  function handleTouchMove(e) {
    if (!isDragging) return;
    const currentX = e.touches[0].clientX;
    const diff = currentX - startX;
    currentTranslate = prevTranslate + diff;
    galleryTrack.style.transform = `translateX(${currentTranslate}px)`;
  }

  function handleTouchEnd() {
    isDragging = false;
    galleryTrack.classList.remove('dragging');
    finishSwipe();
  }

  function handleMouseDown(e) {
    isDragging = true;
    startX = e.clientX;
    galleryTrack.classList.add('dragging');
  }

  function handleMouseMove(e) {
    if (!isDragging) return;
    const currentX = e.clientX;
    const diff = currentX - startX;
    currentTranslate = prevTranslate + diff;
    galleryTrack.style.transform = `translateX(${currentTranslate}px)`;
  }

  function handleMouseUp() {
    if (!isDragging) return;
    isDragging = false;
    galleryTrack.classList.remove('dragging');
    finishSwipe();
  }

  function finishSwipe() {
    const diff = currentTranslate - prevTranslate;
    const threshold = window.innerWidth / 4;

    if (diff < -threshold && currentIndex < currentMediaList.length - 1) {
      goTo(currentIndex + 1);
    } else if (diff > threshold && currentIndex > 0) {
      goTo(currentIndex - 1);
    } else {
      goTo(currentIndex);
    }
  }

  function handleKeydown(e) {
    if (!gallery || !gallery.classList.contains('active')) return;

    if (e.key === 'Escape') {
      closeGallery();
    } else if (e.key === 'ArrowLeft') {
      goTo(currentIndex - 1);
    } else if (e.key === 'ArrowRight') {
      goTo(currentIndex + 1);
    }
  }

  function goTo(index) {
    if (index < 0 || index >= currentMediaList.length) {
      // 保持当前位置
      index = currentIndex;
    }

    // 停止当前播放
    stopPlaying();

    currentIndex = index;
    prevTranslate = -currentIndex * window.innerWidth;
    currentTranslate = prevTranslate;
    galleryTrack.style.transform = `translateX(${prevTranslate}px)`;

    // 更新 UI
    updateGalleryUI();

    // 如果有 stillImageTime，自动预览一下
    setTimeout(autoPreview, 200);
  }

  function updateGalleryUI() {
    galleryCounter.textContent = `${currentIndex + 1} / ${currentMediaList.length}`;

    // 更新指示器
    galleryDots.querySelectorAll('.gallery-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === currentIndex);
    });

    // 更新提示
    const media = currentMediaList[currentIndex];
    if (media.type === 'LIVE_PHOTO') {
      galleryHint.textContent = isTouchDevice ? '长按播放完整实况' : '按住播放完整实况';
      galleryHint.style.opacity = '1';
    } else {
      galleryHint.style.opacity = '0';
    }
  }

  function autoPreview() {
    const itemContent = galleryTrack.children[currentIndex]?.querySelector('.gallery-item-content');
    if (!itemContent) return;

    const video = itemContent.querySelector('video');
    if (!video) return;

    // 获取静态图时间戳（如果有）
    const stillTime = video.dataset.stillTime ? parseFloat(video.dataset.stillTime) : null;

    // 如果没有时间戳，不进行自动预览
    if (stillTime === null) return;

    const doPreview = () => {
      // 从静态图时间点往前倒约 0.3 秒开始播放
      const previewDuration = CONFIG.hintDuration / 1000; // 转换为秒
      const startTime = Math.max(0, stillTime - previewDuration);

      video.currentTime = startTime;
      video.muted = true;

      isPlaying = true;
      hapticFeedback();
      itemContent.classList.add('playing');
      video.play().catch(() => {});

      // 监听 timeupdate 事件，到达静态图时间点时停止
      const onTimeUpdate = () => {
        if (video.currentTime >= stillTime) {
          video.removeEventListener('timeupdate', onTimeUpdate);
          isPlaying = false;
          itemContent.classList.remove('playing');
          video.pause();
          video.muted = false;
        }
      };
      video.addEventListener('timeupdate', onTimeUpdate);

      // 备用：超时后也停止（防止 timeupdate 不触发）
      setTimeout(() => {
        video.removeEventListener('timeupdate', onTimeUpdate);
        if (isPlaying) {
          isPlaying = false;
          itemContent.classList.remove('playing');
          video.pause();
          video.muted = false;
        }
      }, CONFIG.hintDuration + 100);
    };

    if (video.readyState >= 1) {
      doPreview();
    } else {
      video.addEventListener('loadedmetadata', doPreview, { once: true });
    }
  }

  function startPlaying() {
    const itemContent = galleryTrack.children[currentIndex]?.querySelector('.gallery-item-content');
    if (!itemContent) return;

    const video = itemContent.querySelector('video');
    if (!video) return;

    // 长按时从头开始完整播放
    isPlaying = true;
    hapticFeedback();
    itemContent.classList.add('playing');
    video.currentTime = 0;
    video.muted = false;  // 长按播放有声音
    video.play().catch(() => {});
  }

  function stopPlaying() {
    const itemContent = galleryTrack.children[currentIndex]?.querySelector('.gallery-item-content');
    if (!itemContent) return;

    const video = itemContent.querySelector('video');
    if (video) {
      video.pause();
      video.muted = false;
    }

    isPlaying = false;
    itemContent.classList.remove('playing');
  }

  function handleItemPressStart(e) {
    if (isDragging) return;
    if (longPressTimer) clearTimeout(longPressTimer);

    // 如果正在自动预览，先停止
    if (isPlaying) {
      stopPlaying();
    }

    longPressTimer = setTimeout(() => {
      startPlaying();
    }, CONFIG.longPressDelay);
  }

  function handleItemPressEnd() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    stopPlaying();
  }

  function openGallery(mediaList, startIndex = 0) {
    createGallery();

    currentMediaList = mediaList;
    currentIndex = startIndex;

    // 清空轨道
    galleryTrack.innerHTML = '';
    galleryDots.innerHTML = '';

    // 创建项目
    mediaList.forEach((media, index) => {
      // 画廊项目
      const item = document.createElement('div');
      item.className = 'gallery-item';

      const content = document.createElement('div');
      content.className = 'gallery-item-content';

      const img = document.createElement('img');
      img.src = media.url;
      img.draggable = false;
      content.appendChild(img);

      if (media.type === 'LIVE_PHOTO' && media.videoUrl) {
        const video = document.createElement('video');
        video.src = media.videoUrl;
        video.playsInline = true;
        video.preload = 'auto';
        video.loop = false;
        video.addEventListener('ended', stopPlaying);
        // 存储静态图时间戳
        if (media.stillImageTime !== undefined && media.stillImageTime !== null) {
          video.dataset.stillTime = String(media.stillImageTime);
        }
        content.appendChild(video);

        const badge = document.createElement('div');
        badge.className = 'gallery-live-badge';
        badge.textContent = 'LIVE';
        content.appendChild(badge);

        // 绑定长按事件
        content.addEventListener('mousedown', handleItemPressStart);
        content.addEventListener('mouseup', handleItemPressEnd);
        content.addEventListener('mouseleave', handleItemPressEnd);
        content.addEventListener('touchstart', handleItemPressStart, { passive: true });
        content.addEventListener('touchend', handleItemPressEnd);
        content.addEventListener('touchcancel', handleItemPressEnd);
        content.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      item.appendChild(content);
      galleryTrack.appendChild(item);

      // 指示器点
      const dot = document.createElement('div');
      dot.className = 'gallery-dot';
      dot.onclick = () => goTo(index);
      galleryDots.appendChild(dot);
    });

    // 如果只有一个，隐藏指示器
    if (mediaList.length <= 1) {
      galleryDots.style.display = 'none';
    } else {
      galleryDots.style.display = 'flex';
    }

    // 初始位置
    prevTranslate = -currentIndex * window.innerWidth;
    currentTranslate = prevTranslate;
    galleryTrack.style.transform = `translateX(${prevTranslate}px)`;

    // 显示画廊
    gallery.classList.add('active');
    document.body.style.overflow = 'hidden';

    // 更新 UI
    updateGalleryUI();

    // 如果有 stillImageTime，自动预览一下
    setTimeout(autoPreview, 300);
  }

  function closeGallery() {
    if (!gallery) return;

    stopPlaying();

    gallery.classList.remove('active');
    document.body.style.overflow = '';

    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  // ==================== Live Photo 元素（列表页） ====================
  function createLivePhotoElement(imageUrl, videoUrl, mediaList = null, mediaIndex = 0) {
    const container = document.createElement('span');
    container.className = 'halo-live-photo fancybox mo_img';

    const img = document.createElement('img');
    img.alt = 'Live Photo';
    img.draggable = false;

    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'none';

    const badge = document.createElement('div');
    badge.className = 'live-badge';
    badge.textContent = 'LIVE';

    container.appendChild(img);
    container.appendChild(video);
    container.appendChild(badge);

    img.onload = () => container.classList.add('loaded');
    img.onerror = () => {
      if (!img.dataset.retried) {
        img.dataset.retried = 'true';
        setTimeout(() => { img.src = imageUrl; }, 500);
      }
    };

    // 懒加载（列表页用缩略图）
    const thumbnailUrl = getThumbnailUrl(imageUrl, 'm');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            img.src = thumbnailUrl;
            observer.disconnect();
            if (CONFIG.preloadStrategy === 'lazy') {
              setTimeout(() => preloadVideo(videoUrl), 1000);
            }
          }
        });
      }, { rootMargin: '100px' });
      observer.observe(container);
    } else {
      img.src = thumbnailUrl;
    }

    // 点击打开画廊
    container.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (mediaList && mediaList.length > 0) {
        openGallery(mediaList, mediaIndex);
      } else {
        openGallery([{ type: 'LIVE_PHOTO', url: imageUrl, videoUrl }], 0);
      }
    });

    container.addEventListener('contextmenu', (e) => e.preventDefault());

    return container;
  }

  // ==================== API 和扫描 ====================
  async function fetchMomentData(momentName) {
    try {
      const response = await fetch(`/moments/-/data/${momentName}`);
      if (!response.ok) return null;
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) return null;
      return await response.json();
    } catch (error) {
      return null;
    }
  }

  async function processMomentElement(element) {
    const id = element.id;
    if (!id || !id.startsWith('post-moment-')) return;

    const momentName = id.replace('post-', '');

    if (element.dataset.livePhotoProcessed) return;
    element.dataset.livePhotoProcessed = 'true';

    const imgList = element.querySelector('.img_list .list_inner');
    if (!imgList) return;

    const momentData = await fetchMomentData(momentName);
    if (!momentData?.spec?.content?.medium?.length) return;

    const medium = momentData.spec.content.medium;
    const livePhotos = medium.filter(m => m.type === 'LIVE_PHOTO');
    if (livePhotos.length === 0) return;

    imgList.innerHTML = '';

    // 为画廊准备媒体列表
    const mediaList = medium.map(m => ({
      type: m.type,
      url: m.url,
      videoUrl: m.videoUrl,
      stillImageTime: m.stillImageTime,
    }));

    medium.forEach((media, index) => {
      if (media.type === 'LIVE_PHOTO') {
        const livePhotoEl = createLivePhotoElement(media.url, media.videoUrl, mediaList, index);
        imgList.appendChild(livePhotoEl);
      } else if (media.type === 'PHOTO') {
        const span = document.createElement('span');
        span.className = 'fancybox mo_img';
        span.style.cursor = 'pointer';

        const img = document.createElement('img');
        img.className = 'lazy';
        img.src = getThumbnailUrl(media.url, 'm');  // 列表页用缩略图
        img.dataset.src = media.url;  // 保存原图 URL
        img.loading = 'lazy';

        span.appendChild(img);

        // 普通图片也可以打开画廊
        span.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openGallery(mediaList, index);
        });

        imgList.appendChild(span);
      } else if (media.type === 'VIDEO') {
        const video = document.createElement('video');
        video.src = media.url;
        video.controls = true;
        video.preload = 'metadata';
        video.style.maxWidth = '100%';
        imgList.appendChild(video);
      }
    });

    imgList.setAttribute('num', medium.length.toString());
  }

  async function scanAndProcess() {
    const moments = document.querySelectorAll('[id^="post-moment-"]');
    await Promise.all(Array.from(moments).map(processMomentElement));
  }

  function init() {
    injectStyles();
    scanAndProcess();
  }

  function observeDOM() {
    const observer = new MutationObserver((mutations) => {
      let shouldScan = false;
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1 && node.id?.startsWith('post-moment-')) {
            shouldScan = true;
          }
        });
      });
      if (shouldScan) scanAndProcess();
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ==================== 暴露 API ====================
  window.HaloLivePhoto = {
    init,
    scan: scanAndProcess,
    createLivePhoto: createLivePhotoElement,
    openGallery,
    closeGallery,
    config: CONFIG,
  };

  // ==================== 自动初始化 ====================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      init();
      observeDOM();
    });
  } else {
    init();
    observeDOM();
  }
})();
