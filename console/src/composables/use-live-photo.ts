import { axiosInstance, consoleApiClient, ucApiClient } from "@halo-dev/api-client";
import heic2any from "heic2any";
import JSZip from "jszip";

export type LivePhotoUploadTarget = "console" | "uc";

export interface LivePhotoData {
  imageFile: File;
  videoFile: File;
  imageName: string;
  videoName: string;
}

export interface LivePhotoMatch {
  imageFile: File;
  videoFile: File;
  baseName: string;
}

const IMAGE_EXTENSIONS = [".heic", ".heif", ".jpg", ".jpeg", ".png", ".webp"];
const VIDEO_EXTENSIONS = [".mov", ".mp4", ".m4v"];

export function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".heic") ||
    name.endsWith(".heif") ||
    file.type === "image/heic" ||
    file.type === "image/heif"
  );
}

export async function convertHeicToJpeg(file: File): Promise<File> {
  if (!isHeicFile(file)) {
    return file;
  }

  const convertedBlob = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.9,
  });
  const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
  const baseName = file.name.replace(/\.(heic|heif)$/i, "");
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}

export function isLivePhotoFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".livp");
}

function getBaseName(filename: string): string {
  const base = filename.split("/").pop() || filename;
  const lastDot = base.lastIndexOf(".");
  return (lastDot > 0 ? base.substring(0, lastDot) : base).toUpperCase();
}

function isImageFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type.startsWith("image/") || IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function isVideoFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type.startsWith("video/") || VIDEO_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export function detectLivePhotoMatches(files: File[]): {
  matches: LivePhotoMatch[];
  unmatchedFiles: File[];
} {
  const images = new Map<string, File>();
  const videos = new Map<string, File>();
  const matches: LivePhotoMatch[] = [];
  const matchedFiles = new Set<File>();

  for (const file of files) {
    const baseName = getBaseName(file.name);
    if (isImageFile(file)) {
      images.set(baseName, file);
    } else if (isVideoFile(file)) {
      videos.set(baseName, file);
    }
  }

  for (const [baseName, imageFile] of images) {
    const videoFile = videos.get(baseName);
    if (!videoFile) {
      continue;
    }
    matches.push({ imageFile, videoFile, baseName });
    matchedFiles.add(imageFile);
    matchedFiles.add(videoFile);
  }

  return {
    matches,
    unmatchedFiles: files.filter((file) => !matchedFiles.has(file)),
  };
}

export async function parseLivePhoto(file: File): Promise<LivePhotoData> {
  const zip = await JSZip.loadAsync(file);
  let imageFile: File | undefined;
  let videoFile: File | undefined;
  let imageName = "";
  let videoName = "";

  for (const [filename, zipEntry] of Object.entries(zip.files)) {
    if (zipEntry.dir) {
      continue;
    }
    const lowerName = filename.toLowerCase();
    const baseName = filename.split("/").pop() || filename;
    if (baseName.startsWith(".") || filename.includes("__MACOSX")) {
      continue;
    }

    if (!imageFile && IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      const blob = await zipEntry.async("blob");
      imageFile = new File([blob], baseName, { type: getMimeType(lowerName) });
      imageName = baseName;
    } else if (!videoFile && VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      const blob = await zipEntry.async("blob");
      videoFile = new File([blob], baseName, { type: getMimeType(lowerName) });
      videoName = baseName;
    }

    if (imageFile && videoFile) {
      break;
    }
  }

  if (!imageFile || !videoFile) {
    throw new Error("无效的实况照片文件：未找到图片或视频");
  }

  return { imageFile, videoFile, imageName, videoName };
}

function getMimeType(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop();
  const mimeTypes: Record<string, string> = {
    heic: "image/heic",
    heif: "image/heif",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    mov: "video/quicktime",
    mp4: "video/mp4",
    m4v: "video/mp4",
  };
  return mimeTypes[ext || ""] || "application/octet-stream";
}

export async function uploadAttachment(file: File, target: LivePhotoUploadTarget): Promise<string> {
  const { data } =
    target === "console"
      ? await consoleApiClient.storage.attachment.uploadAttachmentForConsole({ file })
      : await ucApiClient.storage.attachment.uploadAttachmentForUc({ file });
  const permalink = data.status?.permalink;
  if (!permalink) {
    throw new Error("附件上传成功但未返回访问地址");
  }
  return permalink;
}

export async function transcodeLivePhotoVideo(
  file: File,
  target: LivePhotoUploadTarget
): Promise<File> {
  const formData = new FormData();
  formData.append("file", file);
  const apiGroup =
    target === "console" ? "console.api.moment.halo.run" : "uc.api.moment.halo.run";
  const { data } = await axiosInstance.post(
    `/apis/${apiGroup}/v1alpha1/live-photo/transcode`,
    formData,
    {
      responseType: "blob",
    }
  );
  const baseName = file.name.replace(/\.[^.]+$/, "") || "live-photo";
  return new File([data], `${baseName}-preview.mp4`, { type: "video/mp4" });
}

export function isPreviewableImage(file: File): boolean {
  return isImageFile(file);
}
