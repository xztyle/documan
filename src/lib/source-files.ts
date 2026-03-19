import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFDocument } from "pdf-lib";

export interface LoadedSourceFile {
  id: string;
  name: string;
  data: Uint8Array;
  pdfLibDoc: PDFDocument;
  pdfjsDoc: PDFDocumentProxy;
  pageCount: number;
}

const sourceFiles = new Map<string, LoadedSourceFile>();

export function registerSourceFile(file: LoadedSourceFile) {
  sourceFiles.set(file.id, file);
}

export function getSourceFile(id: string): LoadedSourceFile | undefined {
  return sourceFiles.get(id);
}

export function removeSourceFile(id: string) {
  const file = sourceFiles.get(id);
  if (file) {
    file.pdfjsDoc.destroy();
    sourceFiles.delete(id);
  }
}

export function getAllSourceFiles(): Map<string, LoadedSourceFile> {
  return sourceFiles;
}
