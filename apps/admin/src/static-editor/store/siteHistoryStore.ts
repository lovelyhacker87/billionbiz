import { create } from 'zustand';
import type { PageData } from './siteStore';

export interface SiteHistorySnapshot {
  pages: PageData[];
  settings: Record<string, any>;
}

const MAX_HISTORY = 40;
const DEBOUNCE_MS = 400;

interface SiteHistoryState {
  past: SiteHistorySnapshot[];
  future: SiteHistorySnapshot[];
  canUndo: boolean;
  canRedo: boolean;
  pushState: (snapshot: SiteHistorySnapshot, force?: boolean) => void;
  undo: (current: SiteHistorySnapshot) => SiteHistorySnapshot | null;
  redo: (current: SiteHistorySnapshot) => SiteHistorySnapshot | null;
  clear: () => void;
}

let lastPushTime = 0;

export const useSiteHistoryStore = create<SiteHistoryState>((set, get) => ({
  past: [],
  future: [],
  canUndo: false,
  canRedo: false,

  pushState: (snapshot, force = false) => {
    const now = Date.now();
    if (!force && now - lastPushTime < DEBOUNCE_MS && get().past.length > 0) {
      return;
    }
    lastPushTime = now;
    const cloned: SiteHistorySnapshot = JSON.parse(JSON.stringify(snapshot));

    set((state) => {
      if (state.past.length > 0) {
        const prev = state.past[state.past.length - 1];
        if (JSON.stringify(prev) === JSON.stringify(cloned)) {
          return state;
        }
      }
      const nextPast = [...state.past, cloned];
      if (nextPast.length > MAX_HISTORY) nextPast.shift();
      return {
        past: nextPast,
        future: [],
        canUndo: true,
        canRedo: false,
      };
    });
  },

  undo: (current) => {
    const { past, future } = get();
    if (past.length === 0) return null;
    const currentCloned: SiteHistorySnapshot = JSON.parse(JSON.stringify(current));
    const nextPast = [...past];
    const previous = nextPast.pop()!;
    lastPushTime = 0;
    set({
      past: nextPast,
      future: [currentCloned, ...future],
      canUndo: nextPast.length > 0,
      canRedo: true,
    });
    return previous;
  },

  redo: (current) => {
    const { past, future } = get();
    if (future.length === 0) return null;
    const currentCloned: SiteHistorySnapshot = JSON.parse(JSON.stringify(current));
    const nextFuture = [...future];
    const next = nextFuture.shift()!;
    lastPushTime = 0;
    set({
      past: [...past, currentCloned],
      future: nextFuture,
      canUndo: true,
      canRedo: nextFuture.length > 0,
    });
    return next;
  },

  clear: () => {
    lastPushTime = 0;
    set({ past: [], future: [], canUndo: false, canRedo: false });
  },
}));
