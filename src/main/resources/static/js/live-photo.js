/**
 * Halo Moments Live Photo Library
 *
 * 自动检测页面中的 Moment，获取 Live Photo 数据并渲染
 *
 * 使用方法：
 * 在主题设置的自定义 JS 中添加：
 * const script = document.createElement('script');
 * script.src = '/plugins/PluginMoments/assets/static/js/live-photo.js';
 * document.head.appendChild(script);
 */
(function() {
  'use strict';

  const STYLES = `
    .halo-live-photo {
      position: relative !important;
      overflow: hidden !important;
      cursor: pointer !important;
      user-select: none !important;
      -webkit-user-select: none !important;
      display: inline-block !important;
      border-radius: 8px !important;
      transform: scale(1);
      transition: transform 0.15s ease-out !important;
    }
    .halo-live-photo.playing {
      transform: scale(1.02) !important;
    }
    .halo-live-photo > img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      transition: opacity 0.15s ease-out !important;
      display: block !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    .halo-live-photo > video {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      opacity: 0 !important;
      transition: opacity 0.15s ease-out !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    .halo-live-photo.playing > img {
      opacity: 0 !important;
    }
    .halo-live-photo.playing > video {
      opacity: 1 !important;
    }
    .halo-live-photo > .live-badge {
      position: absolute;
      top: 8px;
      left: 8px;
      background: rgba(255, 255, 255, 0.25);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      color: #fff;
      font-size: 10px;
      font-weight: 500;
      padding: 4px 10px;
      border-radius: 4px;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      pointer-events: none;
      z-index: 10;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      border: 0.5px solid rgba(255,255,255,0.3);
    }
    .halo-live-photo.playing > .live-badge {
      background: rgba(255, 214, 10, 0.4);
    }

    /* 全屏模态框样式 */
    .halo-live-photo-modal {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      background: rgba(0, 0, 0, 0.9) !important;
      z-index: 99999 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.3s ease, visibility 0.3s ease !important;
    }
    .halo-live-photo-modal.active {
      opacity: 1 !important;
      visibility: visible !important;
    }
    .halo-live-photo-modal .modal-content {
      position: relative !important;
      max-width: 90vw !important;
      max-height: 90vh !important;
      user-select: none !important;
    }
    .halo-live-photo-modal .modal-content img,
    .halo-live-photo-modal .modal-content video {
      max-width: 90vw !important;
      max-height: 90vh !important;
      object-fit: contain !important;
      border-radius: 8px !important;
    }
    .halo-live-photo-modal .modal-content video {
      position: absolute !important;
      top: 50% !important;
      left: 50% !important;
      transform: translate(-50%, -50%) !important;
      opacity: 0 !important;
      transition: opacity 0.15s ease-out !important;
    }
    .halo-live-photo-modal .modal-content.playing img {
      opacity: 0 !important;
    }
    .halo-live-photo-modal .modal-content.playing video {
      opacity: 1 !important;
    }
    .halo-live-photo-modal .modal-badge {
      position: absolute !important;
      top: 16px !important;
      left: 16px !important;
      background: rgba(255, 255, 255, 0.25) !important;
      backdrop-filter: blur(20px) saturate(180%) !important;
      -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
      color: #fff !important;
      font-size: 12px !important;
      font-weight: 500 !important;
      padding: 6px 14px !important;
      border-radius: 6px !important;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;
      letter-spacing: 0.5px !important;
      text-transform: uppercase !important;
      border: 0.5px solid rgba(255,255,255,0.3) !important;
      z-index: 10 !important;
    }
    .halo-live-photo-modal .modal-content.playing .modal-badge {
      background: rgba(255, 214, 10, 0.4) !important;
    }
    .halo-live-photo-modal .modal-hint {
      position: absolute !important;
      bottom: 20px !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
      color: rgba(255, 255, 255, 0.7) !important;
      font-size: 14px !important;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;
    }
    .halo-live-photo-modal .modal-close {
      all: unset !important;
      position: absolute !important;
      top: 20px !important;
      right: 20px !important;
      width: 40px !important;
      height: 40px !important;
      min-width: 40px !important;
      min-height: 40px !important;
      max-width: 40px !important;
      max-height: 40px !important;
      background: rgba(255, 255, 255, 0.2) !important;
      border: none !important;
      border-radius: 50% !important;
      color: #fff !important;
      font-size: 28px !important;
      font-weight: 300 !important;
      line-height: 1 !important;
      cursor: pointer !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      transition: background 0.2s ease !important;
      box-sizing: border-box !important;
      padding: 0 !important;
      margin: 0 !important;
      text-align: center !important;
      aspect-ratio: 1 !important;
    }
    .halo-live-photo-modal .modal-close:hover {
      background: rgba(255, 255, 255, 0.3) !important;
    }
  `;

  // 注入样式
  function injectStyles() {
    if (document.getElementById('halo-live-photo-styles')) return;
    const style = document.createElement('style');
    style.id = 'halo-live-photo-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  // 全屏模态框
  let modal = null;
  let modalContent = null;
  let modalImg = null;
  let modalVideo = null;
  let modalBadge = null;
  let isModalPlaying = false;

  function createModal() {
    if (modal) return;

    modal = document.createElement('div');
    modal.className = 'halo-live-photo-modal';

    modalContent = document.createElement('div');
    modalContent.className = 'modal-content';

    modalImg = document.createElement('img');
    modalVideo = document.createElement('video');
    modalVideo.muted = true;
    modalVideo.loop = true;
    modalVideo.playsInline = true;

    modalBadge = document.createElement('span');
    modalBadge.className = 'modal-badge';
    modalBadge.textContent = 'LIVE';

    const hint = document.createElement('div');
    hint.className = 'modal-hint';
    hint.textContent = '长按播放实况';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'modal-close';
    closeBtn.innerHTML = '×';
    closeBtn.onclick = closeModal;

    modalContent.appendChild(modalImg);
    modalContent.appendChild(modalVideo);
    modalContent.appendChild(modalBadge);
    modal.appendChild(modalContent);
    modal.appendChild(hint);
    modal.appendChild(closeBtn);
    document.body.appendChild(modal);

    // 点击背景关闭
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    // ESC关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('active')) {
        closeModal();
      }
    });

    // 模态框内长按播放
    function startModalPlaying() {
      if (isModalPlaying) return;
      isModalPlaying = true;
      modalContent.classList.add('playing');
      modalVideo.currentTime = 0;
      modalVideo.play().catch(() => {});
    }

    function stopModalPlaying() {
      if (!isModalPlaying) return;
      isModalPlaying = false;
      modalContent.classList.remove('playing');
      modalVideo.pause();
    }

    modalContent.addEventListener('mousedown', (e) => {
      e.preventDefault();
      startModalPlaying();
    });
    modalContent.addEventListener('mouseup', stopModalPlaying);
    modalContent.addEventListener('mouseleave', stopModalPlaying);

    modalContent.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startModalPlaying();
    }, { passive: false });
    modalContent.addEventListener('touchend', stopModalPlaying);
    modalContent.addEventListener('touchcancel', stopModalPlaying);
  }

  function openModal(imageUrl, videoUrl) {
    createModal();
    modalImg.src = imageUrl;
    modalVideo.src = videoUrl;
    modalContent.classList.remove('playing');
    isModalPlaying = false;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('active');
    modalContent.classList.remove('playing');
    isModalPlaying = false;
    modalVideo.pause();
    document.body.style.overflow = '';
  }

  // 创建 Live Photo 元素
  function createLivePhotoElement(imageUrl, videoUrl) {
    const container = document.createElement('span');
    container.className = 'halo-live-photo fancybox mo_img';

    // 创建图片
    const img = document.createElement('img');
    img.src = imageUrl;
    img.loading = 'lazy';
    img.alt = 'Live Photo';

    // 创建视频
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';

    // 创建 LIVE 标签 (iPhone 风格) - 使用 div 避免主题对 span 的样式覆盖
    const badge = document.createElement('div');
    badge.className = 'halo-live-badge';
    badge.textContent = 'LIVE';
    Object.assign(badge.style, {
      position: 'absolute',
      top: '8px',
      left: '8px',
      width: 'auto',
      height: 'auto',
      minWidth: 'unset',
      maxWidth: 'unset',
      minHeight: 'unset',
      maxHeight: 'unset',
      aspectRatio: 'unset',
      display: 'inline-block',
      padding: '4px 10px',
      borderRadius: '4px',
      fontSize: '10px',
      fontWeight: '500',
      lineHeight: '1',
      color: '#fff',
      background: 'rgba(255, 255, 255, 0.25)',
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      border: '0.5px solid rgba(255,255,255,0.3)',
      pointerEvents: 'none',
      zIndex: '10',
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
      boxSizing: 'content-box',
      margin: '0'
    });

    container.appendChild(img);
    container.appendChild(video);
    container.appendChild(badge);

    // 播放控制
    let isPlaying = false;
    let longPressTimer = null;
    let lastTapTime = 0;
    let tapTimeout = null;

    function startPlaying() {
      if (isPlaying) return;
      isPlaying = true;
      container.classList.add('playing');
      video.currentTime = 0;
      video.play().catch(() => {});
    }

    function stopPlaying() {
      if (!isPlaying) return;
      isPlaying = false;
      container.classList.remove('playing');
      video.pause();
    }

    // 鼠标事件
    container.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      startPlaying();
    });

    container.addEventListener('mouseup', stopPlaying);
    container.addEventListener('mouseleave', stopPlaying);

    // 触摸事件 (移动端)
    container.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();

      const now = Date.now();
      const timeSinceLastTap = now - lastTapTime;

      // 检测双击 (两次点击间隔 < 300ms)
      if (timeSinceLastTap < 300 && timeSinceLastTap > 0) {
        // 双击 - 打开模态框
        clearTimeout(tapTimeout);
        clearTimeout(longPressTimer);
        lastTapTime = 0;
        openModal(imageUrl, videoUrl);
        return;
      }

      lastTapTime = now;

      // 延迟启动长按计时器，避免与双击冲突
      tapTimeout = setTimeout(() => {
        longPressTimer = setTimeout(startPlaying, 150);
      }, 150);
    }, { passive: false });

    container.addEventListener('touchend', () => {
      clearTimeout(longPressTimer);
      clearTimeout(tapTimeout);
      stopPlaying();
    });

    container.addEventListener('touchcancel', () => {
      clearTimeout(longPressTimer);
      clearTimeout(tapTimeout);
      stopPlaying();
    });

    // 阻止右键菜单
    container.addEventListener('contextmenu', (e) => e.preventDefault());
    container.addEventListener('click', (e) => e.stopPropagation());

    // 双击放大查看 (桌面端)
    container.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      stopPlaying();
      openModal(imageUrl, videoUrl);
    });

    return container;
  }

  // 从公开 API 获取 moment 数据（无需登录）
  async function fetchMomentData(momentName) {
    try {
      const response = await fetch(`/moments/-/data/${momentName}`);
      if (!response.ok) return null;

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        return null;
      }

      return await response.json();
    } catch (error) {
      return null;
    }
  }

  // 处理单个 moment 元素
  async function processMomentElement(element) {
    // 从 id 中提取 moment name，格式: post-moment-xxx
    const id = element.id;
    if (!id || !id.startsWith('post-moment-')) return;

    const momentName = id.replace('post-', '');

    // 检查是否已处理
    if (element.dataset.livePhotoProcessed) return;
    element.dataset.livePhotoProcessed = 'true';

    // 找到图片列表容器
    const imgList = element.querySelector('.img_list .list_inner');
    if (!imgList) return;

    // 获取 moment 数据
    const momentData = await fetchMomentData(momentName);
    if (!momentData || !momentData.spec || !momentData.spec.content) return;

    const medium = momentData.spec.content.medium;
    if (!medium || medium.length === 0) return;

    // 检查是否有 LIVE_PHOTO 类型
    const livePhotos = medium.filter(m => m.type === 'LIVE_PHOTO');
    if (livePhotos.length === 0) return;

    // 清空并重新渲染所有媒体
    imgList.innerHTML = '';

    medium.forEach((media, index) => {
      if (media.type === 'LIVE_PHOTO') {
        const livePhotoEl = createLivePhotoElement(media.url, media.videoUrl);
        imgList.appendChild(livePhotoEl);
      } else if (media.type === 'PHOTO') {
        const span = document.createElement('span');
        span.className = 'fancybox mo_img';
        span.href = media.url;
        span.dataset.fancybox = `post-images-${momentName}`;

        const img = document.createElement('img');
        img.className = 'lazy';
        img.src = media.url;
        img.dataset.src = media.url;
        img.loading = 'lazy';

        span.appendChild(img);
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

    // 更新 num 属性
    imgList.setAttribute('num', medium.length.toString());
  }

  // 扫描页面中的所有 moment
  async function scanAndProcess() {
    const moments = document.querySelectorAll('[id^="post-moment-"]');
    for (const moment of moments) {
      await processMomentElement(moment);
    }
  }

  // 初始化
  function init() {
    injectStyles();
    scanAndProcess();
  }

  // 观察 DOM 变化
  function observeDOM() {
    const observer = new MutationObserver((mutations) => {
      let shouldScan = false;
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1 && node.id && node.id.startsWith('post-moment-')) {
            shouldScan = true;
          }
        });
      });
      if (shouldScan) {
        scanAndProcess();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // 暴露 API
  window.HaloLivePhoto = {
    init: init,
    scan: scanAndProcess,
    createLivePhoto: createLivePhotoElement
  };

  // 自动初始化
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
