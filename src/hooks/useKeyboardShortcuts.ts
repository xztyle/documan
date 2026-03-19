import { useEffect } from "react";
import { useDocumentStore } from "@/lib/store";

interface KeyboardShortcutHandlers {
  onAddFiles: () => void;
  onExport: () => void;
  onRescale: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers) {
  const {
    pages,
    selectedPageIds,
    zoom,
    rotateSelectedPages,
    removeSelectedPages,
    selectAll,
    selectPage,
    setZoom,
  } = useDocumentStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture shortcuts when typing in inputs
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT"
      ) {
        return;
      }

      const ctrl = e.ctrlKey || e.metaKey;

      // Ctrl+O: Open files
      if (ctrl && e.key === "o") {
        e.preventDefault();
        handlers.onAddFiles();
        return;
      }

      // Ctrl+S: Export/Save
      if (ctrl && e.key === "s") {
        e.preventDefault();
        handlers.onExport();
        return;
      }

      // Ctrl+Z: Undo
      if (ctrl && !e.shiftKey && e.key === "z") {
        e.preventDefault();
        handlers.onUndo();
        return;
      }

      // Ctrl+Shift+Z or Ctrl+Y: Redo
      if ((ctrl && e.shiftKey && e.key === "z") || (ctrl && e.key === "y")) {
        e.preventDefault();
        handlers.onRedo();
        return;
      }

      // Ctrl+A: Select all
      if (ctrl && e.key === "a") {
        e.preventDefault();
        selectAll();
        return;
      }

      // Delete / Backspace: Remove selected pages
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeSelectedPages();
        return;
      }

      // R: Rotate CW
      if (e.key === "r" && !ctrl && !e.shiftKey) {
        e.preventDefault();
        rotateSelectedPages("cw");
        return;
      }

      // Shift+R: Rotate CCW
      if (e.key === "R" && e.shiftKey && !ctrl) {
        e.preventDefault();
        rotateSelectedPages("ccw");
        return;
      }

      // Space: Fit to window
      if (e.key === " ") {
        e.preventDefault();
        setZoom(1);
        return;
      }

      // + / =: Zoom in
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom(zoom + 0.25);
        return;
      }

      // -: Zoom out
      if (e.key === "-") {
        e.preventDefault();
        setZoom(zoom - 0.25);
        return;
      }

      // Arrow keys: Navigate pages
      const visiblePages = pages.filter((p) => !p.deleted);
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        const currentIdx = visiblePages.findIndex((p) =>
          selectedPageIds.has(p.id)
        );
        const nextIdx = Math.min(currentIdx + 1, visiblePages.length - 1);
        if (visiblePages[nextIdx]) {
          selectPage(visiblePages[nextIdx].id);
        }
        return;
      }

      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        const currentIdx = visiblePages.findIndex((p) =>
          selectedPageIds.has(p.id)
        );
        const prevIdx = Math.max(currentIdx - 1, 0);
        if (visiblePages[prevIdx]) {
          selectPage(visiblePages[prevIdx].id);
        }
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    handlers,
    pages,
    selectedPageIds,
    zoom,
    rotateSelectedPages,
    removeSelectedPages,
    selectAll,
    selectPage,
    setZoom,
  ]);
}
