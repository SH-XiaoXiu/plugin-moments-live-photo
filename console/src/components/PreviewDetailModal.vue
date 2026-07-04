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
        <div class=":uno: relative h-full max-w-full">
          <img
            :src="media?.posterUrl || media?.url"
            class=":uno: h-full w-auto"
            alt="Live Photo"
          />
          <video
            v-if="media?.previewVideoUrl || media?.videoUrl"
            class=":uno: absolute inset-0 size-full object-contain opacity-0 transition-opacity hover:opacity-100"
            controls
            playsinline
            preload="metadata"
            :poster="media?.posterUrl || media?.url"
            :src="media?.previewVideoUrl || media?.videoUrl"
          >
            当前浏览器不支持该视频播放
          </video>
          <span
            class=":uno: absolute left-3 top-3 rounded bg-black/60 px-2 py-1 text-xs text-white"
          >
            LIVE
          </span>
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
