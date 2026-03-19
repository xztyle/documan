import type * as PdfjsLib from "pdfjs-dist";

let pdfjsLib: typeof PdfjsLib | null = null;
let initPromise: Promise<typeof PdfjsLib> | null = null;

export async function getPdfjs(): Promise<typeof PdfjsLib> {
  if (pdfjsLib) return pdfjsLib;
  if (initPromise) return initPromise;

  initPromise = import("pdfjs-dist").then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    pdfjsLib = lib;
    return lib;
  });

  return initPromise;
}
