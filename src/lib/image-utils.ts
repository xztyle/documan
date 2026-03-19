import type { PDFDocumentProxy } from "pdfjs-dist";

export async function renderPageToCanvas(
  pdfjsDoc: PDFDocumentProxy,
  pageIndex: number,
  scale: number,
  rotation: number = 0
): Promise<HTMLCanvasElement> {
  const page = await pdfjsDoc.getPage(pageIndex + 1); // pdfjs is 1-based
  const viewport = page.getViewport({ scale, rotation });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}

export async function renderPageToDataUrl(
  pdfjsDoc: PDFDocumentProxy,
  pageIndex: number,
  scale: number,
  rotation: number = 0
): Promise<string> {
  const canvas = await renderPageToCanvas(pdfjsDoc, pageIndex, scale, rotation);
  return canvas.toDataURL("image/png");
}

// Thumbnail cache: keyed by `${sourceFileId}-${pageIndex}-${rotation}`
const thumbnailCache = new Map<string, string>();
let cacheVersion = 0;
const listeners = new Set<() => void>();

export function getThumbnailCacheKey(
  sourceFileId: string,
  pageIndex: number,
  rotation: number
): string {
  return `${sourceFileId}-${pageIndex}-${rotation}`;
}

export function getCachedThumbnail(key: string): string | undefined {
  return thumbnailCache.get(key);
}

export function setCachedThumbnail(key: string, dataUrl: string) {
  thumbnailCache.set(key, dataUrl);
  cacheVersion++;
  listeners.forEach((l) => l());
}

export function subscribeThumbnailCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getThumbnailCacheVersion(): number {
  return cacheVersion;
}
