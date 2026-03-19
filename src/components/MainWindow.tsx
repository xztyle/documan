"use client";

import { useState, useCallback, useRef } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useDocumentStore } from "@/lib/store";
import { loadFile } from "@/lib/pdf-document";
import { Toolbar } from "./Toolbar";
import { ThumbnailPanel } from "./ThumbnailPanel";
import { PreviewPanel } from "./PreviewPanel";
import { RescaleDialog } from "./RescaleDialog";
import { ExportDialog } from "./ExportDialog";
import { SplitDialog } from "./SplitDialog";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

export function MainWindow() {
  const { addPages, reorderPages, selectPage, pages } = useDocumentStore();

  const [showRescale, setShowRescale] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showSplit, setShowSplit] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Undo/redo from zundo temporal store
  const canUndo = useDocumentStore.temporal.getState().pastStates.length > 0;
  const canRedo = useDocumentStore.temporal.getState().futureStates.length > 0;
  const undo = () => useDocumentStore.temporal.getState().undo();
  const redo = () => useDocumentStore.temporal.getState().redo();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        reorderPages(active.id as string, over.id as string);
      }
    },
    [reorderPages]
  );

  const handleAddFiles = useCallback(
    async (files: FileList) => {
      setLoading(true);
      try {
        for (const file of Array.from(files)) {
          try {
            const { pages: newPages } = await loadFile(file);
            addPages(newPages);
            // Select first page of first file if nothing is selected
            if (newPages.length > 0) {
              selectPage(newPages[0].id);
            }
          } catch (err) {
            console.error(`Failed to load ${file.name}:`, err);
            alert(`Failed to load "${file.name}": ${err instanceof Error ? err.message : "Unknown error"}`);
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [addPages, selectPage]
  );

  // File drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes("Files")) {
      setIsDraggingOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only hide if leaving the window (not entering a child)
    if (e.currentTarget === e.target) {
      setIsDraggingOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingOver(false);
      if (e.dataTransfer.files.length > 0) {
        handleAddFiles(e.dataTransfer.files);
      }
    },
    [handleAddFiles]
  );

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onAddFiles: () => fileInputRef.current?.click(),
    onExport: () => setShowExport(true),
    onRescale: () => setShowRescale(true),
    onUndo: undo,
    onRedo: redo,
  });

  const visiblePages = pages.filter((p) => !p.deleted);

  return (
    <div
      className="h-screen flex flex-col relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden file input for keyboard shortcut */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.tiff,.tif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleAddFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {/* Toolbar */}
      <Toolbar
        onAddFiles={handleAddFiles}
        onExport={() => setShowExport(true)}
        onRescale={() => setShowRescale(true)}
        onSplit={() => setShowSplit(true)}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
      />

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <ThumbnailPanel />
        </DndContext>
        <PreviewPanel />
      </div>

      {/* Status bar */}
      <div className="flex items-center gap-4 px-4 py-1.5 bg-bg-secondary border-t border-border text-xs text-text-muted">
        <span>Pages: {visiblePages.length}</span>
        <span>
          Selected: {useDocumentStore.getState().selectedPageIds.size}
        </span>
        {loading && (
          <span className="text-accent flex items-center gap-1">
            <div className="w-3 h-3 border border-accent border-t-transparent rounded-full animate-spin" />
            Loading...
          </span>
        )}
      </div>

      {/* Drag overlay */}
      {isDraggingOver && (
        <div className="drag-overlay">
          <div className="drag-overlay-text">Drop PDF files here</div>
        </div>
      )}

      {/* Dialogs */}
      <RescaleDialog
        open={showRescale}
        onClose={() => setShowRescale(false)}
      />
      <ExportDialog open={showExport} onClose={() => setShowExport(false)} />
      <SplitDialog open={showSplit} onClose={() => setShowSplit(false)} />
    </div>
  );
}
