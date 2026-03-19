"use client";

import { useRef } from "react";
import { useDocumentStore } from "@/lib/store";

interface ToolbarProps {
  onAddFiles: (files: FileList) => void;
  onExport: () => void;
  onRescale: () => void;
  onSplit: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

export function Toolbar({
  onAddFiles,
  onExport,
  onRescale,
  onSplit,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    pages,
    selectedPageIds,
    zoom,
    rotateSelectedPages,
    removeSelectedPages,
    reversePages,
    setZoom,
  } = useDocumentStore();

  const hasPages = pages.some((p) => !p.deleted);
  const hasSelection = selectedPageIds.size > 0;

  return (
    <div className="flex items-center gap-1 px-3 py-2 bg-bg-secondary border-b border-border">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.tiff,.tif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onAddFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      <ToolButton
        onClick={() => fileInputRef.current?.click()}
        title="Add Files (Ctrl+O)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        }
        label="Add Files"
      />

      <Separator />

      <ToolButton
        onClick={onExport}
        disabled={!hasPages}
        title="Save/Export (Ctrl+S)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17,21 17,13 7,13 7,21" />
            <polyline points="7,3 7,8 15,8" />
          </svg>
        }
        label="Export"
      />

      <Separator />

      <ToolButton
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo (Ctrl+Z)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="1,4 1,10 7,10" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
        }
      />

      <ToolButton
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo (Ctrl+Shift+Z)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="23,4 23,10 17,10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
        }
      />

      <Separator />

      <ToolButton
        onClick={() => rotateSelectedPages("ccw")}
        disabled={!hasSelection}
        title="Rotate CCW (Shift+R)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="1,4 1,10 7,10" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
        }
      />

      <ToolButton
        onClick={() => rotateSelectedPages("cw")}
        disabled={!hasSelection}
        title="Rotate CW (R)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="23,4 23,10 17,10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
        }
      />

      <ToolButton
        onClick={removeSelectedPages}
        disabled={!hasSelection}
        title="Delete Page (Delete)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="3,6 5,6 21,6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
          </svg>
        }
      />

      <Separator />

      <ToolButton
        onClick={onRescale}
        disabled={!hasSelection}
        title="Fit-to-Page / Rescale"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="15,3 21,3 21,9" />
            <polyline points="9,21 3,21 3,15" />
            <line x1="21" y1="3" x2="14" y2="10" />
            <line x1="3" y1="21" x2="10" y2="14" />
          </svg>
        }
        label="Fit-to-Page"
      />

      <ToolButton
        onClick={onSplit}
        disabled={!hasPages}
        title="Split PDF"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <line x1="12" y1="2" x2="12" y2="22" strokeDasharray="3 3" />
            <rect x="2" y="4" width="7" height="16" rx="1" />
            <rect x="15" y="4" width="7" height="16" rx="1" />
          </svg>
        }
        label="Split"
      />

      <ToolButton
        onClick={reversePages}
        disabled={!hasPages}
        title="Reverse Page Order"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <polyline points="7,3 7,9 1,9" />
            <polyline points="17,21 17,15 23,15" />
            <path d="M21 3a18.5 18.5 0 0 0-18 18" />
            <path d="M3 21A18.5 18.5 0 0 0 21 3" />
          </svg>
        }
        label="Reverse"
      />

      <Separator />

      <ToolButton
        onClick={() => setZoom(zoom - 0.25)}
        disabled={zoom <= 0.25}
        title="Zoom Out"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        }
      />

      <span className="text-text-secondary text-xs min-w-[3rem] text-center">
        {Math.round(zoom * 100)}%
      </span>

      <ToolButton
        onClick={() => setZoom(zoom + 0.25)}
        disabled={zoom >= 5}
        title="Zoom In"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="11" y1="8" x2="11" y2="14" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        }
      />

      <ToolButton
        onClick={() => setZoom(1)}
        title="Fit to Window (Space)"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
          </svg>
        }
      />
    </div>
  );
}

function ToolButton({
  onClick,
  disabled,
  title,
  icon,
  label,
}: {
  onClick: () => void;
  disabled?: boolean;
  title: string;
  icon: React.ReactNode;
  label?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-text-secondary
        hover:bg-bg-hover hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed
        transition-colors text-xs"
    >
      {icon}
      {label && <span>{label}</span>}
    </button>
  );
}

function Separator() {
  return <div className="w-px h-5 bg-border mx-1" />;
}
