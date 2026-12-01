import { createId } from "./id";
import type { AttachedImage } from "../types/studio";

export const MAX_IMAGE_COUNT = 3;
export const MAX_IMAGE_TOTAL_BYTES = 2 * 1024 * 1024;

const supportedTypes = new Set<AttachedImage["mimeType"]>([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

export function validateImageFiles(files: File[], existing: AttachedImage[]): string | undefined {
  if (files.length + existing.length > MAX_IMAGE_COUNT) {
    return "最多上传 " + MAX_IMAGE_COUNT + " 张图片。";
  }
  if (files.some((file) => !supportedTypes.has(file.type as AttachedImage["mimeType"]))) {
    return "仅支持 PNG、JPEG、GIF 和 WebP 图片。";
  }
  const total = files.reduce((size, file) => size + file.size, 0)
    + existing.reduce((size, image) => size + image.size, 0);
  if (total > MAX_IMAGE_TOTAL_BYTES) {
    return "图片合计不能超过 2 MB，请压缩后重试。";
  }
  return undefined;
}

export function readImageFile(file: File): Promise<AttachedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string" || !reader.result.startsWith("data:image/")) {
        reject(new Error("图片读取失败，请重试。"));
        return;
      }
      resolve({
        id: createId("image"),
        name: file.name,
        mimeType: file.type as AttachedImage["mimeType"],
        size: file.size,
        dataUrl: reader.result,
      });
    };
    reader.onerror = () => reject(new Error("图片读取失败，请重试。"));
    reader.readAsDataURL(file);
  });
}
