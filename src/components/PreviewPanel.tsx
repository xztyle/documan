"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { useDocumentStore } from "@/lib/store";
import { getSourceFile } from "@/lib/source-files";
import { renderPageToCanvas } from "@/lib/image-utils";
import type { RescaleResult } from "@/types";

export function PreviewPanel() {
  const pages = useDocumentStore((s) => s.pages);
  const selectedPageIds = useDocumentStore((s) => s.selectedPageIds);
  const zoom = useDocumentStore((s) => s.zoom);
  const setZoom = useDocumentStore((s) => s.setZoom);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [rendering, setRendering] = useState(false);

  // Find the first selected page (or the first visible page)
  const visiblePages = pages.filter((p) => !p.deleted);
  const selectedPage =
    visiblePages.find((p) => selectedPageIds.has(p.id)) ?? visiblePages[0];

  // Serialize rescale for dependency tracking
  const rescaleKey = selectedPage?.rescale
    ? JSON.stringify(selectedPage.rescale.contentBounds)
    : null;

  // Render preview of selected page
  useEffect(() => {
    if (!selectedPage || !canvasRef.current) return;

    const source = getSourceFile(selectedPage.sourceFileId);
    if (!source) return;

    let cancelled = false;
    setRendering(true);

    const renderScale = zoom * 1.5;

    renderPageToCanvas(
      source.pdfjsDoc,
      selectedPage.sourcePageIndex,
      renderScale,
      selectedPage.rotation
    )
      .then((rendered) => {
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;

        if (selectedPage.rescale) {
          // Render the rescaled preview: crop + scale to target page
          drawRescaledPreview(canvas, rendered, selectedPage.rescale, renderScale);
        } else {
          // Normal render
          canvas.width = rendered.width;
          canvas.height = rendered.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(rendered, 0, 0);
        }

        setRendering(false);
      })
      .catch(() => {
        setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedPage?.id,
    selectedPage?.sourceFileId,
    selectedPage?.sourcePageIndex,
    selectedPage?.rotation,
    rescaleKey,
    zoom,
  ]);

  // Handle scroll-to-zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom(zoom + delta);
      }
    },
    [zoom, setZoom]
  );

  if (!selectedPage) {
    return (
      <div className="flex-1 flex items-center justify-center bg-bg-primary">
        <div className="text-center text-text-muted">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            className="w-16 h-16 mx-auto mb-4 opacity-30"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14,2 14,8 20,8" />
            <line x1="12" y1="11" x2="12" y2="17" />
            <line x1="9" y1="14" x2="15" y2="14" />
          </svg>
          <p className="text-lg mb-1">No pages loaded</p>
          <p className="text-sm">
            Drop PDF files here or click &quot;Add Files&quot; to get started
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto bg-bg-primary flex items-start justify-center p-8"
      onWheel={handleWheel}
    >
      <div className="relative shadow-2xl">
        {rendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-bg-primary/50 z-10">
            <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="max-w-full block"
          style={{
            imageRendering: zoom > 2 ? "pixelated" : "auto",
          }}
        />
        {selectedPage.rescale && (
          <div className="absolute top-2 left-2 bg-accent/80 text-white text-[10px] font-medium px-2 py-0.5 rounded">
            Rescaled
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Draws a preview of what the rescaled page will look like:
 * - White target-sized canvas
 * - Content region cropped from source, scaled up, centered with margins
 */
function drawRescaledPreview(
  outputCanvas: HTMLCanvasElement,
  sourceCanvas: HTMLCanvasElement,
  rescale: RescaleResult,
  renderScale: number
) {
  const { contentBounds, analysisScale, scaleFactor, targetPageSize, margins } =
    rescale;

  // The sourceCanvas was rendered at `renderScale` (zoom * 1.5).
  // The contentBounds are in analysis-pixel space (at analysisScale = 300/72).
  // We need to convert contentBounds from analysis space to sourceCanvas space.
  const boundsToRenderRatio = renderScale / analysisScale;

  // Content region in the rendered canvas coordinates
  const srcX = contentBounds.left * boundsToRenderRatio;
  const srcY = contentBounds.top * boundsToRenderRatio;
  const srcW = contentBounds.width * boundsToRenderRatio;
  const srcH = contentBounds.height * boundsToRenderRatio;

  // Target page in rendered pixel space
  // We'll display the target page at the same renderScale
  const targetW = targetPageSize.width * renderScale;
  const targetH = targetPageSize.height * renderScale;

  // Margins in rendered pixel space
  const mLeft = margins.left * renderScale;
  const mRight = margins.right * renderScale;
  const mTop = margins.top * renderScale;
  const mBottom = margins.bottom * renderScale;

  // Available area for content
  const availW = targetW - mLeft - mRight;
  const availH = targetH - mTop - mBottom;

  // Scale the content to fit the available area (same logic as calculateRescaleResult)
  const contentPtW = contentBounds.width / analysisScale;
  const contentPtH = contentBounds.height / analysisScale;
  const fitScaleX = (targetPageSize.width - margins.left - margins.right) / contentPtW;
  const fitScaleY = (targetPageSize.height - margins.top - margins.bottom) / contentPtH;
  const fitScale = Math.min(fitScaleX, fitScaleY);

  // Destination dimensions: content scaled to fit
  const dstW = srcW * (fitScale * analysisScale / renderScale);
  const dstH = srcH * (fitScale * analysisScale / renderScale);

  // Center in available area
  const dstX = mLeft + (availW - dstW) / 2;
  const dstY = mTop + (availH - dstH) / 2;

  // Set up the output canvas at target page size
  outputCanvas.width = targetW;
  outputCanvas.height = targetH;
  const ctx = outputCanvas.getContext("2d")!;

  // White background (paper)
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);

  // Draw the cropped+scaled content
  ctx.drawImage(
    sourceCanvas,
    srcX,
    srcY,
    srcW,
    srcH, // source region
    dstX,
    dstY,
    dstW,
    dstH // destination region
  );
}
