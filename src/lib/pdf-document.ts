import { PDFDocument } from "pdf-lib";
import { getPdfjs } from "./pdfjs-setup";
import { nanoid } from "nanoid";
import type { PageDescriptor } from "@/types";
import { registerSourceFile, type LoadedSourceFile } from "./source-files";

export async function loadPdfFile(file: File): Promise<{
  sourceFile: LoadedSourceFile;
  pages: PageDescriptor[];
}> {
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);

  const pdfLibDoc = await PDFDocument.load(data, { ignoreEncryption: true });
  const pdfjs = await getPdfjs();
  const pdfjsDoc = await pdfjs.getDocument({ data: data.slice() }).promise;

  const sourceFileId = nanoid();
  const pageCount = pdfLibDoc.getPageCount();

  const pages: PageDescriptor[] = Array.from({ length: pageCount }, (_, i) => ({
    id: nanoid(),
    sourceFileId,
    sourcePageIndex: i,
    rotation: 0,
    deleted: false,
  }));

  const sourceFile: LoadedSourceFile = {
    id: sourceFileId,
    name: file.name,
    data,
    pdfLibDoc,
    pdfjsDoc,
    pageCount,
  };

  registerSourceFile(sourceFile);

  return { sourceFile, pages };
}

export async function loadImageFile(file: File): Promise<{
  sourceFile: LoadedSourceFile;
  pages: PageDescriptor[];
}> {
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);

  const pdfDoc = await PDFDocument.create();
  let image;

  if (file.type === "image/png") {
    image = await pdfDoc.embedPng(data);
  } else if (file.type === "image/jpeg" || file.type === "image/jpg") {
    image = await pdfDoc.embedJpg(data);
  } else {
    throw new Error(`Unsupported image type: ${file.type}`);
  }

  const page = pdfDoc.addPage([image.width, image.height]);
  page.drawImage(image, {
    x: 0,
    y: 0,
    width: image.width,
    height: image.height,
  });

  const pdfBytes = await pdfDoc.save();
  const pdfData = new Uint8Array(pdfBytes);

  const pdfLibDoc = await PDFDocument.load(pdfData);
  const pdfjs = await getPdfjs();
  const pdfjsDoc = await pdfjs.getDocument({ data: pdfData.slice() }).promise;

  const sourceFileId = nanoid();

  const pages: PageDescriptor[] = [
    {
      id: nanoid(),
      sourceFileId,
      sourcePageIndex: 0,
      rotation: 0,
      deleted: false,
    },
  ];

  const sourceFile: LoadedSourceFile = {
    id: sourceFileId,
    name: file.name,
    data: pdfData,
    pdfLibDoc,
    pdfjsDoc,
    pageCount: 1,
  };

  registerSourceFile(sourceFile);

  return { sourceFile, pages };
}

export async function loadFile(file: File) {
  if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
    return loadPdfFile(file);
  }
  if (
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|tiff?)$/i.test(file.name)
  ) {
    return loadImageFile(file);
  }
  throw new Error(`Unsupported file type: ${file.type || file.name}`);
}
