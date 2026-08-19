import React, { useState } from 'react';
import {
  Settings, DollarSign, PiggyBank, Info, ChevronRight, Check,
  Sun, Moon, RotateCcw, StickyNote, Plus, Trash2, Pin, PinOff, X, Pencil
} from 'lucide-react';
import clsx from 'clsx';
import {
  useSettingsStore, TaxBracket, FeeType,
  CGT_RATES, TAX_BRACKET_LABELS, DEFAULT_CGT_ALLOWANCE
} from '../store/settingsStore';
import { useNotesStore, Note, NoteTag, TAG_LABELS, TAG_COLORS } from '../store/notesStore';
import { useAuthStore } from '../store/authStore';
import { APP_VERSION } from '../version';

// ── Notes components (inline) ──────────────────────────────────────────────
const NOTE_TAGS: NoteTag[] = ['action', 'idea', 'watch', 'done'];

function TagBadge({ tag }: { tag: NoteTag }) {
  return (
    <span className={clsx('text-[10px] font-semibold px-2 py-0.5 rounded-full border', TAG_COLORS[tag])}>
      {TAG_LABELS[tag]}
    </span>
  );
}

function NoteForm({ initial, onSave, onCancel }: {
  initial?: Partial<Note>;
  onSave: (d: { title: string; body: string; tag: NoteTag; pinned: boolean }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [tag, setTag] = useState<NoteTag>(initial?.tag ?? 'idea');
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const valid = title.trim().length > 0;
  return (
    <div className="bg-white/[0.03] border border-indigo-500/30 rounded-xl p-4 space-y-3">
      <input autoFocus type="text" placeholder="Note title…" value={title} maxLength={120}
        onChange={e => setTitle(e.target.value)}
        className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50" />
      <textarea placeholder="Details, tickers, plan… (optional)" value={body}
        onChange={e => setBody(e.target.value)} rows={3}
        className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 resize-none" />
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {NOTE_TAGS.map(t => (
            <button key={t} onClick={() => setTag(t)}
              className={clsx('text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all',
                tag === t ? TAG_COLORS[t] : 'border-white/[0.08] text-slate-500 hover:text-slate-300')}>
              {TAG_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPinned(p => !p)} title={pinned ? 'Unpin' : 'Pin'}
            className={clsx('p-1.5 rounded-lg border transition-all',
              pinned ? 'bg-amber-500/15 border-amber-500/20 text-amber-400' : 'border-white/[0.08] text-slate-500 hover:text-slate-300')}>
            {pinned ? <Pin size={13} /> : <PinOff size={13} />}
          </button>
          <button onClick={onCancel} className="p-1.5 rounded-lg border border-white/[0.08] text-slate-500 hover:text-slate-300 transition-all"><X size={13} /></button>
          <button disabled={!valid} onClick={() => onSave({ title: title.trim(), body: body.trim(), tag, pinned })}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg transition-all">
            <Check size={13} /> Save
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
  if (editing) return (
    <NoteForm initial={note} onSave={d => { updateNote(user.uid, note.id, d); setEditing(false); }} onCancel={() => setEditing(false)} />
  );
  return (
    <div className={clsx('bg-white/[0.03] border rounded-xl p-4 transition-all group', note.pinned ? 'border-amber-500/20' : 'border-white/[0.06]')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            {note.pinned && <Pin size={11} className="text-amber-400 shrink-0" />}
            <TagBadge tag={note.tag} />
            <span className="text-slate-600 text-[10px]">{new Date(note.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
          <p className="text-white font-semibold text-sm leading-snug">{note.title}</p>
          {note.body && <p className="text-slate-400 text-xs mt-1.5 leading-relaxed whitespace-pre-wrap">{note.body}</p>}
        </div>
        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={() => updateNote(user.uid, note.id, { pinned: !note.pinned })} title={note.pinned ? 'Unpin' : 'Pin'}
            className="p-1.5 rounded-lg text-slate-600 hover:text-amber-400 hover:bg-amber-500/10 transition-all">
            {note.pinned ? <PinOff size={13} /> : <Pin size={13} />}
          </button>
          <button onClick={() => setEditing(true)} className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-400 hover:bg-indigo-500/10 transition-all"><Pencil size={13} /></button>
          {confirmDelete ? (
            <>
              <button onClick={() => deleteNote(user.uid, note.id)} className="px-2 py-1 bg-red-500 hover:bg-red-400 text-white text-[10px] font-bold rounded-lg transition-colors">Delete</button>
              <button onClick={() => setConfirmDelete(false)} className="px-2 py-1 bg-white/[0.06] text-slate-400 text-[10px] font-bold rounded-lg transition-colors">Cancel</button>
            </>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all"><Trash2 size={13} /></button>
          )}
        </div>
      </div>
    </div>
  );
}

function NotesSection() {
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
    <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StickyNote size={15} className="text-indigo-400" />
          <h2 className="text-slate-200 font-semibold text-sm">Notes</h2>
          <span className="text-slate-600 text-xs">({notes.length})</span>
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition-all">
            <Plus size={13} /> New Note
          </button>
        )}
      </div>
      <div className="p-4 space-y-3">
        {adding && (
          <NoteForm onSave={d => { addNote(user.uid, d); setAdding(false); }} onCancel={() => setAdding(false)} />
        )}
        {notes.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button onClick={() => setFilterTag('all')}
              className={clsx('text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all',
                filterTag === 'all' ? 'bg-white/[0.08] border-white/[0.15] text-white' : 'border-white/[0.06] text-slate-500 hover:text-slate-300')}>
              All ({notes.length})
            </button>
            {NOTE_TAGS.map(t => {
              const count = notes.filter(n => n.tag === t).length;
              if (count === 0) return null;
              return (
                <button key={t} onClick={() => setFilterTag(t)}
                  className={clsx('text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all',
                    filterTag === t ? TAG_COLORS[t] : 'border-white/[0.06] text-slate-500 hover:text-slate-300')}>
                  {TAG_LABELS[t]} ({count})
                </button>
              );
            })}
          </div>
        )}
        {filtered.length === 0 && !adding && (
          <div className="text-center py-10">
            <StickyNote size={28} className="text-slate-700 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No notes yet.</p>
            <p className="text-slate-600 text-xs mt-1">Tap "New Note" to record an action or idea.</p>
          </div>
        )}
        <div className="space-y-3">
          {filtered.map(note => <NoteCard key={note.id} note={note} />)}
        </div>
      </div>
    </div>
  );
}

type TabId = 'trading' | 'tax';

function InputField({
  label, value, onChange, prefix = '£', suffix, min = 0, step = 0.01,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  min?: number;
  step?: number;
}) {
  return (
    <div>
      <label className="block text-slate-400 text-xs font-medium mb-1.5">{label}</label>
      <div className="flex items-center gap-0">
        {prefix && (
          <span className="px-3 py-2 bg-white/[0.04] border border-white/[0.08] border-r-0 rounded-l-lg text-slate-400 text-sm font-mono">
            {prefix}
          </span>
        )}
        <input
          type="number"
          min={min}
          step={step}
          value={value}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          className={clsx(
            'flex-1 px-3 py-2 bg-[#1E293B] border border-white/[0.08] text-white text-sm font-mono focus:outline-none focus:border-indigo-500/50 transition-colors',
            prefix && !suffix ? 'rounded-r-lg' : '',
            !prefix && suffix ? 'rounded-l-lg' : '',
            prefix && suffix ? '' : '',
            !prefix && !suffix ? 'rounded-lg' : '',
          )}
        />
        {suffix && (
          <span className="px-3 py-2 bg-white/[0.04] border border-white/[0.08] border-l-0 rounded-r-lg text-slate-400 text-sm font-mono">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function FeeTypeToggle({
  value, onChange,
}: {
  value: FeeType;
  onChange: (v: FeeType) => void;
}) {
  return (
    <div className="flex rounded-lg border border-white/[0.08] overflow-hidden">
      {(['fixed', 'percentage'] as FeeType[]).map(type => (
        <button
          key={type}
          onClick={() => onChange(type)}
          className={clsx(
            'flex-1 px-3 py-2 text-xs font-semibold transition-all',
            value === type
              ? 'bg-indigo-500/20 text-indigo-300 border-r border-indigo-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
          )}
        >
          {type === 'fixed' ? 'Fixed (£)' : 'Percentage (%)'}
        </button>
      ))}
    </div>
  );
}

function TradingCostsTab() {
  const { tradingCosts, updateTradingCosts } = useSettingsStore();
  const [saved, setSaved] = useState(false);

  function handleSave() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="bg-indigo-500/[0.06] border border-indigo-500/20 rounded-xl p-4 flex gap-3">
        <Info size={16} className="text-indigo-400 shrink-0 mt-0.5" />
        <p className="text-slate-400 text-sm leading-relaxed">
          Trading fees are deducted from your virtual cash when buying or selling shares.
          Your net P&amp;L in the portfolio will reflect all fees paid to date.
        </p>
      </div>

      {/* Buy fee */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5 space-y-4">
        <h3 className="text-slate-200 font-semibold text-sm flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          Buy Commission
        </h3>
        <FeeTypeToggle
          value={tradingCosts.buyFeeType}
          onChange={v => updateTradingCosts({ buyFeeType: v })}
        />
        <InputField
          label={tradingCosts.buyFeeType === 'fixed' ? 'Fee per buy order (£)' : 'Fee as % of trade value'}
          value={tradingCosts.buyFeeAmount}
          onChange={v => updateTradingCosts({ buyFeeAmount: v })}
          prefix={tradingCosts.buyFeeType === 'fixed' ? '£' : undefined}
          suffix={tradingCosts.buyFeeType === 'percentage' ? '%' : undefined}
          step={tradingCosts.buyFeeType === 'fixed' ? 0.01 : 0.1}
        />
        {tradingCosts.buyFeeType === 'fixed' && (
          <p className="text-slate-600 text-xs">
            e.g. Hargreaves Lansdown charges £11.95 per online deal; Trading 212 £0.00
          </p>
        )}
        {tradingCosts.buyFeeType === 'percentage' && (
          <p className="text-slate-600 text-xs">
            e.g. 0.1% of trade value. £1,000 trade = £1.00 fee
          </p>
        )}
      </div>

      {/* Sell fee */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5 space-y-4">
        <h3 className="text-slate-200 font-semibold text-sm flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-400" />
          Sell Commission
        </h3>
        <FeeTypeToggle
          value={tradingCosts.sellFeeType}
          onChange={v => updateTradingCosts({ sellFeeType: v })}
        />
        <InputField
          label={tradingCosts.sellFeeType === 'fixed' ? 'Fee per sell order (£)' : 'Fee as % of trade value'}
          value={tradingCosts.sellFeeAmount}
          onChange={v => updateTradingCosts({ sellFeeAmount: v })}
          prefix={tradingCosts.sellFeeType === 'fixed' ? '£' : undefined}
          suffix={tradingCosts.sellFeeType === 'percentage' ? '%' : undefined}
          step={tradingCosts.sellFeeType === 'fixed' ? 0.01 : 0.1}
        />
      </div>

      {/* Preview */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5">
        <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Fee Preview — £1,000 trade</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-slate-500 text-xs mb-0.5">Buy fee</p>
            <p className="text-white font-mono text-sm font-semibold">
              £{(tradingCosts.buyFeeType === 'fixed' ? tradingCosts.buyFeeAmount : 1000 * tradingCosts.buyFeeAmount / 100).toFixed(2)}
            </p>
          </div>
          <div>
            <p className="text-slate-500 text-xs mb-0.5">Sell fee</p>
            <p className="text-white font-mono text-sm font-semibold">
              £{(tradingCosts.sellFeeType === 'fixed' ? tradingCosts.sellFeeAmount : 1000 * tradingCosts.sellFeeAmount / 100).toFixed(2)}
            </p>
          </div>
          <div className="col-span-2 pt-2 border-t border-white/[0.06]">
            <p className="text-slate-500 text-xs mb-0.5">Round-trip cost (buy + sell)</p>
            <p className="text-amber-400 font-mono text-sm font-semibold">
              £{(
                (tradingCosts.buyFeeType === 'fixed' ? tradingCosts.buyFeeAmount : 1000 * tradingCosts.buyFeeAmount / 100) +
                (tradingCosts.sellFeeType === 'fixed' ? tradingCosts.sellFeeAmount : 1000 * tradingCosts.sellFeeAmount / 100)
              ).toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      <p className="text-slate-600 text-xs text-center">
        Changes take effect on new trades. Historical transactions retain their original fee.
      </p>
    </div>
  );
}

function TaxCGTTab() {
  const { taxBracket, cgtAllowance, updateTaxBracket, updateCgtAllowance } = useSettingsStore();

  const brackets: TaxBracket[] = ['basic', 'higher', 'additional'];

  return (
    <div className="space-y-6">
      <div className="bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-4 flex gap-3">
        <Info size={16} className="text-amber-400 shrink-0 mt-0.5" />
        <p className="text-slate-400 text-sm leading-relaxed">
          CGT estimates are indicative only. They assume all unrealised gains are realised in the current
          tax year against your full annual allowance. Always consult a qualified tax adviser.
        </p>
      </div>

      {/* Income tax bracket */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5 space-y-3">
        <h3 className="text-slate-200 font-semibold text-sm">Income Tax Bracket</h3>
        <p className="text-slate-500 text-xs">Used to determine your Capital Gains Tax rate on shares (post Oct 2024 Budget)</p>
        <div className="space-y-2 pt-1">
          {brackets.map(b => (
            <button
              key={b}
              onClick={() => updateTaxBracket(b)}
              className={clsx(
                'w-full flex items-center justify-between px-4 py-3 rounded-lg border transition-all',
                taxBracket === b
                  ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
                  : 'bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              )}
            >
              <div className="text-left">
                <p className="text-sm font-medium">{TAX_BRACKET_LABELS[b]}</p>
                <p className={clsx('text-xs mt-0.5', taxBracket === b ? 'text-indigo-400' : 'text-slate-600')}>
                  CGT on shares: {(CGT_RATES[b] * 100).toFixed(0)}%
                </p>
              </div>
              {taxBracket === b && <Check size={14} className="text-indigo-400 shrink-0" />}
            </button>
          ))}
        </div>
      </div>

      {/* CGT allowance */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-slate-200 font-semibold text-sm">Annual CGT Exempt Amount</h3>
          <p className="text-slate-500 text-xs mt-1">
            UK 2024/25: £{DEFAULT_CGT_ALLOWANCE.toLocaleString()}. Gains below this threshold are not taxed.
          </p>
        </div>
        <InputField
          label="Annual allowance (£)"
          value={cgtAllowance}
          onChange={updateCgtAllowance}
          prefix="£"
          min={0}
          step={100}
        />
      </div>

      {/* Current settings summary */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5">
        <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Current Effective Rates</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-slate-500 text-xs mb-0.5">CGT Rate (shares)</p>
            <p className="text-white font-mono text-lg font-bold">{(CGT_RATES[taxBracket] * 100).toFixed(0)}%</p>
          </div>
          <div>
            <p className="text-slate-500 text-xs mb-0.5">Annual Allowance</p>
            <p className="text-white font-mono text-lg font-bold">£{cgtAllowance.toLocaleString()}</p>
          </div>
          <div className="col-span-2 pt-2 border-t border-white/[0.06]">
            <p className="text-slate-500 text-xs mb-1">Example: £10,000 net gain</p>
            <p className="text-slate-300 text-sm font-mono">
              Taxable: £{Math.max(0, 10000 - cgtAllowance).toLocaleString()}
              &nbsp;→ CGT: <span className="text-amber-400 font-semibold">
                £{(Math.max(0, 10000 - cgtAllowance) * CGT_RATES[taxBracket]).toFixed(2)}
              </span>
            </p>
          </div>
        </div>
      </div>

      <p className="text-slate-600 text-xs text-center">
        Rates reflect post-Autumn Budget 2024 rules. Residential property CGT rates differ.
      </p>
    </div>
  );
}

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'trading', label: 'Trading Costs', icon: DollarSign },
  { id: 'tax', label: 'Tax & CGT', icon: PiggyBank },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>('trading');
  const { lightMode, toggleLightMode } = useSettingsStore();

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/20 flex items-center justify-center">
          <Settings size={18} className="text-indigo-400" />
        </div>
        <div>
          <h1 className="text-white text-xl font-bold">Settings</h1>
          <p className="text-slate-500 text-sm mt-0.5">Configure trading costs and tax preferences</p>
        </div>
      </div>

      {/* Appearance */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5">
        <h3 className="text-slate-200 font-semibold text-sm mb-4">Appearance</h3>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-slate-200 text-sm font-medium">
              {lightMode ? 'Light Mode' : 'Dark Mode'}
            </p>
            <p className="text-slate-500 text-xs mt-0.5">Switch between dark and light theme</p>
          </div>
          <button
            onClick={toggleLightMode}
            className={clsx(
              'relative inline-flex items-center h-7 w-13 rounded-full transition-all shrink-0 focus:outline-none',
              lightMode ? 'bg-indigo-500' : 'bg-slate-700'
            )}
            style={{ width: '52px' }}
            title={lightMode ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            <span className={clsx(
              'inline-flex items-center justify-center w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform',
              lightMode ? 'translate-x-7' : 'translate-x-1'
            )}>
              {lightMode
                ? <Sun size={11} className="text-indigo-500" />
                : <Moon size={11} className="text-slate-600" />
              }
            </span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[#0F172A] border border-white/[0.06] rounded-xl p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={clsx(
              'flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all',
              activeTab === id
                ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/20'
                : 'text-slate-400 hover:text-slate-200'
            )}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'trading' && <TradingCostsTab />}
      {activeTab === 'tax' && <TaxCGTTab />}

      {/* Notes */}
      <NotesSection />

      {/* Force reload (useful for iPhone web clip) */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-slate-200 text-sm font-medium">Reload App</p>
            <p className="text-slate-500 text-xs mt-0.5">Force a full refresh to pick up the latest version</p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-4 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-slate-400 hover:text-slate-200 rounded-lg text-sm font-medium transition-all shrink-0"
          >
            <RotateCcw size={14} /> Reload
          </button>
        </div>
      </div>

      {/* Version */}
      <div className="pt-2 pb-4 text-center">
        <p className="text-slate-700 text-xs">Invest-In-It v{APP_VERSION}</p>
      </div>
    </div>
  );
}
