export interface CropBox {
  left: number;   // 0-1 fraction from left
  top: number;    // 0-1 fraction from top
  right: number;  // 0-1 fraction from left (right edge)
  bottom: number; // 0-1 fraction from top (bottom edge)
}

export interface ContentBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface RescaleResult {
  contentBounds: ContentBounds;
  analysisScale: number;
  scaleFactor: number;
  targetPageSize: PageSize;
  margins: PageMargins;
}

export interface PageSize {
  width: number;  // PDF points (72 per inch)
  height: number;
}

export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageDescriptor {
  id: string;
  sourceFileId: string;
  sourcePageIndex: number;
  rotation: 0 | 90 | 180 | 270;
  crop?: CropBox;
  rescale?: RescaleResult;
  deleted: boolean;
}

export interface SourceFile {
  id: string;
  name: string;
  data: Uint8Array;
  pageCount: number;
}

export const PAGE_SIZES: Record<string, PageSize> = {
  Letter: { width: 612, height: 792 },
  A4: { width: 595.28, height: 841.89 },
  Legal: { width: 612, height: 1008 },
};

export const DEFAULT_MARGINS: PageMargins = {
  top: 36,    // 0.5 inch
  right: 36,
  bottom: 36,
  left: 36,
};
