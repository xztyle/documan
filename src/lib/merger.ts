import { PDFDocument, degrees } from "pdf-lib";
import type { PageDescriptor } from "@/types";
import { getSourceFile } from "./source-files";

export async function exportDocument(
  pages: PageDescriptor[],
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const outputDoc = await PDFDocument.create();
  const visiblePages = pages.filter((p) => !p.deleted);

  for (let i = 0; i < visiblePages.length; i++) {
    const page = visiblePages[i];
    const source = getSourceFile(page.sourceFileId);
    if (!source) continue;

    if (page.rescale) {
      await applyRescaledPage(outputDoc, source.pdfLibDoc, page);
    } else {
      const [copiedPage] = await outputDoc.copyPages(source.pdfLibDoc, [
        page.sourcePageIndex,
      ]);

      if (page.rotation !== 0) {
        copiedPage.setRotation(degrees(page.rotation));
      }

      if (page.crop) {
        const { width, height } = copiedPage.getSize();
        const cropLeft = page.crop.left * width;
        const cropBottom = (1 - page.crop.bottom) * height;
        const cropWidth = (page.crop.right - page.crop.left) * width;
        const cropHeight = (page.crop.bottom - page.crop.top) * height;
        copiedPage.setCropBox(cropLeft, cropBottom, cropWidth, cropHeight);
      }

      outputDoc.addPage(copiedPage);
    }

    onProgress?.(i + 1, visiblePages.length);
  }

  return outputDoc.save();
}

async function applyRescaledPage(
  outputDoc: PDFDocument,
  sourceDoc: PDFDocument,
  page: PageDescriptor
) {
  const rescale = page.rescale!;
  const sourcePage = sourceDoc.getPage(page.sourcePageIndex);
  const { width: srcW, height: srcH } = sourcePage.getSize();
  const s = rescale.analysisScale;

  // Convert pixel bounds to PDF points (flip Y axis for PDF coordinate system)
  const clipLeft = rescale.contentBounds.left / s;
  const clipBottom = srcH - rescale.contentBounds.bottom / s;
  const clipRight = rescale.contentBounds.right / s;
  const clipTop = srcH - rescale.contentBounds.top / s;

  // Embed the page clipped to content bounds
  const embeddedPage = await outputDoc.embedPage(sourcePage, {
    left: clipLeft,
    bottom: clipBottom,
    right: clipRight,
    top: clipTop,
  });

  // Create target page
  const { width: tW, height: tH } = rescale.targetPageSize;
  const targetPage = outputDoc.addPage([tW, tH]);

  // Calculate placement: center the scaled content in the available area
  const contentW = clipRight - clipLeft;
  const contentH = clipTop - clipBottom;
  const scaledW = contentW * rescale.scaleFactor;
  const scaledH = contentH * rescale.scaleFactor;
  const availW = tW - rescale.margins.left - rescale.margins.right;
  const availH = tH - rescale.margins.top - rescale.margins.bottom;

  const drawX = rescale.margins.left + (availW - scaledW) / 2;
  const drawY = rescale.margins.bottom + (availH - scaledH) / 2;

  targetPage.drawPage(embeddedPage, {
    x: drawX,
    y: drawY,
    xScale: rescale.scaleFactor,
    yScale: rescale.scaleFactor,
  });
}

export async function splitDocument(
  pages: PageDescriptor[],
  splitAfterPages: number[] // 1-based page numbers
): Promise<Uint8Array[]> {
  const visiblePages = pages.filter((p) => !p.deleted);
  const splitPoints = new Set(splitAfterPages);
  const groups: PageDescriptor[][] = [];
  let currentGroup: PageDescriptor[] = [];

  visiblePages.forEach((page, index) => {
    currentGroup.push(page);
    if (splitPoints.has(index + 1) || index === visiblePages.length - 1) {
      groups.push(currentGroup);
      currentGroup = [];
    }
  });

  const results: Uint8Array[] = [];
  for (const group of groups) {
    const bytes = await exportDocument(group);
    results.push(bytes);
  }
  return results;
}
