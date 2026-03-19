import type { ContentBounds, RescaleResult, PageSize, PageMargins } from "@/types";
import { DEFAULT_MARGINS, PAGE_SIZES } from "@/types";
import { getSourceFile } from "./source-files";
import { renderPageToCanvas } from "./image-utils";

const ANALYSIS_DPI = 300;
const ANALYSIS_SCALE = ANALYSIS_DPI / 72;

export function detectContentBounds(
  imageData: ImageData,
  threshold: number = 240,
  edgeMargin: number = 5
): ContentBounds | null {
  const { data, width, height } = imageData;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let y = edgeMargin; y < height - edgeMargin; y++) {
    for (let x = edgeMargin; x < width - edgeMargin; x++) {
      const i = (y * width + x) * 4;
      const gray =
        0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const alpha = data[i + 3];
      if (gray < threshold && alpha > 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // No content found (blank page)
  if (maxX < minX || maxY < minY) {
    return null;
  }

  return {
    left: minX,
    top: minY,
    right: maxX + 1,
    bottom: maxY + 1,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function calculateRescaleResult(
  bounds: ContentBounds,
  sourcePageWidth: number,
  sourcePageHeight: number,
  targetSize: PageSize = PAGE_SIZES.Letter,
  margins: PageMargins = DEFAULT_MARGINS,
  padding: number = 0.02
): RescaleResult {
  // Add padding (percentage of content dimensions)
  const paddedBounds: ContentBounds = {
    left: Math.max(0, bounds.left - bounds.width * padding),
    top: Math.max(0, bounds.top - bounds.height * padding),
    right: bounds.right + bounds.width * padding,
    bottom: bounds.bottom + bounds.height * padding,
    width: bounds.width * (1 + 2 * padding),
    height: bounds.height * (1 + 2 * padding),
  };

  // Convert pixel bounds to PDF points
  const contentWidthPt = paddedBounds.width / ANALYSIS_SCALE;
  const contentHeightPt = paddedBounds.height / ANALYSIS_SCALE;

  // Available area on target page
  const availWidth = targetSize.width - margins.left - margins.right;
  const availHeight = targetSize.height - margins.top - margins.bottom;

  // Scale to fit (maintain aspect ratio)
  const scaleX = availWidth / contentWidthPt;
  const scaleY = availHeight / contentHeightPt;
  const scaleFactor = Math.min(scaleX, scaleY);

  return {
    contentBounds: paddedBounds,
    analysisScale: ANALYSIS_SCALE,
    scaleFactor,
    targetPageSize: targetSize,
    margins,
  };
}

export async function analyzePageContent(
  sourceFileId: string,
  pageIndex: number,
  threshold: number = 240
): Promise<{
  bounds: ContentBounds | null;
  canvas: HTMLCanvasElement;
  imageData: ImageData;
}> {
  const source = getSourceFile(sourceFileId);
  if (!source) throw new Error(`Source file not found: ${sourceFileId}`);

  const canvas = await renderPageToCanvas(
    source.pdfjsDoc,
    pageIndex,
    ANALYSIS_SCALE,
    0
  );

  const ctx = canvas.getContext("2d")!;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const bounds = detectContentBounds(imageData, threshold);

  return { bounds, canvas, imageData };
}

export async function rescalePage(
  sourceFileId: string,
  pageIndex: number,
  targetSize: PageSize = PAGE_SIZES.Letter,
  margins: PageMargins = DEFAULT_MARGINS,
  threshold: number = 240
): Promise<RescaleResult | null> {
  const source = getSourceFile(sourceFileId);
  if (!source) throw new Error(`Source file not found: ${sourceFileId}`);

  const { bounds } = await analyzePageContent(sourceFileId, pageIndex, threshold);
  if (!bounds) return null; // blank page

  const sourcePage = source.pdfLibDoc.getPage(pageIndex);
  const { width: srcW, height: srcH } = sourcePage.getSize();

  return calculateRescaleResult(bounds, srcW, srcH, targetSize, margins);
}
