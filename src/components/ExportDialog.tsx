"use client";

import { useState } from "react";
import { useDocumentStore } from "@/lib/store";
import { exportDocument } from "@/lib/merger";

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const pages = useDocumentStore((s) => s.pages);
  const [filename, setFilename] = useState("merged.pdf");
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const visiblePages = pages.filter((p) => !p.deleted);

  const handleExport = async () => {
    setExporting(true);
    try {
      const bytes = await exportDocument(visiblePages, (current, total) => {
        setProgress({ current, total });
      });

      const blob = new Blob([bytes as unknown as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      console.error("Export failed:", err);
      alert("Export failed. Check the console for details.");
    } finally {
      setExporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-bg-surface rounded-xl shadow-2xl w-[400px] border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-base font-semibold">Export PDF</h2>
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
        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-text-muted block mb-1">
              Filename
            </label>
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full bg-bg-primary border border-border rounded-md px-3 py-2 text-sm text-text-primary"
            />
          </div>

          <div className="text-sm text-text-secondary">
            {visiblePages.length} page{visiblePages.length !== 1 ? "s" : ""} will
            be exported
            {visiblePages.some((p) => p.rescale) && (
              <span className="block text-accent text-xs mt-1">
                {visiblePages.filter((p) => p.rescale).length} page(s) will be
                rescaled
              </span>
            )}
          </div>

          {exporting && (
            <div className="space-y-2">
              <div className="w-full bg-bg-primary rounded-full h-2">
                <div
                  className="bg-accent h-2 rounded-full transition-all"
                  style={{
                    width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%`,
                  }}
                />
              </div>
              <p className="text-xs text-text-muted text-center">
                Processing page {progress.current} of {progress.total}...
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={exporting || visiblePages.length === 0}
            className="px-4 py-1.5 text-sm bg-accent text-white rounded-md hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {exporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
