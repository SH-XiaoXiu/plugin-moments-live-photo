<script lang="ts" setup>
import { momentsConsoleApiClient, momentsCoreApiClient } from "@/api";
import type { Moment, MomentMedia, MomentMediaTypeEnum } from "@/api/generated";
import MediaCard from "@/components/MediaCard.vue";
import { useConsoleTagQueryFetch } from "@/composables/use-tag";
import { isLivePhotoFile, parseLivePhoto, convertHeicToJpeg, isHeicFile, detectLivePhotoMatches, findStillImageTime, type LivePhotoData, type LivePhotoMatch } from "@/composables/use-live-photo";
import { IconEye, IconEyeOff, Toast, VButton, VLoading, VModal, VSpace } from "@halo-dev/components";
import { consoleApiClient } from "@halo-dev/api-client";
import type { AttachmentLike } from "@halo-dev/ui-shared";
import { useQueryClient } from "@tanstack/vue-query";
import { cloneDeep } from "es-toolkit";
import { computed, defineAsyncComponent, onMounted, ref, toRaw } from "vue";
import SendMoment from "~icons/ic/sharp-send";
import TablerPhoto from "~icons/tabler/photo";
import TablerLivePhoto from "~icons/tabler/live-photo";

const TextEditor = defineAsyncComponent({
  loader: () => import("@/components/TextEditor.vue"),
  loadingComponent: VLoading,
});

const props = withDefaults(
  defineProps<{
    moment?: Moment;
  }>(),
  {
    moment: undefined,
  }
);

const emit = defineEmits<{
  (event: "update"): void;
  (event: "cancel"): void;
}>();

const queryClient = useQueryClient();

const initMoment: Moment = {
  spec: {
    content: {
      raw: "",
      html: "",
      medium: [],
    },
    releaseTime: new Date().toISOString(),
    owner: "",
    // @unocss-skip-start
    visible: "PUBLIC",
    // @unocss-skip-end
    tags: [],
    approved: true,
  },
  metadata: {
    generateName: "moment-",
    name: "",
  },
  kind: "Moment",
  apiVersion: "moment.halo.run/v1alpha1",
};

onMounted(() => {
  if (props.moment) {
    formState.value = cloneDeep(props.moment);
  }
});

const formState = ref<Moment>(cloneDeep(initMoment));
const saving = ref<boolean>(false);
const attachmentSelectorModal = ref(false);
const isUpdateMode = computed(() => !!formState.value.metadata.creationTimestamp);
const isEditorEmpty = ref<boolean>(true);
const handlerCreateOrUpdateMoment = async () => {
  if (saveDisable.value) {
    return;
  }
  try {
    saving.value = true;
    queryEditorTags();
    if (isUpdateMode.value) {
      handleUpdate();
    } else {
      handleSave(formState.value);
      handleReset();
    }
  } catch (error) {
    console.error(error);
  } finally {
    saving.value = false;
  }
};

const handleSave = async (moment: Moment) => {
  moment.spec.releaseTime = new Date().toISOString();
  moment.spec.approved = true;

  await momentsConsoleApiClient.moment.createMoment({
    moment: moment,
  });

  queryClient.invalidateQueries({ queryKey: ["plugin:moments:list"] });

  Toast.success("发布成功");
};

const handleUpdate = async () => {
  await momentsCoreApiClient.moment.patchMoment({
    name: formState.value.metadata.name,
    jsonPatchInner: [
      {
        op: "add",
        path: "/spec/tags",
        value: formState.value.spec.tags || [],
      },
      {
        op: "add",
        path: "/spec/content",
        value: formState.value.spec.content,
      },
      {
        op: "add",
        path: "/spec/visible",
        value: formState.value.spec.visible || false,
      },
    ],
  });

  emit("update");

  queryClient.invalidateQueries({ queryKey: ["plugin:moments:list"] });

  Toast.success("发布成功");
};

const parse = new DOMParser();
const queryEditorTags = function () {
  let tags: Set<string> = new Set();
  let document: Document = parse.parseFromString(formState.value.spec.content.raw!, "text/html");
  let nodeList: NodeList = document.querySelectorAll("a.tag");
  if (nodeList) {
    for (let tagNode of nodeList) {
      if (tagNode.textContent) {
        tags.add(tagNode.textContent);
      }
    }
  }
  formState.value.spec.tags = Array.from(tags);
};

const handleReset = () => {
  formState.value = toRaw(cloneDeep(initMoment));
  isEditorEmpty.value = true;
};

const supportImageTypes: string[] = [
  "image/apng",
  "image/avif",
  "image/bmp",
  "image/gif",
  "image/x-icon",
  "image/jpg",
  "image/jpeg",
  "image/png",
  "image/svg+xml",
  "image/tiff",
  "image/webp",
];

const supportVideoTypes: string[] = ["video/*"];

const supportAudioTypes: string[] = ["audio/*"];

const accepts = [...supportImageTypes, ...supportVideoTypes, ...supportAudioTypes];

const mediumWhitelist: Map<string, MomentMediaTypeEnum> = new Map([
  ["image", "PHOTO"],
  ["video", "VIDEO"],
  ["audio", "AUDIO"],
]);

const onAttachmentsSelect = async (attachments: AttachmentLike[]) => {
  const medias: {
    url: string;
    cover?: string;
    displayName?: string;
    type?: string;
  }[] = attachments
    .map((attachment) => {
      if (typeof attachment === "string") {
        return {
          url: attachment,
          cover: attachment,
        };
      }
      if ("url" in attachment) {
        return {
          url: attachment.url,
          cover: attachment.url,
        };
      }
      if ("spec" in attachment) {
        return {
          url: attachment.status?.permalink,
          cover: attachment.status?.permalink,
          displayName: attachment.spec.displayName,
          type: attachment.spec.mediaType,
        };
      }
    })
    .filter(Boolean) as {
    url: string;
    cover?: string;
    displayName?: string;
    type?: string;
  }[];
  if (!formState.value.spec.content.medium) {
    formState.value.spec.content.medium = [];
  }
  medias.forEach((media) => {
    if (!addMediumVerify(media)) {
      return false;
    }
    if (!media.type) {
      return false;
    }
    let fileType = media.type.split("/")[0];
    formState.value.spec.content.medium?.push({
      type: mediumWhitelist.get(fileType),
      url: media.url,
      originType: media.type,
    } as MomentMedia);
  });
};

const saveDisable = computed(() => {
  let medium = formState.value.spec.content.medium;
  if (medium !== undefined && medium.length > 0 && medium.length <= 9) {
    return false;
  }
  if (!isEditorEmpty.value) {
    return false;
  }

  if (isUpdateMode.value) {
    let oldVisible = props.moment?.spec.visible;
    if (oldVisible != formState.value.spec.visible) {
      return false;
    }
  }

  return true;
});

const removeMedium = (media: MomentMedia) => {
  let formMedium = formState.value.spec.content.medium;
  if (!formMedium) {
    return;
  }
  let index: number = formMedium.indexOf(media);
  if (index > -1) {
    formMedium.splice(index, 1);
  }
};

const handlerCancel = () => {
  emit("cancel");
};

const uploadMediumNum = 9;

const addMediumVerify = (media?: {
  url: string;
  cover?: string;
  displayName?: string;
  type?: string;
}) => {
  let formMedium = formState.value.spec.content.medium;
  if (!formMedium || formMedium.length == 0) {
    return true;
  }

  if (formMedium.length >= uploadMediumNum) {
    Toast.warning("最多允许添加 " + uploadMediumNum + " 个附件");
    return false;
  }

  if (media) {
    if (formState.value.spec.content.medium?.filter((item) => item.url == media.url).length != 0) {
      Toast.warning("已过滤重复添加的附件");
      return false;
    }
  }

  return true;
};

function handleToggleVisible() {
  // @unocss-skip-start
  const { visible: currentVisible } = formState.value.spec;
  // @unocss-skip-end
  formState.value.spec.visible = currentVisible === "PUBLIC" ? "PRIVATE" : "PUBLIC";
}

function handleKeydown(event: KeyboardEvent) {
  if (event.ctrlKey && event.key === "Enter") {
    handlerCreateOrUpdateMoment();
    return false;
  }
}

// Live Photo 相关
const livePhotoImageInputRef = ref<HTMLInputElement | null>(null);
const livePhotoVideoInputRef = ref<HTMLInputElement | null>(null);
const livePhotoModalVisible = ref(false);
const livePhotoUploading = ref(false);
const pendingLivePhoto = ref<LivePhotoData | null>(null);
const pendingImageFile = ref<File | null>(null);
const pendingVideoFile = ref<File | null>(null);
const livePhotoPreviewUrl = ref<string>("");
const livePhotoStep = ref<"source" | "image" | "video" | "confirm" | "batch" | "library-image" | "library-video">("source");
// 批量上传相关
const pendingMatches = ref<LivePhotoMatch[]>([]);
const pendingUnmatchedFiles = ref<File[]>([]);
const batchUploadProgress = ref({ current: 0, total: 0 });
// 媒体库选择相关
const livePhotoLibraryImageSelector = ref(false);
const livePhotoLibraryVideoSelector = ref(false);
const pendingLibraryImageUrl = ref<string>("");

function handleLivePhotoClick() {
  if (!addMediumVerify()) return;
  livePhotoStep.value = "source";
  livePhotoModalVisible.value = true;
}

function handleLivePhotoSourceSelect(source: "local" | "library") {
  if (source === "local") {
    livePhotoStep.value = "image";
    livePhotoModalVisible.value = false;
    livePhotoImageInputRef.value?.click();
  } else {
    livePhotoStep.value = "library-image";
    livePhotoModalVisible.value = false;
    livePhotoLibraryImageSelector.value = true;
  }
}

async function handleLibraryImageSelect(attachments: AttachmentLike[]) {
  if (attachments.length === 0) return;

  const attachment = attachments[0];
  let imageUrl = "";

  if (typeof attachment === "string") {
    imageUrl = attachment;
  } else if ("url" in attachment) {
    imageUrl = attachment.url;
  } else if ("spec" in attachment) {
    imageUrl = attachment.status?.permalink || "";
  }

  if (!imageUrl) {
    Toast.error("无法获取图片地址");
    return;
  }

  pendingLibraryImageUrl.value = imageUrl;
  livePhotoPreviewUrl.value = imageUrl;
  livePhotoStep.value = "library-video";
  livePhotoLibraryImageSelector.value = false;
  livePhotoLibraryVideoSelector.value = true;
}

async function handleLibraryVideoSelect(attachments: AttachmentLike[]) {
  if (attachments.length === 0) return;

  const attachment = attachments[0];
  let videoUrl = "";

  if (typeof attachment === "string") {
    videoUrl = attachment;
  } else if ("url" in attachment) {
    videoUrl = attachment.url;
  } else if ("spec" in attachment) {
    videoUrl = attachment.status?.permalink || "";
  }

  if (!videoUrl) {
    Toast.error("无法获取视频地址");
    return;
  }

  livePhotoLibraryVideoSelector.value = false;
  livePhotoUploading.value = true;

  try {
    // 计算静态图对应的视频时间戳
    let stillImageTime: number | undefined;
    try {
      stillImageTime = await findStillImageTime(pendingLibraryImageUrl.value, videoUrl);
    } catch (e) {
      console.warn("计算静态图时间戳失败:", e);
    }

    if (!formState.value.spec.content.medium) {
      formState.value.spec.content.medium = [];
    }

    formState.value.spec.content.medium.push({
      type: "LIVE_PHOTO" as MomentMediaTypeEnum,
      url: pendingLibraryImageUrl.value,
      videoUrl: videoUrl,
      originType: "image/jpeg",
      stillImageTime,
    } as MomentMedia);

    Toast.success("实况照片添加成功");
  } catch (error) {
    Toast.error("添加失败：" + (error as Error).message);
  } finally {
    livePhotoUploading.value = false;
    cleanupLivePhotoState();
  }
}

async function handleLivePhotoFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  if (files.length === 0) return;

  // 单个 .livp 文件处理
  if (files.length === 1 && isLivePhotoFile(files[0])) {
    try {
      const livePhotoData = await parseLivePhoto(files[0]);
      if (isHeicFile(livePhotoData.imageFile)) {
        Toast.info("正在转换 HEIC 图片...");
        livePhotoData.imageFile = await convertHeicToJpeg(livePhotoData.imageFile);
        livePhotoData.imageName = livePhotoData.imageFile.name;
      }
      pendingLivePhoto.value = livePhotoData;
      pendingImageFile.value = null;
      pendingVideoFile.value = null;
      livePhotoPreviewUrl.value = URL.createObjectURL(livePhotoData.imageFile);
      livePhotoStep.value = "confirm";
      livePhotoModalVisible.value = true;
    } catch (error) {
      Toast.error("解析实况照片失败：" + (error as Error).message);
    }
    input.value = "";
    return;
  }

  // 多文件处理 - 检测同名配对
  const { matches, unmatchedFiles } = detectLivePhotoMatches(files);

  // 转换 HEIC 文件
  for (const match of matches) {
    if (isHeicFile(match.imageFile)) {
      Toast.info(`正在转换 ${match.imageFile.name}...`);
      match.imageFile = await convertHeicToJpeg(match.imageFile);
    }
  }
  for (let i = 0; i < unmatchedFiles.length; i++) {
    if (isHeicFile(unmatchedFiles[i])) {
      Toast.info(`正在转换 ${unmatchedFiles[i].name}...`);
      unmatchedFiles[i] = await convertHeicToJpeg(unmatchedFiles[i]);
    }
  }

  if (matches.length > 0) {
    // 有配对的 Live Photo
    pendingMatches.value = matches;
    pendingUnmatchedFiles.value = unmatchedFiles;
    livePhotoStep.value = "batch";
    livePhotoModalVisible.value = true;
  } else if (unmatchedFiles.length === 1) {
    // 单个未配对的图片/视频
    const file = unmatchedFiles[0];
    if (file.type.startsWith("image/")) {
      pendingImageFile.value = file;
      pendingLivePhoto.value = null;
      livePhotoPreviewUrl.value = URL.createObjectURL(file);
      livePhotoStep.value = "video";
      livePhotoModalVisible.value = true;
    } else {
      Toast.warning("请先选择图片");
    }
  } else if (unmatchedFiles.length > 1) {
    // 多个未配对文件
    pendingMatches.value = [];
    pendingUnmatchedFiles.value = unmatchedFiles;
    livePhotoStep.value = "batch";
    livePhotoModalVisible.value = true;
  }

  input.value = "";
}

function handleSelectVideo() {
  livePhotoVideoInputRef.value?.click();
}

function handleLivePhotoVideoChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  pendingVideoFile.value = file;
  livePhotoStep.value = "confirm";
  input.value = "";
}

async function handleLivePhotoConfirm(keepLiveEffect: boolean) {
  // 获取图片和视频文件
  const imageFile = pendingLivePhoto.value?.imageFile || pendingImageFile.value;
  const videoFile = pendingLivePhoto.value?.videoFile || pendingVideoFile.value;

  if (!imageFile) return;

  livePhotoUploading.value = true;
  try {
    // 上传图片
    const { data: imageAttachment } =
      await consoleApiClient.storage.attachment.uploadAttachmentForConsole({
        file: imageFile,
      });
    const imageUrl = imageAttachment.status?.permalink;

    if (!formState.value.spec.content.medium) {
      formState.value.spec.content.medium = [];
    }

    if (keepLiveEffect && videoFile) {
      // 上传视频
      const { data: videoAttachment } =
        await consoleApiClient.storage.attachment.uploadAttachmentForConsole({
          file: videoFile,
        });
      const videoUrl = videoAttachment.status?.permalink;

      // 计算静态图对应的视频时间戳
      let stillImageTime: number | undefined;
      if (imageUrl && videoUrl) {
        try {
          stillImageTime = await findStillImageTime(imageUrl, videoUrl);
        } catch (e) {
          console.warn("计算静态图时间戳失败:", e);
        }
      }

      // 添加 LIVE_PHOTO 类型
      formState.value.spec.content.medium.push({
        type: "LIVE_PHOTO" as MomentMediaTypeEnum,
        url: imageUrl,
        videoUrl: videoUrl,
        originType: imageFile.type,
        stillImageTime,
      } as MomentMedia);
      Toast.success("实况照片上传成功");
    } else {
      // 仅添加图片
      formState.value.spec.content.medium.push({
        type: "PHOTO" as MomentMediaTypeEnum,
        url: imageUrl,
        originType: imageFile.type,
      } as MomentMedia);
      Toast.success("图片上传成功");
    }
  } catch (error) {
    Toast.error("上传失败：" + (error as Error).message);
  } finally {
    livePhotoUploading.value = false;
    livePhotoModalVisible.value = false;
    cleanupLivePhotoState();
  }
}

function cleanupLivePhotoState() {
  if (livePhotoPreviewUrl.value && livePhotoPreviewUrl.value.startsWith("blob:")) {
    URL.revokeObjectURL(livePhotoPreviewUrl.value);
  }
  livePhotoPreviewUrl.value = "";
  pendingLivePhoto.value = null;
  pendingImageFile.value = null;
  pendingVideoFile.value = null;
  pendingMatches.value = [];
  pendingUnmatchedFiles.value = [];
  batchUploadProgress.value = { current: 0, total: 0 };
  livePhotoStep.value = "source";
  // 媒体库选择相关
  pendingLibraryImageUrl.value = "";
  livePhotoLibraryImageSelector.value = false;
  livePhotoLibraryVideoSelector.value = false;
}

function handleLivePhotoModalClose() {
  livePhotoModalVisible.value = false;
  cleanupLivePhotoState();
}

// 批量上传处理
async function handleBatchUpload() {
  const matches = pendingMatches.value;
  const unmatchedImages = pendingUnmatchedFiles.value.filter((f) => f.type.startsWith("image/"));
  const total = matches.length + unmatchedImages.length;

  if (total === 0) {
    Toast.warning("没有可上传的文件");
    return;
  }

  livePhotoUploading.value = true;
  batchUploadProgress.value = { current: 0, total };

  if (!formState.value.spec.content.medium) {
    formState.value.spec.content.medium = [];
  }

  try {
    // 上传配对的 Live Photo
    for (const match of matches) {
      batchUploadProgress.value.current++;

      // 上传图片
      const { data: imageAttachment } =
        await consoleApiClient.storage.attachment.uploadAttachmentForConsole({
          file: match.imageFile,
        });
      const imageUrl = imageAttachment.status?.permalink;

      // 上传视频
      const { data: videoAttachment } =
        await consoleApiClient.storage.attachment.uploadAttachmentForConsole({
          file: match.videoFile,
        });
      const videoUrl = videoAttachment.status?.permalink;

      // 计算静态图对应的视频时间戳
      let stillImageTime: number | undefined;
      if (imageUrl && videoUrl) {
        try {
          stillImageTime = await findStillImageTime(imageUrl, videoUrl);
        } catch (e) {
          console.warn("计算静态图时间戳失败:", e);
        }
      }

      formState.value.spec.content.medium.push({
        type: "LIVE_PHOTO" as MomentMediaTypeEnum,
        url: imageUrl || "",
        videoUrl: videoUrl || "",
        originType: match.imageFile.type,
        stillImageTime,
      } as MomentMedia);
    }

    // 上传未配对的图片（作为普通图片）
    for (const imageFile of unmatchedImages) {
      batchUploadProgress.value.current++;

      const { data: imageAttachment } =
        await consoleApiClient.storage.attachment.uploadAttachmentForConsole({
          file: imageFile,
        });
      const imageUrl = imageAttachment.status?.permalink;

      formState.value.spec.content.medium.push({
        type: "PHOTO" as MomentMediaTypeEnum,
        url: imageUrl || "",
        originType: imageFile.type,
      } as MomentMedia);
    }

    Toast.success(`成功上传 ${matches.length} 个实况照片，${unmatchedImages.length} 张图片`);
  } catch (error) {
    Toast.error("上传失败：" + (error as Error).message);
  } finally {
    livePhotoUploading.value = false;
    livePhotoModalVisible.value = false;
    cleanupLivePhotoState();
  }
}
</script>

<template>
  <div class=":uno: card shrink overflow-hidden border rounded-md bg-white">
    <AttachmentSelectorModal
      v-model:visible="attachmentSelectorModal"
      v-permission="['system:attachments:view']"
      :min="1"
      :max="9"
      :accepts="accepts"
      @select="onAttachmentsSelect"
    />
    <TextEditor
      v-model:raw="formState.spec.content.raw"
      v-model:html="formState.spec.content.html"
      v-model:isEmpty="isEditorEmpty"
      :tag-query-fetch="useConsoleTagQueryFetch"
      class=":uno: min-h-[9rem]"
      tabindex="-1"
      @keydown="handleKeydown"
    />
    <div v-if="formState.spec.content.medium?.length" class=":uno: img-box flex px-3.5 py-2">
      <ul class=":uno: grid grid-cols-3 w-full gap-1.5 sm:w-1/2" role="list">
        <li
          v-for="(media, index) in formState.spec.content.medium"
          :key="index"
          class=":uno: inline-block overflow-hidden border rounded-md"
        >
          <MediaCard :media="media" @remove="removeMedium"></MediaCard>
        </li>
      </ul>
    </div>
    <!-- Live Photo 文件选择（支持多选） -->
    <input
      ref="livePhotoImageInputRef"
      type="file"
      accept=".livp,image/*,video/*"
      multiple
      class=":uno: hidden"
      @change="handleLivePhotoFileChange"
    />
    <!-- Live Photo 视频选择（单独选择时使用） -->
    <input
      ref="livePhotoVideoInputRef"
      type="file"
      accept="video/*"
      class=":uno: hidden"
      @change="handleLivePhotoVideoChange"
    />

    <!-- Live Photo 媒体库图片选择器 -->
    <AttachmentSelectorModal
      v-model:visible="livePhotoLibraryImageSelector"
      v-permission="['system:attachments:view']"
      :min="1"
      :max="1"
      :accepts="['image/*']"
      @select="handleLibraryImageSelect"
    />

    <!-- Live Photo 媒体库视频选择器 -->
    <AttachmentSelectorModal
      v-model:visible="livePhotoLibraryVideoSelector"
      v-permission="['system:attachments:view']"
      :min="1"
      :max="1"
      :accepts="['video/*']"
      @select="handleLibraryVideoSelect"
    />

    <!-- Live Photo 弹窗 -->
    <VModal
      :visible="livePhotoModalVisible"
      :title="livePhotoStep === 'source' ? '选择来源' : livePhotoStep === 'video' ? '选择实况视频' : livePhotoStep === 'batch' ? '批量上传' : '实况照片'"
      :width="livePhotoStep === 'batch' ? 500 : 400"
      @close="handleLivePhotoModalClose"
    >
      <!-- 来源选择 -->
      <div v-if="livePhotoStep === 'source'" class=":uno: space-y-3">
        <div
          class=":uno: flex items-center gap-3 p-4 rounded-lg border cursor-pointer hover:bg-gray-50 transition-colors"
          @click="handleLivePhotoSourceSelect('local')"
        >
          <div class=":uno: flex-shrink-0 w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
            <TablerLivePhoto class=":uno: text-amber-600 text-lg" />
          </div>
          <div>
            <p class=":uno: text-sm font-medium text-gray-900">本地上传</p>
            <p class=":uno: text-xs text-gray-500">选择本地的 .livp 或图片+视频文件</p>
          </div>
        </div>
        <div
          class=":uno: flex items-center gap-3 p-4 rounded-lg border cursor-pointer hover:bg-gray-50 transition-colors"
          @click="handleLivePhotoSourceSelect('library')"
        >
          <div class=":uno: flex-shrink-0 w-10 h-10 rounded-full bg-sky-100 flex items-center justify-center">
            <TablerPhoto class=":uno: text-sky-600 text-lg" />
          </div>
          <div>
            <p class=":uno: text-sm font-medium text-gray-900">从媒体库选择</p>
            <p class=":uno: text-xs text-gray-500">分别选择已上传的图片和视频</p>
          </div>
        </div>
      </div>

      <!-- 批量上传模式 -->
      <div v-else-if="livePhotoStep === 'batch'" class=":uno: space-y-4">
        <!-- Live Photo 配对 -->
        <div v-if="pendingMatches.length > 0">
          <p class=":uno: text-sm font-medium text-gray-700 mb-2">
            检测到 {{ pendingMatches.length }} 个实况照片配对：
          </p>
          <div class=":uno: space-y-2 max-h-48 overflow-y-auto">
            <div
              v-for="(match, index) in pendingMatches"
              :key="index"
              class=":uno: flex items-center gap-2 p-2 bg-amber-50 rounded-lg border border-amber-200"
            >
              <span class=":uno: rounded bg-amber-500 px-1.5 py-0.5 text-xs text-white">LIVE</span>
              <span class=":uno: text-sm text-gray-600 truncate">{{ match.baseName }}</span>
            </div>
          </div>
        </div>

        <!-- 未配对的图片 -->
        <div v-if="pendingUnmatchedFiles.filter(f => f.type.startsWith('image/')).length > 0">
          <p class=":uno: text-sm font-medium text-gray-700 mb-2">
            {{ pendingUnmatchedFiles.filter(f => f.type.startsWith('image/')).length }} 张普通图片：
          </p>
          <div class=":uno: space-y-2 max-h-32 overflow-y-auto">
            <div
              v-for="(file, index) in pendingUnmatchedFiles.filter(f => f.type.startsWith('image/'))"
              :key="index"
              class=":uno: flex items-center gap-2 p-2 bg-gray-50 rounded-lg border"
            >
              <span class=":uno: text-sm text-gray-600 truncate">{{ file.name }}</span>
            </div>
          </div>
        </div>

        <!-- 未配对的视频（会被忽略） -->
        <div v-if="pendingUnmatchedFiles.filter(f => f.type.startsWith('video/')).length > 0">
          <p class=":uno: text-xs text-gray-400">
            {{ pendingUnmatchedFiles.filter(f => f.type.startsWith('video/')).length }} 个视频未匹配到图片，将被忽略
          </p>
        </div>

        <!-- 上传进度 -->
        <div v-if="livePhotoUploading" class=":uno: text-center">
          <p class=":uno: text-sm text-gray-600">
            正在上传 {{ batchUploadProgress.current }} / {{ batchUploadProgress.total }}
          </p>
        </div>
      </div>

      <!-- 单文件模式 -->
      <div v-else class=":uno: flex flex-col items-center space-y-4">
        <div class=":uno: relative aspect-square w-48 overflow-hidden rounded-lg border">
          <img
            v-if="livePhotoPreviewUrl"
            :src="livePhotoPreviewUrl"
            class=":uno: size-full object-cover"
          />
          <div
            v-if="livePhotoStep === 'confirm' && (pendingVideoFile || pendingLivePhoto)"
            class=":uno: absolute left-2 top-2 rounded bg-black/60 px-2 py-1 text-xs text-white"
          >
            LIVE
          </div>
        </div>

        <!-- 步骤提示 -->
        <div v-if="livePhotoStep === 'video'" class=":uno: text-center">
          <p class=":uno: text-sm text-gray-600">请选择对应的实况视频文件</p>
          <p class=":uno: text-xs text-gray-400 mt-1">通常是同名的 .MOV 文件</p>
        </div>
        <div v-else-if="livePhotoStep === 'confirm'">
          <p class=":uno: text-sm text-gray-600">是否保留实况效果？</p>
        </div>
      </div>

      <template #footer>
        <VSpace>
          <!-- 来源选择步骤 -->
          <template v-if="livePhotoStep === 'source'">
            <VButton @click="handleLivePhotoModalClose">
              取消
            </VButton>
          </template>
          <!-- 批量上传步骤 -->
          <template v-else-if="livePhotoStep === 'batch'">
            <VButton @click="handleLivePhotoModalClose">
              取消
            </VButton>
            <VButton type="primary" :loading="livePhotoUploading" @click="handleBatchUpload">
              开始上传
            </VButton>
          </template>
          <!-- 选择视频步骤 -->
          <template v-else-if="livePhotoStep === 'video'">
            <VButton @click="handleLivePhotoConfirm(false)">
              仅上传图片
            </VButton>
            <VButton type="primary" @click="handleSelectVideo">
              选择视频
            </VButton>
          </template>
          <!-- 确认步骤 -->
          <template v-else-if="livePhotoStep === 'confirm'">
            <VButton :loading="livePhotoUploading" @click="handleLivePhotoConfirm(false)">
              仅上传图片
            </VButton>
            <VButton
              type="primary"
              :loading="livePhotoUploading"
              @click="handleLivePhotoConfirm(true)"
            >
              保留实况
            </VButton>
          </template>
        </VSpace>
      </template>
    </VModal>

    <div class=":uno: flex justify-between bg-white px-3.5 py-2">
      <div class=":uno: flex h-fit space-x-1">
        <div
          v-tooltip="{ content: '选择媒体' }"
          class=":uno: group flex cursor-pointer items-center justify-center rounded-full p-2 hover:bg-sky-600/10"
        >
          <TablerPhoto
            class=":uno: size-full text-base text-gray-600 group-hover:text-sky-600"
            @click="addMediumVerify() && (attachmentSelectorModal = true)"
          />
        </div>
        <div
          v-tooltip="{ content: '上传实况照片' }"
          class=":uno: group flex cursor-pointer items-center justify-center rounded-full p-2 hover:bg-amber-600/10"
        >
          <TablerLivePhoto
            class=":uno: size-full text-base text-gray-600 group-hover:text-amber-600"
            @click="handleLivePhotoClick"
          />
        </div>
      </div>

      <div class=":uno: flex items-center space-x-2.5">
        <div
          v-tooltip="{
            content: formState.spec.visible === 'PRIVATE' ? `私有访问` : '公开访问',
          }"
          class=":uno: group flex cursor-pointer items-center justify-center rounded-full p-2"
          :class="
            formState.spec.visible === 'PRIVATE'
              ? ':uno: hover:bg-red-600/10'
              : ':uno: hover:bg-green-600/10'
          "
          @click="handleToggleVisible()"
        >
          <IconEyeOff
            v-if="formState.spec.visible === 'PRIVATE'"
            class=":uno: size-full text-base text-gray-600 group-hover:text-red-600"
          />
          <IconEye
            v-else
            class=":uno: size-full text-base text-gray-600 group-hover:text-green-600"
          />
        </div>

        <button
          v-if="isUpdateMode"
          class=":uno: h-7 inline-flex cursor-pointer items-center rounded px-3 text-gray-600 hover:bg-sky-600/10 hover:text-sky-600"
          @click="handlerCancel"
        >
          <span class=":uno: text-xs"> 取消 </span>
        </button>

        <div
          v-permission="['plugin:moments:manage', 'uc:plugin:moments:publish']"
          class=":uno: h-fit"
        >
          <VButton
            v-model:disabled="saveDisable"
            :loading="saving"
            size="sm"
            type="primary"
            @click="handlerCreateOrUpdateMoment"
          >
            <template #icon>
              <SendMoment class=":uno: size-full scale-[1.35]" />
            </template>
          </VButton>
        </div>
      </div>
    </div>
  </div>
</template>
