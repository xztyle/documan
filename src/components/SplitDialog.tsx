"use client";

import { useState } from "react";
import { useDocumentStore } from "@/lib/store";
import { splitDocument } from "@/lib/merger";

interface SplitDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SplitDialog({ open, onClose }: SplitDialogProps) {
  const pages = useDocumentStore((s) => s.pages);
  const [splitInput, setSplitInput] = useState("");
  const [mode, setMode] = useState<"individual" | "custom">("individual");
  const [exporting, setExporting] = useState(false);

  const visiblePages = pages.filter((p) => !p.deleted);

  const handleSplit = async () => {
    setExporting(true);
    try {
      let results: Uint8Array[];

      if (mode === "individual") {
        // Split into individual pages
        const splitPoints = visiblePages.map((_, i) => i + 1).slice(0, -1);
        results = await splitDocument(visiblePages, splitPoints);
      } else {
        // Split at specific page numbers
        const splitPoints = splitInput
          .split(",")
          .map((s) => parseInt(s.trim()))
          .filter((n) => !isNaN(n) && n > 0 && n < visiblePages.length);
        results = await splitDocument(visiblePages, splitPoints);
      }

      // Download each part
      for (let i = 0; i < results.length; i++) {
        const blob = new Blob([results[i] as unknown as ArrayBuffer], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `split_part_${i + 1}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      onClose();
    } catch (err) {
      console.error("Split failed:", err);
    } finally {
      setExporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-bg-surface rounded-xl shadow-2xl w-[400px] border border-border">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-base font-semibold">Split PDF</h2>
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

        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-text-primary cursor-pointer">
              <input
                type="radio"
                checked={mode === "individual"}
                onChange={() => setMode("individual")}
                className="accent-accent"
              />
              Split into individual pages ({visiblePages.length} files)
            </label>
            <label className="flex items-center gap-2 text-sm text-text-primary cursor-pointer">
              <input
                type="radio"
                checked={mode === "custom"}
                onChange={() => setMode("custom")}
                className="accent-accent"
              />
              Split after specific pages
            </label>
          </div>

          {mode === "custom" && (
            <div>
              <label className="text-xs font-medium text-text-muted block mb-1">
                Split after pages (comma-separated)
              </label>
              <input
                type="text"
                value={splitInput}
                onChange={(e) => setSplitInput(e.target.value)}
                placeholder="e.g., 3, 7, 12"
                className="w-full bg-bg-primary border border-border rounded-md px-3 py-2 text-sm text-text-primary"
              />
              <p className="text-xs text-text-muted mt-1">
                Total pages: {visiblePages.length}
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSplit}
            disabled={exporting || visiblePages.length === 0}
            className="px-4 py-1.5 text-sm bg-accent text-white rounded-md hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {exporting ? "Splitting..." : "Split"}
          </button>
        </div>
      </div>
    </div>
  );
}
