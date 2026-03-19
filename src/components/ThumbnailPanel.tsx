"use client";

import { useEffect, useCallback, useSyncExternalStore } from "react";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDocumentStore } from "@/lib/store";
import { getSourceFile } from "@/lib/source-files";
import {
  renderPageToDataUrl,
  getThumbnailCacheKey,
  getCachedThumbnail,
  setCachedThumbnail,
  subscribeThumbnailCache,
  getThumbnailCacheVersion,
} from "@/lib/image-utils";

const THUMBNAIL_SCALE = 0.3;

function useThumbnailCache() {
  return useSyncExternalStore(
    subscribeThumbnailCache,
    getThumbnailCacheVersion,
    getThumbnailCacheVersion
  );
}

export function ThumbnailPanel() {
  const pages = useDocumentStore((s) => s.pages);
  const selectedPageIds = useDocumentStore((s) => s.selectedPageIds);
  const selectPage = useDocumentStore((s) => s.selectPage);

  const visiblePages = pages.filter((p) => !p.deleted);
  useThumbnailCache(); // trigger re-render when thumbnails load

  return (
    <div className="w-56 bg-bg-secondary border-r border-border flex flex-col h-full">
      <div className="px-3 py-2 text-xs font-medium text-text-muted border-b border-border uppercase tracking-wider">
        Pages ({visiblePages.length})
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        <SortableContext
          items={visiblePages.map((p) => p.id)}
          strategy={verticalListSortingStrategy}
        >
          {visiblePages.map((page, index) => (
            <SortableThumbnail
              key={page.id}
              page={page}
              index={index}
              isSelected={selectedPageIds.has(page.id)}
              onSelect={(multi) => selectPage(page.id, multi)}
            />
          ))}
        </SortableContext>

        {visiblePages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-text-muted text-xs">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-10 h-10 mb-2 opacity-40">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14,2 14,8 20,8" />
            </svg>
            <p>Drop PDFs here</p>
            <p>or click Add Files</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SortableThumbnail({
  page,
  index,
  isSelected,
  onSelect,
}: {
  page: { id: string; sourceFileId: string; sourcePageIndex: number; rotation: number; rescale?: unknown };
  index: number;
  isSelected: boolean;
  onSelect: (multi: boolean) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: page.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const cacheKey = getThumbnailCacheKey(
    page.sourceFileId,
    page.sourcePageIndex,
    page.rotation
  );
  const thumbnail = getCachedThumbnail(cacheKey);

  // Generate thumbnail if not cached
  useEffect(() => {
    if (thumbnail) return;
    const source = getSourceFile(page.sourceFileId);
    if (!source) return;

    let cancelled = false;
    renderPageToDataUrl(
      source.pdfjsDoc,
      page.sourcePageIndex,
      THUMBNAIL_SCALE,
      page.rotation
    ).then((dataUrl) => {
      if (!cancelled) {
        setCachedThumbnail(cacheKey, dataUrl);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, page.sourceFileId, page.sourcePageIndex, page.rotation, thumbnail]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      onSelect(e.ctrlKey || e.metaKey);
    },
    [onSelect]
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={handleClick}
      className={`
        relative cursor-grab active:cursor-grabbing rounded-lg p-1.5 transition-all
        ${isSelected
          ? "bg-accent/20 ring-2 ring-accent"
          : "hover:bg-bg-hover"
        }
      `}
    >
      <div className="relative bg-white rounded overflow-hidden shadow-sm aspect-[8.5/11] flex items-center justify-center">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={`Page ${index + 1}`}
            className="w-full h-full object-contain"
            draggable={false}
          />
        ) : (
          <div className="animate-pulse bg-gray-200 w-full h-full" />
        )}
        {page.rescale && (
          <div className="absolute top-0.5 right-0.5 bg-accent text-white text-[7px] font-bold px-1 rounded">
            FIT
          </div>
        )}
      </div>
      <div className="text-center text-[10px] text-text-muted mt-1">
        {index + 1}
        {page.rotation !== 0 && (
          <span className="ml-1 text-accent">{page.rotation}°</span>
        )}
      </div>
    </div>
  );
}
