import heic2any from "heic2any";
import JSZip from "jszip";

export interface LivePhotoData {
  imageFile: File;
  videoFile: File;
  imageName: string;
  videoName: string;
}

/**
 * 检查文件是否为 HEIC/HEIF 格式
 */
export function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".heic") || name.endsWith(".heif") || file.type === "image/heic" || file.type === "image/heif";
}

/**
 * 将 HEIC 文件转换为 JPEG
 */
export async function convertHeicToJpeg(file: File): Promise<File> {
  if (!isHeicFile(file)) {
    return file;
  }

  try {
    const convertedBlob = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.92,
    });

    const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
    const baseName = file.name.replace(/\.(heic|heif)$/i, "");
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch (error) {
    console.error("HEIC 转换失败:", error);
    throw new Error("HEIC 图片转换失败，请尝试使用 JPG/PNG 格式");
  }
}

export interface LivePhotoMatch {
  imageFile: File;
  videoFile: File;
  baseName: string;
}

const IMAGE_EXTENSIONS = [".heic", ".heif", ".jpg", ".jpeg", ".png"];
const VIDEO_EXTENSIONS = [".mov", ".mp4"];

/**
 * 检查文件是否为 .livp 格式
 */
export function isLivePhotoFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".livp");
}

/**
 * 获取文件的基础名称（不含扩展名）
 */
function getBaseName(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  return lastDot > 0 ? filename.substring(0, lastDot) : filename;
}

/**
 * 检查文件是否为图片
 */
function isImageFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * 检查文件是否为视频
 */
function isVideoFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * 从多个文件中检测 Live Photo 配对
 * 返回匹配的 Live Photo 对和未匹配的文件
 */
export function detectLivePhotoMatches(files: File[]): {
  matches: LivePhotoMatch[];
  unmatchedFiles: File[];
} {
  const images: Map<string, File> = new Map();
  const videos: Map<string, File> = new Map();
  const matches: LivePhotoMatch[] = [];
  const matchedFiles = new Set<File>();

  // 分类文件
  for (const file of files) {
    const baseName = getBaseName(file.name).toUpperCase();
    if (isImageFile(file)) {
      images.set(baseName, file);
    } else if (isVideoFile(file)) {
      videos.set(baseName, file);
    }
  }

  // 查找匹配
  for (const [baseName, imageFile] of images) {
    const videoFile = videos.get(baseName);
    if (videoFile) {
      matches.push({
        imageFile,
        videoFile,
        baseName,
      });
      matchedFiles.add(imageFile);
      matchedFiles.add(videoFile);
    }
  }

  // 未匹配的文件
  const unmatchedFiles = files.filter((f) => !matchedFiles.has(f));

  return { matches, unmatchedFiles };
}

/**
 * 解析 .livp 文件，提取图片和视频
 */
export async function parseLivePhoto(file: File): Promise<LivePhotoData> {
  const zip = await JSZip.loadAsync(file);

  let imageFile: File | null = null;
  let videoFile: File | null = null;
  let imageName = "";
  let videoName = "";

  for (const [filename, zipEntry] of Object.entries(zip.files)) {
    if (zipEntry.dir) continue;

    const lowerName = filename.toLowerCase();
    const baseName = filename.split("/").pop() || filename;

    // 跳过隐藏文件和 macOS 元数据
    if (baseName.startsWith(".") || filename.includes("__MACOSX")) {
      continue;
    }

    const isImage = IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const isVideo = VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

    if (isImage && !imageFile) {
      const blob = await zipEntry.async("blob");
      const mimeType = getMimeType(lowerName);
      imageFile = new File([blob], baseName, { type: mimeType });
      imageName = baseName;
    } else if (isVideo && !videoFile) {
      const blob = await zipEntry.async("blob");
      const mimeType = getMimeType(lowerName);
      videoFile = new File([blob], baseName, { type: mimeType });
      videoName = baseName;
    }

    if (imageFile && videoFile) break;
  }

  if (!imageFile || !videoFile) {
    throw new Error("无效的实况照片文件：未找到图片或视频");
  }

  return {
    imageFile,
    videoFile,
    imageName,
    videoName,
  };
}

function getMimeType(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop();
  const mimeTypes: Record<string, string> = {
    heic: "image/heic",
    heif: "image/heif",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    mov: "video/quicktime",
    mp4: "video/mp4",
  };
  return mimeTypes[ext || ""] || "application/octet-stream";
}

/**
 * 计算两个 ImageData 的相似度（0-1，1 为完全相同）
 */
function calculateSimilarity(data1: ImageData, data2: ImageData): number {
  const pixels1 = data1.data;
  const pixels2 = data2.data;
  const len = Math.min(pixels1.length, pixels2.length);

  let diff = 0;
  // 每4个值为一个像素 (R, G, B, A)，跳过 alpha
  for (let i = 0; i < len; i += 4) {
    diff += Math.abs(pixels1[i] - pixels2[i]); // R
    diff += Math.abs(pixels1[i + 1] - pixels2[i + 1]); // G
    diff += Math.abs(pixels1[i + 2] - pixels2[i + 2]); // B
  }

  const maxDiff = (len / 4) * 3 * 255;
  return 1 - diff / maxDiff;
}

/**
 * 从视频中提取指定时间的帧
 */
function extractFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  time: number
): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
      } catch (e) {
        reject(e);
      }
    };
    video.addEventListener("seeked", onSeeked);
    video.currentTime = time;
  });
}

/**
 * 从视频 URL 中找到与图片最匹配的帧时间戳
 * @param imageUrl 静态图片 URL
 * @param videoUrl 视频 URL
 * @param sampleInterval 采样间隔（秒），默认 0.1
 * @returns 最匹配帧的时间戳（秒）
 */
export async function findStillImageTime(
  imageUrl: string,
  videoUrl: string,
  sampleInterval = 0.1
): Promise<number> {
  // 缩小尺寸以提高性能
  const SAMPLE_SIZE = 64;

  // 加载图片
  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = imageUrl;
  });

  // 创建 canvas 并绘制静态图
  const imgCanvas = document.createElement("canvas");
  imgCanvas.width = SAMPLE_SIZE;
  imgCanvas.height = SAMPLE_SIZE;
  const imgCtx = imgCanvas.getContext("2d")!;
  imgCtx.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const imgData = imgCtx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  // 创建视频元素
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.preload = "auto";

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = reject;
    video.src = videoUrl;
  });

  // 等待视频可以播放
  await new Promise<void>((resolve) => {
    if (video.readyState >= 2) {
      resolve();
    } else {
      video.oncanplay = () => resolve();
    }
  });

  const duration = video.duration;
  const videoCanvas = document.createElement("canvas");
  videoCanvas.width = SAMPLE_SIZE;
  videoCanvas.height = SAMPLE_SIZE;
  const videoCtx = videoCanvas.getContext("2d")!;

  let bestTime = duration; // 默认最后一帧
  let bestSimilarity = 0;

  // 从视频中采样帧并比较
  for (let t = 0; t <= duration; t += sampleInterval) {
    try {
      const frameData = await extractFrame(video, videoCanvas, videoCtx, t);
      const similarity = calculateSimilarity(imgData, frameData);

      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestTime = t;
      }
    } catch {
      // 忽略无法提取的帧
    }
  }

  // 清理
  video.src = "";
  video.load();

  return bestTime;
}
