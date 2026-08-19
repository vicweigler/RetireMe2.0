import React, { useState } from 'react';
import { StickyNote, Plus, Trash2, Pin, PinOff, X, Check, Pencil } from 'lucide-react';
import clsx from 'clsx';
import { useNotesStore, Note, NoteTag, TAG_LABELS, TAG_COLORS } from '../store/notesStore';
import { useAuthStore } from '../store/authStore';

const TAGS: NoteTag[] = ['action', 'idea', 'watch', 'done'];

function TagBadge({ tag }: { tag: NoteTag }) {
  return (
    <span className={clsx('text-[10px] font-semibold px-2 py-0.5 rounded-full border', TAG_COLORS[tag])}>
      {TAG_LABELS[tag]}
    </span>
  );
}

function NoteForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<Note>;
  onSave: (draft: { title: string; body: string; tag: NoteTag; pinned: boolean }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [tag, setTag] = useState<NoteTag>(initial?.tag ?? 'idea');
  const [pinned, setPinned] = useState(initial?.pinned ?? false);

  const valid = title.trim().length > 0;

  return (
    <div className="bg-[#0F172A] border border-indigo-500/30 rounded-xl p-4 space-y-3">
      <input
        autoFocus
        type="text"
        placeholder="Note title…"
        value={title}
        maxLength={120}
        onChange={e => setTitle(e.target.value)}
        className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
      />
      <textarea
        placeholder="Details, tickers, plan… (optional)"
        value={body}
        onChange={e => setBody(e.target.value)}
        rows={3}
        className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 resize-none"
      />
      <div className="flex items-center justify-between flex-wrap gap-2">
        {/* Tag picker */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {TAGS.map(t => (
            <button
              key={t}
              onClick={() => setTag(t)}
              className={clsx(
                'text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all',
                tag === t ? TAG_COLORS[t] : 'border-white/[0.08] text-slate-500 hover:text-slate-300'
              )}
            >
              {TAG_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPinned(p => !p)}
            title={pinned ? 'Unpin' : 'Pin to top'}
            className={clsx(
              'p-1.5 rounded-lg border transition-all',
              pinned
                ? 'bg-amber-500/15 border-amber-500/20 text-amber-400'
                : 'border-white/[0.08] text-slate-500 hover:text-slate-300'
            )}
          >
            {pinned ? <Pin size={13} /> : <PinOff size={13} />}
          </button>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg border border-white/[0.08] text-slate-500 hover:text-slate-300 transition-all"
          >
            <X size={13} />
          </button>
          <button
            disabled={!valid}
            onClick={() => onSave({ title: title.trim(), body: body.trim(), tag, pinned })}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg transition-all"
          >
            <Check size={13} />
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function NoteCard({ note }: { note: Note }) {
  const { user } = useAuthStore();
  const { updateNote, deleteNote } = useNotesStore();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!user) return null;

  if (editing) {
    return (
      <NoteForm
        initial={note}
        onSave={(draft) => {
          updateNote(user.uid, note.id, draft);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className={clsx(
      'bg-[#0F172A] border rounded-xl p-4 transition-all group',
      note.pinned ? 'border-amber-500/20' : 'border-white/[0.06]'
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            {note.pinned && <Pin size={11} className="text-amber-400 shrink-0" />}
            <TagBadge tag={note.tag} />
            <span className="text-slate-600 text-[10px]">
              {new Date(note.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
          <p className="text-white font-semibold text-sm leading-snug">{note.title}</p>
          {note.body && (
            <p className="text-slate-400 text-xs mt-1.5 leading-relaxed whitespace-pre-wrap">{note.body}</p>
          )}
        </div>
        {/* Actions — visible on hover */}
        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => updateNote(user.uid, note.id, { pinned: !note.pinned })}
            title={note.pinned ? 'Unpin' : 'Pin'}
            className="p-1.5 rounded-lg text-slate-600 hover:text-amber-400 hover:bg-amber-500/10 transition-all"
          >
            {note.pinned ? <PinOff size={13} /> : <Pin size={13} />}
          </button>
          <button
            onClick={() => setEditing(true)}
            title="Edit"
            className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-400 hover:bg-indigo-500/10 transition-all"
          >
            <Pencil size={13} />
          </button>
          {confirmDelete ? (
            <>
              <button
                onClick={() => deleteNote(user.uid, note.id)}
                className="px-2 py-1 bg-red-500 hover:bg-red-400 text-white text-[10px] font-bold rounded-lg transition-colors"
              >
                Delete
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1 bg-white/[0.06] text-slate-400 text-[10px] font-bold rounded-lg transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              title="Delete"
              className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NotesPage() {
  const { user } = useAuthStore();
  const { notes, addNote } = useNotesStore();
  const [adding, setAdding] = useState(false);
  const [filterTag, setFilterTag] = useState<NoteTag | 'all'>('all');

  if (!user) return null;

  const sorted = [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const filtered = filterTag === 'all' ? sorted : sorted.filter(n => n.tag === filterTag);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/20 flex items-center justify-center">
            <StickyNote size={18} className="text-indigo-400" />
          </div>
          <div>
            <h1 className="text-white text-xl font-bold">Notes</h1>
            <p className="text-slate-500 text-sm">{notes.length} note{notes.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        {!adding && (
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition-all"
          >
            <Plus size={14} />
            New Note
          </button>
        )}
      </div>

      {/* New note form */}
      {adding && (
        <NoteForm
          onSave={(draft) => {
            addNote(user.uid, draft);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}

      {/* Tag filter */}
      {notes.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setFilterTag('all')}
            className={clsx(
              'text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all',
              filterTag === 'all'
                ? 'bg-white/[0.08] border-white/[0.15] text-white'
                : 'border-white/[0.06] text-slate-500 hover:text-slate-300'
            )}
          >
            All ({notes.length})
          </button>
          {TAGS.map(t => {
            const count = notes.filter(n => n.tag === t).length;
            if (count === 0) return null;
            return (
              <button
                key={t}
                onClick={() => setFilterTag(t)}
                className={clsx(
                  'text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all',
                  filterTag === t ? TAG_COLORS[t] : 'border-white/[0.06] text-slate-500 hover:text-slate-300'
                )}
              >
                {TAG_LABELS[t]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Notes list */}
      {filtered.length === 0 && !adding && (
        <div className="text-center py-20">
          <StickyNote size={32} className="text-slate-700 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">No notes yet.</p>
          <p className="text-slate-600 text-xs mt-1">Tap "New Note" to record an action or idea.</p>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map(note => <NoteCard key={note.id} note={note} />)}
      </div>
    </div>
  );
}
