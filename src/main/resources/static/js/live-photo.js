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
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
    }
    .halo-live-photo.playing {
      transform: scale(1.02) !important;
    }
    .halo-live-photo > img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      transition: opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1) !important;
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
      transition: opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1) !important;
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
      transition: opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1) !important;
    }
    .halo-live-photo-modal .modal-content img {
      transition: opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1) !important;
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
  let longPressTimer = null;
  let hasPlayedOnce = false;  // 是否已播放过一次（首次自动播放）
  const LONG_PRESS_DELAY = 200;  // 长按延迟 200ms，模拟 Apple 风格

  function createModal() {
    if (modal) return;

    modal = document.createElement('div');
    modal.className = 'halo-live-photo-modal';

    modalContent = document.createElement('div');
    modalContent.className = 'modal-content';

    modalImg = document.createElement('img');
    // 确保模态框图片初始可见
    modalImg.style.opacity = '1';
    modalImg.style.display = 'block';
    // 处理模态框图片加载失败
    modalImg.onerror = function() {
      console.warn('模态框图片加载失败');
      if (!modalImg.dataset.retried) {
        modalImg.dataset.retried = 'true';
        const currentSrc = modalImg.src;
        setTimeout(() => { modalImg.src = currentSrc; }, 500);
      }
    };

    modalVideo = document.createElement('video');
    modalVideo.muted = false;  // 允许播放声音
    modalVideo.loop = false;   // 不循环，播放一次后停止
    modalVideo.playsInline = true;
    modalVideo.preload = 'none';  // 避免预加载导致页面加载慢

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

    // 模态框内长按播放 - Apple 风格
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
      // 确保图片重新显示
      modalImg.style.opacity = '1';
    }

    // 视频播放结束时自动停止（不循环）
    modalVideo.addEventListener('ended', () => {
      stopModalPlaying();
    });

    // 长按开始 - 带延迟
    function handlePressStart(e) {
      e.preventDefault();
      // 清除之前的定时器
      if (longPressTimer) {
        clearTimeout(longPressTimer);
      }
      // 延迟后开始播放
      longPressTimer = setTimeout(() => {
        startModalPlaying();
      }, LONG_PRESS_DELAY);
    }

    // 长按结束
    function handlePressEnd() {
      // 清除定时器（如果还没触发）
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      stopModalPlaying();
    }

    modalContent.addEventListener('mousedown', handlePressStart);
    modalContent.addEventListener('mouseup', handlePressEnd);
    modalContent.addEventListener('mouseleave', handlePressEnd);

    modalContent.addEventListener('touchstart', handlePressStart, { passive: false });
    modalContent.addEventListener('touchend', handlePressEnd);
    modalContent.addEventListener('touchcancel', handlePressEnd);
  }

  function openModal(imageUrl, videoUrl) {
    createModal();

    // 重置状态
    modalContent.classList.remove('playing');
    isModalPlaying = false;
    hasPlayedOnce = false;

    // 重置图片状态，确保图片可见
    modalImg.style.opacity = '1';
    modalImg.dataset.retried = '';

    // 先设置视频 src，让它开始预加载
    modalVideo.src = videoUrl;
    modalVideo.load();

    // 设置图片，确保图片加载完成后再显示
    modalImg.onload = function() {
      // 图片加载完成，显示模态框
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      // 首次打开自动播放一次
      if (!hasPlayedOnce) {
        hasPlayedOnce = true;
        // 稍微延迟后自动播放，让用户看到图片先
        setTimeout(() => {
          if (modal.classList.contains('active') && !isModalPlaying) {
            isModalPlaying = true;
            modalContent.classList.add('playing');
            modalVideo.currentTime = 0;
            modalVideo.play().catch(() => {});
          }
        }, 300);
      }
    };

    // 如果图片已经缓存，onload 可能不会触发，需要检查
    if (modalImg.src === imageUrl && modalImg.complete) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      // 首次打开自动播放一次
      if (!hasPlayedOnce) {
        hasPlayedOnce = true;
        setTimeout(() => {
          if (modal.classList.contains('active') && !isModalPlaying) {
            isModalPlaying = true;
            modalContent.classList.add('playing');
            modalVideo.currentTime = 0;
            modalVideo.play().catch(() => {});
          }
        }, 300);
      }
    } else {
      modalImg.src = imageUrl;
    }
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('active');
    modalContent.classList.remove('playing');
    isModalPlaying = false;
    hasPlayedOnce = false;
    // 清除长按定时器
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    modalVideo.pause();
    document.body.style.overflow = '';
  }

  // 创建 Live Photo 元素（列表页只显示图片和标签，视频在模态框中加载）
  function createLivePhotoElement(imageUrl, videoUrl) {
    const container = document.createElement('span');
    container.className = 'halo-live-photo fancybox mo_img';
    container.style.cssText = 'position:relative;display:inline-block;cursor:pointer;';

    // 创建图片
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = 'Live Photo';
    // 确保图片初始可见
    img.style.opacity = '1';
    // 处理图片加载失败
    img.onerror = function() {
      console.warn('Live Photo 图片加载失败:', imageUrl);
      // 尝试重新加载一次
      if (!img.dataset.retried) {
        img.dataset.retried = 'true';
        setTimeout(() => { img.src = imageUrl; }, 500);
      }
    };
    // 设置 src（放在最后，确保事件处理器已绑定）
    img.src = imageUrl;

    // 创建 LIVE 标签 (iPhone 风格)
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
    container.appendChild(badge);

    // 列表页交互：单击打开模态框（与普通图片一致）
    // 长按播放功能只在模态框内

    // 单击打开模态框（桌面端）
    container.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openModal(imageUrl, videoUrl);
    });

    // 触摸事件 - 单击打开模态框（移动端）
    // 使用 passive: true 允许正常滑动
    let touchStartTime = 0;
    let touchMoved = false;

    container.addEventListener('touchstart', () => {
      touchStartTime = Date.now();
      touchMoved = false;
    }, { passive: true });

    container.addEventListener('touchmove', () => {
      touchMoved = true;
    }, { passive: true });

    container.addEventListener('touchend', (e) => {
      // 只有短按且没有移动才打开模态框
      const touchDuration = Date.now() - touchStartTime;
      if (!touchMoved && touchDuration < 300) {
        e.preventDefault();
        openModal(imageUrl, videoUrl);
      }
    });

    // 阻止右键菜单
    container.addEventListener('contextmenu', (e) => e.preventDefault());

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

  // 扫描页面中的所有 moment - 并行处理，加快加载速度
  async function scanAndProcess() {
    const moments = document.querySelectorAll('[id^="post-moment-"]');
    // 并行处理所有 moment，避免串行等待
    await Promise.all(Array.from(moments).map(moment => processMomentElement(moment)));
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
