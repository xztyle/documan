"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useDocumentStore } from "@/lib/store";
import { getSourceFile } from "@/lib/source-files";
import { analyzePageContent, calculateRescaleResult } from "@/lib/rescaler";
import { PAGE_SIZES } from "@/types";
import type { ContentBounds, PageSize, PageMargins } from "@/types";

interface RescaleDialogProps {
  open: boolean;
  onClose: () => void;
}

export function RescaleDialog({ open, onClose }: RescaleDialogProps) {
  const pages = useDocumentStore((s) => s.pages);
  const selectedPageIds = useDocumentStore((s) => s.selectedPageIds);
  const setRescale = useDocumentStore((s) => s.setRescale);

  const [targetSizeName, setTargetSizeName] = useState("Letter");
  const [threshold, setThreshold] = useState(240);
  const [marginInches, setMarginInches] = useState(0.5);
  const [detecting, setDetecting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [previewBounds, setPreviewBounds] = useState<ContentBounds | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualBounds, setManualBounds] = useState<ContentBounds | null>(null);

  // For tracking the analysis canvas dimensions (full 300 DPI render)
  const analysisCanvasSizeRef = useRef({ width: 0, height: 0 });
  // The scale from analysis canvas -> preview display
  const previewScaleRef = useRef(1);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const boundsCanvasRef = useRef<HTMLCanvasElement>(null);

  // Manual selection drag state
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  }>({ dragging: false, startX: 0, startY: 0, currentX: 0, currentY: 0 });

  const selectedPages = pages.filter(
    (p) => selectedPageIds.has(p.id) && !p.deleted
  );
  const firstSelected = selectedPages[0];

  const targetSize: PageSize = PAGE_SIZES[targetSizeName] || PAGE_SIZES.Letter;
  const margins: PageMargins = {
    top: marginInches * 72,
    right: marginInches * 72,
    bottom: marginInches * 72,
    left: marginInches * 72,
  };

  // The active bounds: manual overrides auto-detected
  const activeBounds = manualMode && manualBounds ? manualBounds : previewBounds;

  // Draw the bounds overlay (used by both auto and manual modes)
  const drawBoundsOverlay = useCallback(
    (bounds: ContentBounds | null) => {
      const bc = boundsCanvasRef.current;
      const pc = previewCanvasRef.current;
      if (!bc || !pc) return;

      bc.width = pc.width;
      bc.height = pc.height;
      const ctx = bc.getContext("2d")!;
      ctx.clearRect(0, 0, bc.width, bc.height);

      if (!bounds) return;

      const s = previewScaleRef.current;

      // Semi-transparent overlay outside bounds
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(0, 0, bc.width, bc.height);

      // Clear the content area
      const x = bounds.left * s;
      const y = bounds.top * s;
      const w = bounds.width * s;
      const h = bounds.height * s;
      ctx.clearRect(x, y, w, h);

      // Draw border around content
      ctx.strokeStyle = manualMode ? "#f59e0b" : "#3b82f6";
      ctx.lineWidth = 2;
      ctx.setLineDash(manualMode ? [6, 3] : []);
      ctx.strokeRect(x, y, w, h);

      // Draw corner handles in manual mode
      if (manualMode) {
        ctx.fillStyle = "#f59e0b";
        ctx.setLineDash([]);
        const handleSize = 8;
        const corners = [
          [x, y],
          [x + w, y],
          [x, y + h],
          [x + w, y + h],
        ];
        for (const [cx, cy] of corners) {
          ctx.fillRect(
            cx - handleSize / 2,
            cy - handleSize / 2,
            handleSize,
            handleSize
          );
        }
      }
    },
    [manualMode]
  );

  // Detect content automatically
  const detectContent = useCallback(async () => {
    if (!firstSelected) return;
    setDetecting(true);
    setManualBounds(null);
    try {
      const { bounds, canvas } = await analyzePageContent(
        firstSelected.sourceFileId,
        firstSelected.sourcePageIndex,
        threshold
      );

      analysisCanvasSizeRef.current = {
        width: canvas.width,
        height: canvas.height,
      };

      // Draw preview image
      if (previewCanvasRef.current) {
        const pc = previewCanvasRef.current;
        const maxW = 400;
        const scale = maxW / canvas.width;
        previewScaleRef.current = scale;
        pc.width = canvas.width * scale;
        pc.height = canvas.height * scale;
        const ctx = pc.getContext("2d")!;
        ctx.drawImage(canvas, 0, 0, pc.width, pc.height);
      }

      setPreviewBounds(bounds);
      drawBoundsOverlay(bounds);
    } catch (err) {
      console.error("Content detection failed:", err);
    } finally {
      setDetecting(false);
    }
  }, [firstSelected, threshold, drawBoundsOverlay]);

  // Redraw overlay when bounds or mode changes
  useEffect(() => {
    drawBoundsOverlay(activeBounds);
  }, [activeBounds, drawBoundsOverlay]);

  // Auto-detect on open
  useEffect(() => {
    if (open && firstSelected) {
      setManualMode(false);
      setManualBounds(null);
      detectContent();
    }
  }, [open, firstSelected?.id]);

  // --- Manual selection mouse handlers ---

  const getCanvasCoords = (
    e: React.MouseEvent<HTMLCanvasElement>
  ): { x: number; y: number } => {
    const canvas = boundsCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    // Account for CSS scaling (canvas may be displayed at different size than pixel size)
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!manualMode) return;
    const { x, y } = getCanvasCoords(e);
    dragStateRef.current = {
      dragging: true,
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!manualMode || !dragStateRef.current.dragging) return;
    const { x, y } = getCanvasCoords(e);
    dragStateRef.current.currentX = x;
    dragStateRef.current.currentY = y;

    // Draw live rectangle
    const s = previewScaleRef.current;
    const ds = dragStateRef.current;
    const left = Math.min(ds.startX, ds.currentX) / s;
    const top = Math.min(ds.startY, ds.currentY) / s;
    const right = Math.max(ds.startX, ds.currentX) / s;
    const bottom = Math.max(ds.startY, ds.currentY) / s;

    const liveBounds: ContentBounds = {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };

    drawBoundsOverlay(liveBounds);
  };

  const finishSelection = useCallback(() => {
    if (!dragStateRef.current.dragging) return;
    const ds = dragStateRef.current;
    ds.dragging = false;

    const s = previewScaleRef.current;
    const canvas = boundsCanvasRef.current;
    const canvasW = canvas ? canvas.width : Infinity;
    const canvasH = canvas ? canvas.height : Infinity;

    // Clamp to canvas bounds so edge selections work
    const rawLeft = Math.min(ds.startX, ds.currentX);
    const rawTop = Math.min(ds.startY, ds.currentY);
    const rawRight = Math.max(ds.startX, ds.currentX);
    const rawBottom = Math.max(ds.startY, ds.currentY);

    const left = Math.max(0, rawLeft) / s;
    const top = Math.max(0, rawTop) / s;
    const right = Math.min(canvasW, rawRight) / s;
    const bottom = Math.min(canvasH, rawBottom) / s;
    const width = right - left;
    const height = bottom - top;

    if (width < 10 || height < 10) return;

    const bounds: ContentBounds = { left, top, right, bottom, width, height };
    setManualBounds(bounds);
    drawBoundsOverlay(bounds);
  }, [drawBoundsOverlay]);

  // Listen for mouseup on window so dragging beyond the canvas edge still finishes
  useEffect(() => {
    const handleWindowMouseUp = () => {
      if (manualMode && dragStateRef.current.dragging) {
        finishSelection();
      }
    };
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => window.removeEventListener("mouseup", handleWindowMouseUp);
  }, [manualMode, finishSelection]);

  const allVisiblePages = pages.filter((p) => !p.deleted);

  // Apply rescale to a given set of pages
  const applyRescaleToPages = async (targetPages: typeof selectedPages) => {
    setApplying(true);
    setProgress({ current: 0, total: targetPages.length });

    if (!activeBounds) return;

    try {
      for (let i = 0; i < targetPages.length; i++) {
        const page = targetPages[i];
        const source = getSourceFile(page.sourceFileId);
        if (!source) continue;

        let pageBounds: ContentBounds;

        if (manualMode && manualBounds) {
          pageBounds = manualBounds;
        } else {
          const { bounds } = await analyzePageContent(
            page.sourceFileId,
            page.sourcePageIndex,
            threshold
          );
          if (!bounds) {
            setProgress({ current: i + 1, total: targetPages.length });
            continue;
          }
          pageBounds = bounds;
        }

        const sourcePage = source.pdfLibDoc.getPage(page.sourcePageIndex);
        const { width, height } = sourcePage.getSize();
        const result = calculateRescaleResult(
          pageBounds,
          width,
          height,
          targetSize,
          margins,
          manualMode ? 0 : 0.02
        );
        setRescale(page.id, result);

        setProgress({ current: i + 1, total: targetPages.length });
      }
    } catch (err) {
      console.error("Rescale failed:", err);
    } finally {
      setApplying(false);
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-bg-surface rounded-xl shadow-2xl w-[740px] max-h-[85vh] overflow-hidden flex flex-col border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-base font-semibold">Fit-to-Page / Rescale</h2>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary p-1"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex gap-5">
            {/* Preview */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">
                  {manualMode ? "Draw Selection" : "Content Detection Preview"}
                </h3>
                {manualMode && (
                  <span className="text-[10px] text-amber-400">
                    Click and drag to select content area
                  </span>
                )}
              </div>
              <div
                className={`relative bg-bg-primary rounded-lg overflow-hidden border ${
                  manualMode ? "border-amber-500/50" : "border-border"
                }`}
              >
                <canvas ref={previewCanvasRef} className="w-full block" />
                <canvas
                  ref={boundsCanvasRef}
                  className="absolute inset-0 w-full h-full"
                  style={{ cursor: manualMode ? "crosshair" : "default" }}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                />
                {detecting && (
                  <div className="absolute inset-0 flex items-center justify-center bg-bg-primary/70">
                    <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
                {!detecting && !activeBounds && firstSelected && !manualMode && (
                  <div className="absolute inset-0 flex items-center justify-center text-text-muted text-sm">
                    No content detected - try Manual Select
                  </div>
                )}
              </div>
            </div>

            {/* Settings */}
            <div className="w-52 space-y-3">
              {/* Mode toggle */}
              <div className="flex rounded-lg overflow-hidden border border-border">
                <button
                  onClick={() => {
                    setManualMode(false);
                    setManualBounds(null);
                  }}
                  className={`flex-1 px-2 py-1.5 text-xs font-medium transition-colors ${
                    !manualMode
                      ? "bg-accent text-white"
                      : "bg-bg-primary text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Auto Detect
                </button>
                <button
                  onClick={() => setManualMode(true)}
                  className={`flex-1 px-2 py-1.5 text-xs font-medium transition-colors ${
                    manualMode
                      ? "bg-amber-500 text-white"
                      : "bg-bg-primary text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Manual Select
                </button>
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted block mb-1">
                  Target Page Size
                </label>
                <select
                  value={targetSizeName}
                  onChange={(e) => setTargetSizeName(e.target.value)}
                  className="w-full bg-bg-primary border border-border rounded-md px-2 py-1.5 text-sm text-text-primary"
                >
                  {Object.keys(PAGE_SIZES).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-text-muted block mb-1">
                  Margins (inches)
                </label>
                <input
                  type="number"
                  value={marginInches}
                  onChange={(e) =>
                    setMarginInches(parseFloat(e.target.value) || 0)
                  }
                  step={0.25}
                  min={0}
                  max={2}
                  className="w-full bg-bg-primary border border-border rounded-md px-2 py-1.5 text-sm text-text-primary"
                />
              </div>

              {/* Auto-detect settings (only shown in auto mode) */}
              {!manualMode && (
                <>
                  <div>
                    <label className="text-xs font-medium text-text-muted block mb-1">
                      Whitespace Threshold ({threshold})
                    </label>
                    <input
                      type="range"
                      value={threshold}
                      onChange={(e) => {
                        setThreshold(parseInt(e.target.value));
                      }}
                      onMouseUp={() => detectContent()}
                      min={180}
                      max={255}
                      className="w-full accent-accent"
                    />
                    <div className="flex justify-between text-[10px] text-text-muted">
                      <span>Darker</span>
                      <span>Lighter</span>
                    </div>
                  </div>

                  <button
                    onClick={detectContent}
                    disabled={detecting}
                    className="w-full bg-bg-hover text-text-primary rounded-md px-3 py-1.5 text-sm hover:bg-border transition-colors disabled:opacity-50"
                  >
                    Re-detect Content
                  </button>
                </>
              )}

              {/* Manual mode instructions */}
              {manualMode && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-2.5 text-xs text-amber-200 space-y-1">
                  <p className="font-medium">Manual Selection</p>
                  <p className="text-amber-300/80">
                    Click and drag on the preview to draw a rectangle around the
                    content you want to fit to the page.
                  </p>
                  {manualBounds && (
                    <p className="text-amber-400 mt-1">
                      Selection: {Math.round(manualBounds.width)} x{" "}
                      {Math.round(manualBounds.height)} px
                    </p>
                  )}
                </div>
              )}

              {manualMode && manualBounds && (
                <button
                  onClick={() => {
                    setManualBounds(null);
                    drawBoundsOverlay(null);
                  }}
                  className="w-full bg-bg-hover text-text-primary rounded-md px-3 py-1.5 text-sm hover:bg-border transition-colors"
                >
                  Clear Selection
                </button>
              )}

              <div className="text-xs text-text-muted pt-1 border-t border-border">
                Applying to {selectedPages.length} page
                {selectedPages.length !== 1 ? "s" : ""}
                {manualMode && selectedPages.length > 1 && (
                  <span className="block text-amber-400/70 mt-0.5">
                    Same selection applied to all pages
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-bg-secondary">
          {applying && (
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
              Processing {progress.current}/{progress.total}...
            </div>
          )}
          {!applying && <div />}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => applyRescaleToPages(selectedPages)}
              disabled={applying || !activeBounds}
              className="px-4 py-1.5 text-sm bg-accent text-white rounded-md hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              Apply ({selectedPages.length})
            </button>
            {allVisiblePages.length > selectedPages.length && (
              <button
                onClick={() => applyRescaleToPages(allVisiblePages)}
                disabled={applying || !activeBounds}
                className="px-4 py-1.5 text-sm bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                Apply to All ({allVisiblePages.length})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
