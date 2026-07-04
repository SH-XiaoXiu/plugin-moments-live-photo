<script lang="ts" setup>
import type { MomentMedia, MomentMediaTypeEnum } from "@/api/generated";
import {
  convertHeicToJpeg,
  detectLivePhotoMatches,
  isHeicFile,
  isLivePhotoFile,
  isPreviewableImage,
  parseLivePhoto,
  transcodeLivePhotoVideo,
  uploadAttachment,
  type LivePhotoData,
  type LivePhotoMatch,
  type LivePhotoUploadTarget,
} from "@/composables/use-live-photo";
import { Toast, VButton, VModal, VSpace } from "@halo-dev/components";
import type { AttachmentLike } from "@halo-dev/ui-shared";
import { computed, ref } from "vue";
import TablerLivePhoto from "~icons/tabler/live-photo";
import TablerPhoto from "~icons/tabler/photo";

const props = withDefaults(
  defineProps<{
    visible: boolean;
    target: LivePhotoUploadTarget;
  }>(),
  {
    target: "console",
  }
);

const emit = defineEmits<{
  (event: "update:visible", visible: boolean): void;
  (event: "addMedia", media: MomentMedia[]): void;
}>();

const imageInputRef = ref<HTMLInputElement | null>(null);
const videoInputRef = ref<HTMLInputElement | null>(null);
const uploading = ref(false);
const pendingLivePhoto = ref<LivePhotoData | null>(null);
const pendingImageFile = ref<File | null>(null);
const pendingVideoFile = ref<File | null>(null);
const previewUrl = ref("");
const step = ref<"source" | "video" | "confirm" | "batch">("source");
const pendingMatches = ref<LivePhotoMatch[]>([]);
const pendingUnmatchedFiles = ref<File[]>([]);
const batchProgress = ref({ current: 0, total: 0 });
const libraryImageSelectorVisible = ref(false);
const libraryVideoSelectorVisible = ref(false);
const pendingLibraryImageUrl = ref("");

const unmatchedImages = computed(() =>
  pendingUnmatchedFiles.value.filter((file) => isPreviewableImage(file))
);

const unmatchedVideos = computed(() =>
  pendingUnmatchedFiles.value.filter((file) => file.type.startsWith("video/"))
);

const title = computed(() => {
  if (step.value === "batch") {
    return "批量上传";
  }
  if (step.value === "video") {
    return "选择实况视频";
  }
  return step.value === "source" ? "选择来源" : "实况照片";
});

function setVisible(visible: boolean) {
  emit("update:visible", visible);
}

function selectLocalFiles() {
  step.value = "source";
  imageInputRef.value?.click();
}

function selectFromLibrary() {
  setVisible(false);
  libraryImageSelectorVisible.value = true;
}

async function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = "";
  if (!files.length) {
    return;
  }

  if (files.length === 1 && isLivePhotoFile(files[0])) {
    try {
      const livePhoto = await parseLivePhoto(files[0]);
      if (isHeicFile(livePhoto.imageFile)) {
        Toast.info("正在转换 HEIC 图片...");
        livePhoto.imageFile = await convertHeicToJpeg(livePhoto.imageFile);
      }
      pendingLivePhoto.value = livePhoto;
      pendingImageFile.value = null;
      pendingVideoFile.value = null;
      previewUrl.value = URL.createObjectURL(livePhoto.imageFile);
      step.value = "confirm";
      setVisible(true);
    } catch (error) {
      Toast.error(`解析实况照片失败：${(error as Error).message}`);
    }
    return;
  }

  const { matches, unmatchedFiles } = detectLivePhotoMatches(files);
  for (const match of matches) {
    if (isHeicFile(match.imageFile)) {
      Toast.info(`正在转换 ${match.imageFile.name}...`);
      match.imageFile = await convertHeicToJpeg(match.imageFile);
    }
  }
  for (let index = 0; index < unmatchedFiles.length; index++) {
    if (isHeicFile(unmatchedFiles[index])) {
      Toast.info(`正在转换 ${unmatchedFiles[index].name}...`);
      unmatchedFiles[index] = await convertHeicToJpeg(unmatchedFiles[index]);
    }
  }

  if (matches.length > 0 || unmatchedFiles.length > 1) {
    pendingMatches.value = matches;
    pendingUnmatchedFiles.value = unmatchedFiles;
    step.value = "batch";
    setVisible(true);
    return;
  }

  const file = unmatchedFiles[0];
  if (file && isPreviewableImage(file)) {
    pendingImageFile.value = file;
    pendingLivePhoto.value = null;
    pendingVideoFile.value = null;
    previewUrl.value = URL.createObjectURL(file);
    step.value = "video";
    setVisible(true);
    return;
  }

  Toast.warning("请先选择图片，或选择同名的图片和视频文件");
}

function selectVideoFile() {
  videoInputRef.value?.click();
}

function handleVideoChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) {
    return;
  }
  pendingVideoFile.value = file;
  step.value = "confirm";
}

async function handleConfirm(keepLiveEffect: boolean) {
  const imageFile = pendingLivePhoto.value?.imageFile || pendingImageFile.value;
  const videoFile = pendingLivePhoto.value?.videoFile || pendingVideoFile.value;
  if (!imageFile) {
    return;
  }

  uploading.value = true;
  try {
    const media = keepLiveEffect && videoFile
      ? await createLivePhotoMedia(imageFile, videoFile)
      : await createPhotoMedia(imageFile);
    emit("addMedia", [media]);
    Toast.success(media.type === "LIVE_PHOTO" ? "实况照片上传成功" : "图片上传成功");
    close();
  } catch (error) {
    Toast.error(`上传失败：${(error as Error).message}`);
  } finally {
    uploading.value = false;
  }
}

async function handleBatchUpload() {
  const total = pendingMatches.value.length + unmatchedImages.value.length;
  if (total === 0) {
    Toast.warning("没有可上传的图片或实况照片");
    return;
  }

  uploading.value = true;
  batchProgress.value = { current: 0, total };
  const mediaList: MomentMedia[] = [];
  try {
    for (const match of pendingMatches.value) {
      batchProgress.value.current++;
      mediaList.push(await createLivePhotoMedia(match.imageFile, match.videoFile));
    }
    for (const imageFile of unmatchedImages.value) {
      batchProgress.value.current++;
      mediaList.push(await createPhotoMedia(imageFile));
    }
    emit("addMedia", mediaList);
    Toast.success(`成功上传 ${mediaList.length} 个附件`);
    close();
  } catch (error) {
    Toast.error(`上传失败：${(error as Error).message}`);
  } finally {
    uploading.value = false;
  }
}

async function handleLibraryImageSelect(attachments: AttachmentLike[]) {
  const imageUrl = attachmentUrl(attachments[0]);
  if (!imageUrl) {
    Toast.error("无法获取图片地址");
    return;
  }
  pendingLibraryImageUrl.value = imageUrl;
  libraryImageSelectorVisible.value = false;
  libraryVideoSelectorVisible.value = true;
}

async function handleLibraryVideoSelect(attachments: AttachmentLike[]) {
  const videoUrl = attachmentUrl(attachments[0]);
  if (!videoUrl) {
    Toast.error("无法获取视频地址");
    return;
  }
  emit("addMedia", [
    {
      type: "LIVE_PHOTO" as MomentMediaTypeEnum,
      url: pendingLibraryImageUrl.value,
      posterUrl: pendingLibraryImageUrl.value,
      previewVideoUrl: videoUrl,
      videoUrl,
      originType: "image/jpeg",
    } as MomentMedia,
  ]);
  Toast.success("实况照片添加成功");
  close();
}

async function createPhotoMedia(imageFile: File): Promise<MomentMedia> {
  const imageUrl = await uploadAttachment(imageFile, props.target);
  return {
    type: "PHOTO" as MomentMediaTypeEnum,
    url: imageUrl,
    originType: imageFile.type,
  } as MomentMedia;
}

async function createLivePhotoMedia(imageFile: File, videoFile: File): Promise<MomentMedia> {
  const imageUrl = await uploadAttachment(imageFile, props.target);
  let previewFile = videoFile;
  try {
    previewFile = await transcodeLivePhotoVideo(videoFile, props.target);
  } catch (error) {
    console.warn("Live Photo transcode unavailable, fallback to original video", error);
    Toast.warning("预览视频转码不可用，已使用原视频");
  }
  const previewVideoUrl = await uploadAttachment(previewFile, props.target);
  return {
    type: "LIVE_PHOTO" as MomentMediaTypeEnum,
    url: imageUrl,
    posterUrl: imageUrl,
    previewVideoUrl,
    videoUrl: previewVideoUrl,
    originType: imageFile.type,
  } as MomentMedia;
}

function attachmentUrl(attachment?: AttachmentLike) {
  if (!attachment) {
    return "";
  }
  if (typeof attachment === "string") {
    return attachment;
  }
  if ("url" in attachment) {
    return attachment.url;
  }
  if ("spec" in attachment) {
    return attachment.status?.permalink || "";
  }
  return "";
}

function close() {
  setVisible(false);
  cleanup();
}

function cleanup() {
  if (previewUrl.value.startsWith("blob:")) {
    URL.revokeObjectURL(previewUrl.value);
  }
  previewUrl.value = "";
  pendingLivePhoto.value = null;
  pendingImageFile.value = null;
  pendingVideoFile.value = null;
  pendingMatches.value = [];
  pendingUnmatchedFiles.value = [];
  pendingLibraryImageUrl.value = "";
  batchProgress.value = { current: 0, total: 0 };
  step.value = "source";
  libraryImageSelectorVisible.value = false;
  libraryVideoSelectorVisible.value = false;
}
</script>

<template>
  <input
    ref="imageInputRef"
    type="file"
    accept=".livp,image/*,video/*"
    multiple
    class=":uno: hidden"
    @change="handleFileChange"
  />
  <input
    ref="videoInputRef"
    type="file"
    accept="video/*"
    class=":uno: hidden"
    @change="handleVideoChange"
  />

  <AttachmentSelectorModal
    v-if="libraryImageSelectorVisible"
    v-permission="['system:attachments:view']"
    :min="1"
    :max="1"
    :accepts="['image/*']"
    @select="handleLibraryImageSelect"
    @close="libraryImageSelectorVisible = false"
  />
  <AttachmentSelectorModal
    v-if="libraryVideoSelectorVisible"
    v-permission="['system:attachments:view']"
    :min="1"
    :max="1"
    :accepts="['video/*']"
    @select="handleLibraryVideoSelect"
    @close="libraryVideoSelectorVisible = false"
  />

  <VModal
    v-if="visible"
    :title="title"
    :width="step === 'batch' ? 520 : 420"
    @close="close"
  >
    <div v-if="step === 'source'" class=":uno: space-y-3">
      <button
        type="button"
        class=":uno: w-full flex items-center gap-3 rounded-lg border bg-white p-4 text-left transition-colors hover:bg-gray-50"
        @click="selectLocalFiles"
      >
        <span class=":uno: flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-100">
          <TablerLivePhoto class=":uno: text-lg text-amber-600" />
        </span>
        <span>
          <span class=":uno: block text-sm font-medium text-gray-900">本地上传</span>
          <span class=":uno: block text-xs text-gray-500">选择 .livp 或同名图片和视频文件</span>
        </span>
      </button>
      <button
        type="button"
        class=":uno: w-full flex items-center gap-3 rounded-lg border bg-white p-4 text-left transition-colors hover:bg-gray-50"
        @click="selectFromLibrary"
      >
        <span class=":uno: flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100">
          <TablerPhoto class=":uno: text-lg text-sky-600" />
        </span>
        <span>
          <span class=":uno: block text-sm font-medium text-gray-900">从媒体库选择</span>
          <span class=":uno: block text-xs text-gray-500">分别选择已上传的图片和视频</span>
        </span>
      </button>
    </div>

    <div v-else-if="step === 'batch'" class=":uno: space-y-4">
      <div v-if="pendingMatches.length">
        <p class=":uno: mb-2 text-sm font-medium text-gray-700">
          检测到 {{ pendingMatches.length }} 个实况照片配对
        </p>
        <div class=":uno: max-h-48 space-y-2 overflow-y-auto">
          <div
            v-for="match in pendingMatches"
            :key="match.baseName"
            class=":uno: flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2"
          >
            <span class=":uno: rounded bg-amber-500 px-1.5 py-0.5 text-xs text-white">LIVE</span>
            <span class=":uno: truncate text-sm text-gray-600">{{ match.baseName }}</span>
          </div>
        </div>
      </div>
      <div v-if="unmatchedImages.length">
        <p class=":uno: mb-2 text-sm font-medium text-gray-700">
          {{ unmatchedImages.length }} 张普通图片
        </p>
        <div class=":uno: max-h-32 space-y-2 overflow-y-auto">
          <div
            v-for="file in unmatchedImages"
            :key="file.name"
            class=":uno: truncate rounded-lg border bg-gray-50 p-2 text-sm text-gray-600"
          >
            {{ file.name }}
          </div>
        </div>
      </div>
      <p v-if="unmatchedVideos.length" class=":uno: text-xs text-gray-400">
        {{ unmatchedVideos.length }} 个视频未匹配到图片，将被忽略
      </p>
      <p v-if="uploading" class=":uno: text-center text-sm text-gray-600">
        正在上传 {{ batchProgress.current }} / {{ batchProgress.total }}
      </p>
    </div>

    <div v-else class=":uno: flex flex-col items-center gap-4">
      <div class=":uno: relative aspect-square w-48 overflow-hidden rounded-lg border bg-gray-50">
        <img v-if="previewUrl" :src="previewUrl" class=":uno: size-full object-cover" />
        <span
          v-if="step === 'confirm' && (pendingVideoFile || pendingLivePhoto)"
          class=":uno: absolute left-2 top-2 rounded bg-black/60 px-2 py-1 text-xs text-white"
        >
          LIVE
        </span>
      </div>
      <div class=":uno: text-center">
        <p v-if="step === 'video'" class=":uno: text-sm text-gray-600">
          请选择对应的实况视频文件，通常是同名 .MOV 文件。
        </p>
        <p v-else class=":uno: text-sm text-gray-600">是否保留实况效果？</p>
      </div>
    </div>

    <template #footer>
      <VSpace>
        <template v-if="step === 'source'">
          <VButton @click="close">取消</VButton>
        </template>
        <template v-else-if="step === 'batch'">
          <VButton @click="close">取消</VButton>
          <VButton type="primary" :loading="uploading" @click="handleBatchUpload">开始上传</VButton>
        </template>
        <template v-else-if="step === 'video'">
          <VButton :loading="uploading" @click="handleConfirm(false)">仅上传图片</VButton>
          <VButton type="primary" @click="selectVideoFile">选择视频</VButton>
        </template>
        <template v-else>
          <VButton :loading="uploading" @click="handleConfirm(false)">仅上传图片</VButton>
          <VButton type="primary" :loading="uploading" @click="handleConfirm(true)">
            保留实况
          </VButton>
        </template>
      </VSpace>
    </template>
  </VModal>
</template>
