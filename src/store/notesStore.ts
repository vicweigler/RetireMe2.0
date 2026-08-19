import { create } from 'zustand';
import { doc, setDoc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db } from '../lib/firebase';

export type NoteTag = 'action' | 'idea' | 'watch' | 'done';

export interface Note {
  id: string;
  title: string;
  body: string;
  tag: NoteTag;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  pinned: boolean;
}

export const TAG_LABELS: Record<NoteTag, string> = {
  action: 'Action',
  idea: 'Idea',
  watch: 'Watching',
  done: 'Done',
};

export const TAG_COLORS: Record<NoteTag, string> = {
  action: 'bg-orange-500/15 text-orange-400 border-orange-500/20',
  idea:   'bg-indigo-500/15 text-indigo-400 border-indigo-500/20',
  watch:  'bg-amber-500/15  text-amber-400  border-amber-500/20',
  done:   'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
};

interface NotesState {
  notes: Note[];
  synced: boolean;
  _loadState: (notes: Note[]) => void;
  addNote: (userId: string, draft: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateNote: (userId: string, id: string, changes: Partial<Pick<Note, 'title' | 'body' | 'tag' | 'pinned'>>) => void;
  deleteNote: (userId: string, id: string) => void;
}

function persist(userId: string, notes: Note[]) {
  setDoc(doc(db, 'notes', userId), { notes });
}

export const useNotesStore = create<NotesState>()((set, get) => ({
  notes: [],
  synced: false,

  _loadState: (notes) => set({ notes, synced: true }),

  addNote: (userId, draft) => {
    const now = new Date().toISOString();
    const note: Note = {
      ...draft,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    const notes = [note, ...get().notes];
    set({ notes });
    persist(userId, notes);
  },

  updateNote: (userId, id, changes) => {
    const notes = get().notes.map(n =>
      n.id === id ? { ...n, ...changes, updatedAt: new Date().toISOString() } : n
    );
    set({ notes });
    persist(userId, notes);
  },

  deleteNote: (userId, id) => {
    const notes = get().notes.filter(n => n.id !== id);
    set({ notes });
    persist(userId, notes);
  },
}));

// ── Real-time listener (started from firestoreSync) ──────────────────────
let notesUnsub: Unsubscribe | null = null;

export function subscribeNotes(userId: string) {
  notesUnsub = onSnapshot(doc(db, 'notes', userId), (snap) => {
    if (snap.metadata.hasPendingWrites) return;
    const data = snap.exists() ? (snap.data().notes ?? []) : [];
    useNotesStore.getState()._loadState(data);
  });
}

export function unsubscribeNotes() {
  notesUnsub?.();
  notesUnsub = null;
}
