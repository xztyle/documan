import type { PageDescriptor, PageSize } from "@/types";
import { PDFDocument, degrees } from "pdf-lib";
import { getSourceFile } from "./source-files";

export function rotatePages(
  pages: PageDescriptor[],
  ids: Set<string>,
  direction: "cw" | "ccw"
): PageDescriptor[] {
  const delta = direction === "cw" ? 90 : -90;
  return pages.map((p) => {
    if (!ids.has(p.id)) return p;
    const newRotation = (((p.rotation + delta) % 360) + 360) % 360;
    return { ...p, rotation: newRotation as 0 | 90 | 180 | 270 };
  });
}

export function deletePages(
  pages: PageDescriptor[],
  ids: Set<string>
): PageDescriptor[] {
  return pages.map((p) => (ids.has(p.id) ? { ...p, deleted: true } : p));
}

export function undeletePages(
  pages: PageDescriptor[],
  ids: Set<string>
): PageDescriptor[] {
  return pages.map((p) => (ids.has(p.id) ? { ...p, deleted: false } : p));
}

export async function convertPageSize(
  pages: PageDescriptor[],
  targetSize: PageSize,
  mode: "scale" | "center"
): Promise<Uint8Array> {
  const outputDoc = await PDFDocument.create();
  const visiblePages = pages.filter((p) => !p.deleted);

  for (const page of visiblePages) {
    const source = getSourceFile(page.sourceFileId);
    if (!source) continue;

    const sourcePage = source.pdfLibDoc.getPage(page.sourcePageIndex);
    const { width: srcW, height: srcH } = sourcePage.getSize();

    if (mode === "scale") {
      const scaleX = targetSize.width / srcW;
      const scaleY = targetSize.height / srcH;
      const scale = Math.min(scaleX, scaleY);

      const embeddedPage = await outputDoc.embedPage(sourcePage);
      const newPage = outputDoc.addPage([targetSize.width, targetSize.height]);
      const scaledW = srcW * scale;
      const scaledH = srcH * scale;
      const x = (targetSize.width - scaledW) / 2;
      const y = (targetSize.height - scaledH) / 2;

      newPage.drawPage(embeddedPage, {
        x,
        y,
        xScale: scale,
        yScale: scale,
      });
    } else {
      // Center mode: place content at center without scaling
      const embeddedPage = await outputDoc.embedPage(sourcePage);
      const newPage = outputDoc.addPage([targetSize.width, targetSize.height]);
      const x = (targetSize.width - srcW) / 2;
      const y = (targetSize.height - srcH) / 2;

      newPage.drawPage(embeddedPage, { x, y });
    }

    if (page.rotation !== 0) {
      const lastPage = outputDoc.getPage(outputDoc.getPageCount() - 1);
      lastPage.setRotation(degrees(page.rotation));
    }
  }

  return outputDoc.save();
}
