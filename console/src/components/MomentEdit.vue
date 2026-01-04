<script lang="ts" setup>
import { momentsConsoleApiClient, momentsCoreApiClient } from "@/api";
import type { Moment, MomentMedia, MomentMediaTypeEnum } from "@/api/generated";
import MediaCard from "@/components/MediaCard.vue";
import { useConsoleTagQueryFetch } from "@/composables/use-tag";
import { isLivePhotoFile, parseLivePhoto, convertHeicToJpeg, isHeicFile, type LivePhotoData } from "@/composables/use-live-photo";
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
const livePhotoStep = ref<"image" | "video" | "confirm">("image");

function handleLivePhotoClick() {
  if (!addMediumVerify()) return;
  livePhotoStep.value = "image";
  livePhotoImageInputRef.value?.click();
}

async function handleLivePhotoImageChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  // 检查是否是 .livp 文件
  if (isLivePhotoFile(file)) {
    try {
      const livePhotoData = await parseLivePhoto(file);
      // 如果是 HEIC 格式，转换为 JPEG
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

  // 普通图片处理
  let imageFile = file;
  // 如果是 HEIC 格式，转换为 JPEG
  if (isHeicFile(file)) {
    try {
      Toast.info("正在转换 HEIC 图片...");
      imageFile = await convertHeicToJpeg(file);
    } catch (error) {
      Toast.error((error as Error).message);
      input.value = "";
      return;
    }
  }

  // 进入第二步选择视频
  pendingImageFile.value = imageFile;
  pendingLivePhoto.value = null;
  livePhotoPreviewUrl.value = URL.createObjectURL(imageFile);
  livePhotoStep.value = "video";
  livePhotoModalVisible.value = true;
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

      // 添加 LIVE_PHOTO 类型
      formState.value.spec.content.medium.push({
        type: "LIVE_PHOTO" as MomentMediaTypeEnum,
        url: imageUrl,
        videoUrl: videoUrl,
        originType: imageFile.type,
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
  if (livePhotoPreviewUrl.value) {
    URL.revokeObjectURL(livePhotoPreviewUrl.value);
    livePhotoPreviewUrl.value = "";
  }
  pendingLivePhoto.value = null;
  pendingImageFile.value = null;
  pendingVideoFile.value = null;
  livePhotoStep.value = "image";
}

function handleLivePhotoModalClose() {
  livePhotoModalVisible.value = false;
  cleanupLivePhotoState();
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
    <!-- Live Photo 图片选择 -->
    <input
      ref="livePhotoImageInputRef"
      type="file"
      accept=".livp,image/*"
      class=":uno: hidden"
      @change="handleLivePhotoImageChange"
    />
    <!-- Live Photo 视频选择 -->
    <input
      ref="livePhotoVideoInputRef"
      type="file"
      accept="video/*"
      class=":uno: hidden"
      @change="handleLivePhotoVideoChange"
    />

    <!-- Live Photo 弹窗 -->
    <VModal
      :visible="livePhotoModalVisible"
      :title="livePhotoStep === 'video' ? '选择实况视频' : '实况照片'"
      :width="400"
      @close="handleLivePhotoModalClose"
    >
      <div class=":uno: flex flex-col items-center space-y-4">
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
          <!-- 选择视频步骤 -->
          <template v-if="livePhotoStep === 'video'">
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
