<script setup lang="ts">
import type { MomentMedia } from "@/api/generated";
import { VButton, VModal } from "@halo-dev/components";
import { ref } from "vue";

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

function handleLivePhotoMouseDown() {
  if (livePhotoVideoRef.value) {
    livePhotoVideoRef.value.currentTime = 0;
    livePhotoVideoRef.value.play();
    isLivePhotoPlaying.value = true;
  }
}

function handleLivePhotoMouseUp() {
  if (livePhotoVideoRef.value) {
    livePhotoVideoRef.value.pause();
    isLivePhotoPlaying.value = false;
  }
}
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
    <div class=":uno: h-full flex items-center justify-center overflow-hidden bg-white">
      <template v-if="props.media.type === 'PHOTO'">
        <img :src="media?.url" class=":uno: h-full w-auto" />
      </template>
      <template v-else-if="props.media.type === 'LIVE_PHOTO'">
        <div
          class=":uno: relative h-full w-full flex items-center justify-center select-none"
          @mousedown="handleLivePhotoMouseDown"
          @mouseup="handleLivePhotoMouseUp"
          @mouseleave="handleLivePhotoMouseUp"
          @touchstart="handleLivePhotoMouseDown"
          @touchend="handleLivePhotoMouseUp"
        >
          <img
            :src="media?.url"
            class=":uno: max-h-full max-w-full object-contain transition-opacity duration-200"
            :class="{ ':uno: opacity-0': isLivePhotoPlaying }"
          />
          <video
            ref="livePhotoVideoRef"
            :src="(media as any)?.videoUrl"
            class=":uno: absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-h-full max-w-full object-contain transition-opacity duration-200"
            :class="{ ':uno: opacity-0': !isLivePhotoPlaying }"
            muted
            loop
            playsinline
          />
          <div
            class=":uno: absolute left-4 top-4 rounded bg-black/60 px-2 py-1 text-sm text-white whitespace-nowrap"
          >
            {{ isLivePhotoPlaying ? "播放中..." : "长按播放实况" }}
          </div>
        </div>
      </template>
      <template v-else-if="props.media.type === 'VIDEO'">
        <video controls muted :src="media?.url">当前浏览器不支持该视频播放</video>
      </template>
    </div>
    <template #footer>
      <VButton type="default" @click="modal?.close()">关闭 Esc</VButton>
    </template>
  </VModal>
</template>
