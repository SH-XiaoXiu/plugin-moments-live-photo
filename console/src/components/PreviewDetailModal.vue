<script setup lang="ts">
import type { MomentMedia } from "@/api/generated";
import { VButton, VModal } from "@halo-dev/components";
import { onMounted, onUnmounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    media: MomentMedia;
  }>(),
  {
    media: undefined,
  }
);

const emit = defineEmits<{
  (event: "close"): void;
}>();

const modal = ref<InstanceType<typeof VModal> | null>(null);

// Live Photo 播放控制
const livePhotoVideoRef = ref<HTMLVideoElement | null>(null);
const isLivePhotoPlaying = ref(false);
const isVideoLoading = ref(false);
const hasAutoPlayed = ref(false);

// 配置
const LONG_PRESS_DELAY = 150;
const VIBRATE_DURATION = 10;
const HINT_DURATION = 300; // 自动预览时长（ms）

// 触觉反馈
function hapticFeedback() {
  if ("vibrate" in navigator) {
    navigator.vibrate(VIBRATE_DURATION);
  }
}

// 自动预览（使用 stillImageTime）
function autoPreview() {
  if (!livePhotoVideoRef.value) return;

  const stillTime = (props.media as any)?.stillImageTime;
  // 如果没有时间戳，不进行自动预览
  if (stillTime === undefined || stillTime === null) return;

  const video = livePhotoVideoRef.value;

  const doPreview = () => {
    // 从静态图时间点往前倒约 0.3 秒开始播放
    const previewDuration = HINT_DURATION / 1000;
    const startTime = Math.max(0, stillTime - previewDuration);

    video.currentTime = startTime;
    video.muted = true;

    isLivePhotoPlaying.value = true;
    hapticFeedback();
    video.play().catch(() => {});

    // 监听 timeupdate 事件，到达静态图时间点时停止
    const onTimeUpdate = () => {
      if (video.currentTime >= stillTime) {
        video.removeEventListener("timeupdate", onTimeUpdate);
        isLivePhotoPlaying.value = false;
        video.pause();
        video.muted = false;
      }
    };
    video.addEventListener("timeupdate", onTimeUpdate);

    // 备用：超时后也停止
    setTimeout(() => {
      video.removeEventListener("timeupdate", onTimeUpdate);
      if (isLivePhotoPlaying.value) {
        isLivePhotoPlaying.value = false;
        video.pause();
        video.muted = false;
      }
    }, HINT_DURATION + 100);
  };

  if (video.readyState >= 1) {
    doPreview();
  } else {
    video.addEventListener("loadedmetadata", doPreview, { once: true });
  }
}

// 长按计时器
let longPressTimer: ReturnType<typeof setTimeout> | null = null;

function startPlaying() {
  if (isLivePhotoPlaying.value || !livePhotoVideoRef.value) return;

  // 检查视频是否可播放
  if (livePhotoVideoRef.value.readyState < 3) {
    isVideoLoading.value = true;
    livePhotoVideoRef.value.addEventListener(
      "canplaythrough",
      () => {
        isVideoLoading.value = false;
        doStartPlaying();
      },
      { once: true }
    );
    return;
  }

  doStartPlaying();
}

function doStartPlaying() {
  if (!livePhotoVideoRef.value) return;
  isLivePhotoPlaying.value = true;
  hapticFeedback();
  livePhotoVideoRef.value.currentTime = 0;
  livePhotoVideoRef.value.play();
}

function stopPlaying() {
  if (!isLivePhotoPlaying.value || !livePhotoVideoRef.value) return;
  isLivePhotoPlaying.value = false;
  livePhotoVideoRef.value.pause();
  isVideoLoading.value = false;
}

function handleLivePhotoMouseDown() {
  if (longPressTimer) clearTimeout(longPressTimer);
  longPressTimer = setTimeout(startPlaying, LONG_PRESS_DELAY);
}

function handleLivePhotoMouseUp() {
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
  stopPlaying();
}

function handleVideoEnded() {
  stopPlaying();
}

// 首次打开自动预览一次
onMounted(() => {
  if (props.media?.type === "LIVE_PHOTO" && !hasAutoPlayed.value) {
    setTimeout(() => {
      if (!isLivePhotoPlaying.value && livePhotoVideoRef.value) {
        hasAutoPlayed.value = true;
        autoPreview();
      }
    }, 400);
  }
});

onUnmounted(() => {
  if (longPressTimer) {
    clearTimeout(longPressTimer);
  }
});
</script>

<template>
  <VModal
    ref="modal"
    title="预览"
    :width="1000"
    :layer-closable="true"
    height="80vh"
    @close="emit('close')"
  >
    <template #actions>
      <slot name="actions"></slot>
    </template>
    <div class=":uno: h-full flex items-center justify-center overflow-hidden bg-black/95">
      <template v-if="props.media.type === 'PHOTO'">
        <img :src="media?.url" class=":uno: max-h-full max-w-full object-contain rounded-lg" />
      </template>
      <template v-else-if="props.media.type === 'LIVE_PHOTO'">
        <div
          class=":uno: live-photo-container relative flex items-center justify-center select-none transition-transform duration-300 ease-out"
          :class="{ ':uno: scale-[1.015]': isLivePhotoPlaying }"
          @mousedown="handleLivePhotoMouseDown"
          @mouseup="handleLivePhotoMouseUp"
          @mouseleave="handleLivePhotoMouseUp"
          @touchstart.passive="handleLivePhotoMouseDown"
          @touchend="handleLivePhotoMouseUp"
          @touchcancel="handleLivePhotoMouseUp"
          @contextmenu.prevent
        >
          <!-- 图片 -->
          <img
            :src="media?.url"
            class=":uno: max-h-[70vh] max-w-full object-contain rounded-xl transition-opacity duration-250 ease-out"
            :class="{ ':uno: opacity-0': isLivePhotoPlaying }"
          />
          <!-- 视频 -->
          <video
            ref="livePhotoVideoRef"
            :src="(media as any)?.videoUrl"
            class=":uno: absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-h-[70vh] max-w-full object-contain rounded-xl transition-opacity duration-250 ease-out"
            :class="{ ':uno: opacity-0': !isLivePhotoPlaying }"
            preload="auto"
            playsinline
            @ended="handleVideoEnded"
          />
          <!-- LIVE 角标 -->
          <div
            class=":uno: absolute left-4 top-4 rounded-md px-3 py-1.5 text-xs font-semibold text-white tracking-wider uppercase transition-all duration-300"
            :class="
              isLivePhotoPlaying
                ? ':uno: bg-amber-500/50 border border-amber-400/60'
                : ':uno: bg-white/20 backdrop-blur-xl border border-white/30'
            "
            style="font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif"
          >
            LIVE
          </div>
          <!-- 加载指示器 -->
          <div
            v-if="isVideoLoading"
            class=":uno: absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 border-3 border-white/20 border-t-white/80 rounded-full animate-spin"
          ></div>
          <!-- 提示文字 -->
          <div
            class=":uno: absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-sm transition-opacity duration-300"
            :class="{ ':uno: opacity-0': isLivePhotoPlaying }"
            style="font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif"
          >
            长按播放实况
          </div>
        </div>
      </template>
      <template v-else-if="props.media.type === 'VIDEO'">
        <video
          controls
          :src="media?.url"
          class=":uno: max-h-full max-w-full rounded-lg"
        >
          当前浏览器不支持该视频播放
        </video>
      </template>
    </div>
    <template #footer>
      <VButton type="default" @click="modal?.close()">关闭 Esc</VButton>
    </template>
  </VModal>
</template>

<style scoped>
.live-photo-container {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
</style>
