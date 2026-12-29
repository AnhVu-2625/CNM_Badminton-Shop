const VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);
const VIDEO_EXTENSION = /\.(?:mp4|webm|mov)(?:[?#].*)?$/i;
const PRODUCT_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const REVIEW_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const PRODUCT_IMAGE_EXTENSION = /\.(?:jpe?g|png|webp|gif)$/i;
const REVIEW_IMAGE_EXTENSION = /\.(?:jpe?g|png|webp)$/i;

export function isVideoMedia(source: string): boolean {
  return /^data:video\//i.test(source) || VIDEO_EXTENSION.test(source);
}

export function isPreviewableMedia(source: string): boolean {
  return /^(?:https?:\/\/|\/|data:(?:image|video)\/|blob:)/i.test(source);
}

export function isVideoFile(file: Pick<File, "name" | "type">): boolean {
  return VIDEO_MIME_TYPES.has(file.type.toLowerCase()) || VIDEO_EXTENSION.test(file.name);
}

export function isSupportedStoreMedia(file: Pick<File, "name" | "type">): boolean {
  return PRODUCT_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) ||
    PRODUCT_IMAGE_EXTENSION.test(file.name) || isVideoFile(file);
}

export function isSupportedReviewMedia(file: Pick<File, "name" | "type">): boolean {
  return REVIEW_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) ||
    REVIEW_IMAGE_EXTENSION.test(file.name) || isVideoFile(file);
}
