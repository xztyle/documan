import { create } from "zustand";
import { temporal } from "zundo";
import type { PageDescriptor, CropBox, RescaleResult } from "@/types";
import { arrayMove } from "@dnd-kit/sortable";

interface DocumentState {
  pages: PageDescriptor[];
  selectedPageIds: Set<string>;
  zoom: number;
  activeTool: "select" | "crop" | "rescale" | null;
}

interface DocumentActions {
  addPages: (pages: PageDescriptor[]) => void;
  removePage: (id: string) => void;
  removeSelectedPages: () => void;
  reorderPages: (activeId: string, overId: string) => void;
  rotatePage: (id: string, direction: "cw" | "ccw") => void;
  rotateSelectedPages: (direction: "cw" | "ccw") => void;
  selectPage: (id: string, multi?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setZoom: (zoom: number) => void;
  setActiveTool: (tool: DocumentState["activeTool"]) => void;
  setCrop: (id: string, crop: CropBox) => void;
  setRescale: (id: string, result: RescaleResult) => void;
  clearRescale: (id: string) => void;
  reversePages: () => void;
  getVisiblePages: () => PageDescriptor[];
}

export type DocumentStore = DocumentState & DocumentActions;

const ROTATION_MAP_CW: Record<number, 0 | 90 | 180 | 270> = {
  0: 90,
  90: 180,
  180: 270,
  270: 0,
};

const ROTATION_MAP_CCW: Record<number, 0 | 90 | 180 | 270> = {
  0: 270,
  90: 0,
  180: 90,
  270: 180,
};

export const useDocumentStore = create<DocumentStore>()(
  temporal(
    (set, get) => ({
      pages: [],
      selectedPageIds: new Set<string>(),
      zoom: 1,
      activeTool: null,

      addPages: (newPages) =>
        set((state) => ({ pages: [...state.pages, ...newPages] })),

      removePage: (id) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            p.id === id ? { ...p, deleted: true } : p
          ),
        })),

      removeSelectedPages: () =>
        set((state) => ({
          pages: state.pages.map((p) =>
            state.selectedPageIds.has(p.id) ? { ...p, deleted: true } : p
          ),
          selectedPageIds: new Set<string>(),
        })),

      reorderPages: (activeId, overId) =>
        set((state) => {
          const oldIndex = state.pages.findIndex((p) => p.id === activeId);
          const newIndex = state.pages.findIndex((p) => p.id === overId);
          if (oldIndex === -1 || newIndex === -1) return state;
          return { pages: arrayMove(state.pages, oldIndex, newIndex) };
        }),

      rotatePage: (id, direction) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            p.id === id
              ? {
                  ...p,
                  rotation:
                    direction === "cw"
                      ? ROTATION_MAP_CW[p.rotation]
                      : ROTATION_MAP_CCW[p.rotation],
                }
              : p
          ),
        })),

      rotateSelectedPages: (direction) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            state.selectedPageIds.has(p.id)
              ? {
                  ...p,
                  rotation:
                    direction === "cw"
                      ? ROTATION_MAP_CW[p.rotation]
                      : ROTATION_MAP_CCW[p.rotation],
                }
              : p
          ),
        })),

      selectPage: (id, multi = false) =>
        set((state) => {
          if (multi) {
            const next = new Set(state.selectedPageIds);
            if (next.has(id)) {
              next.delete(id);
            } else {
              next.add(id);
            }
            return { selectedPageIds: next };
          }
          return { selectedPageIds: new Set([id]) };
        }),

      selectAll: () =>
        set((state) => ({
          selectedPageIds: new Set(
            state.pages.filter((p) => !p.deleted).map((p) => p.id)
          ),
        })),

      clearSelection: () => set({ selectedPageIds: new Set<string>() }),

      setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(5, zoom)) }),

      setActiveTool: (tool) => set({ activeTool: tool }),

      setCrop: (id, crop) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            p.id === id ? { ...p, crop } : p
          ),
        })),

      setRescale: (id, result) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            p.id === id ? { ...p, rescale: result } : p
          ),
        })),

      clearRescale: (id) =>
        set((state) => ({
          pages: state.pages.map((p) =>
            p.id === id ? { ...p, rescale: undefined } : p
          ),
        })),

      reversePages: () =>
        set((state) => ({ pages: [...state.pages].reverse() })),

      getVisiblePages: () => get().pages.filter((p) => !p.deleted),
    }),
    {
      // Only track pages changes for undo/redo, not selection/zoom/tool
      equality: (pastState: Pick<DocumentStore, "pages">, currentState: Pick<DocumentStore, "pages">) =>
        JSON.stringify(pastState.pages) === JSON.stringify(currentState.pages),
      partialize: (state: DocumentStore): Pick<DocumentStore, "pages"> => ({
        pages: state.pages,
      }),
    }
  )
);
