import React, { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import { Shield, Trash2, RefreshCw, Users, TrendingUp, TrendingDown, AlertTriangle, RotateCcw } from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { useMarketStore } from '../store/marketStore';
import { usePortfolioStore } from '../store/portfolioStore';
import { savePortfolio, savePublicProfile, PublicProfile } from '../lib/firestoreSync';
import clsx from 'clsx';

const ADMIN_EMAIL = 'vicweigler@gmail.com';

interface UserRow extends PublicProfile {
  liveValue: number;
  pnl: number;
  pnlPct: number;
}

export default function AdminPage() {
  const { user } = useAuthStore();
  const { stocks } = useMarketStore();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmUid, setConfirmUid] = useState<string | null>(null);
  const [fixingPortfolio, setFixingPortfolio] = useState(false);
  const [fixResult, setFixResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Guard — only admin can use this page
  if (!user || user.email !== ADMIN_EMAIL) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Shield size={40} className="text-red-500 mx-auto mb-3" />
          <p className="text-red-400 font-semibold">Access denied.</p>
        </div>
      </div>
    );
  }

  /**
   * Writes the correct 5-stock portfolio for vicweigler@gmail.com based on
   * real opening prices from 28 May 2026. Uses whole shares (floor) per £200.
   * No commission — matches the app's £0 default fee setting.
   */
  async function fixMyPortfolio() {
    if (!user) return;
    setFixingPortfolio(true);
    setFixResult(null);
    try {
      // Real Yahoo Finance opening prices on 28 May 2026 (pence)
      const buys = [
        { companyId: '20', symbol: 'STAN', companyName: 'Standard Chartered', sector: 'Financials',  openPrice: 1950 },
        { companyId: '48', symbol: 'RTO',  companyName: 'Rentokil Initial',   sector: 'Industrials', openPrice: 462.1 },
        { companyId: '52', symbol: 'EZJ',  companyName: 'EasyJet',            sector: 'Industrials', openPrice: 386 },
        { companyId: '49', symbol: 'WEIR', companyName: 'Weir Group',         sector: 'Industrials', openPrice: 2490 },
        { companyId: '87', symbol: 'BBOX', companyName: 'Tritax Big Box REIT',sector: 'Real Estate',  openPrice: 151.4 },
      ] as const;

      const INITIAL_BALANCE = 1000;
      const BUY_DATE = '2026-05-28T08:00:00.000Z';

      let totalSpent = 0;
      const holdings: object[] = [];
      const transactions: object[] = [];

      for (const b of buys) {
        const shares = Math.floor(20000 / b.openPrice); // floor(£200 / price)
        const tradeValue = (shares * b.openPrice) / 100; // GBP
        totalSpent += tradeValue;
        const tx = {
          id: `tx-may28-${b.symbol.toLowerCase()}`,
          companyId: b.companyId,
          symbol: b.symbol,
          companyName: b.companyName,
          type: 'BUY',
          shares,
          pricePerShare: b.openPrice,
          totalValue: tradeValue,
          timestamp: BUY_DATE,
          fees: 0,
        };
        holdings.push({
          companyId: b.companyId,
          symbol: b.symbol,
          companyName: b.companyName,
          sector: b.sector,
          shares,
          avgBuyPrice: b.openPrice,
          transactions: [tx],
        });
        transactions.push(tx);
      }

      const cashBalance = Math.round((INITIAL_BALANCE - totalSpent) * 100) / 100;

      const portfolioDoc = {
        cashBalance,
        initialBalance: INITIAL_BALANCE,
        holdings,
        transactions,
        // Seed an opening snapshot at the buy date so the "Portfolio Value Over
        // Time" chart starts from 28 May 2026 at the full initial balance.
        snapshots: [{ date: '2026-05-28', totalValue: INITIAL_BALANCE }],
        isInitialised: true,
      };

      await savePortfolio(user.uid, portfolioDoc);
      await savePublicProfile(user.uid, {
        displayName: user.displayName || user.email?.split('@')[0] || 'Admin',
        initialBalance: INITIAL_BALANCE,
        cashBalance,
        holdings: holdings.map((h: any) => ({
          companyId: h.companyId,
          symbol: h.symbol,
          companyName: h.companyName,
          sector: h.sector,
          shares: h.shares,
          avgBuyPrice: h.avgBuyPrice,
        })),
        updatedAt: new Date().toISOString(),
      });

      // Immediately push the new data into the local Zustand store so the
      // UI updates without waiting for the Firestore snapshot round-trip.
      usePortfolioStore.getState()._loadState(portfolioDoc as any);

      setFixResult({ ok: true, msg: `Portfolio fixed ✓  5 holdings · £${cashBalance.toFixed(2)} cash remaining` });
    } catch (e: any) {
      setFixResult({ ok: false, msg: e.message ?? 'Unknown error' });
    } finally {
      setFixingPortfolio(false);
    }
  }

  async function loadUsers() {
    setLoading(true);
    setError(null);
    try {
      const snap = await getDocs(collection(db, 'public_portfolios'));
      const profiles = snap.docs.map(d => ({ uid: d.id, ...d.data() } as PublicProfile));
      const rows: UserRow[] = profiles.map(p => {
        const hv = p.holdings.reduce((sum, h) => {
          const stock = stocks.find(s => s.id === h.companyId);
          return sum + (stock ? (h.shares * stock.currentPrice) / 100 : 0);
        }, 0);
        const liveValue = p.cashBalance + hv;
        const pnl = liveValue - p.initialBalance;
        const pnlPct = p.initialBalance > 0 ? (pnl / p.initialBalance) * 100 : 0;
        return { ...p, liveValue, pnl, pnlPct };
      }).sort((a, b) => b.pnlPct - a.pnlPct);
      setUsers(rows);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadUsers(); }, []);

  async function handleDelete(uid: string) {
    setDeleting(uid);
    setConfirmUid(null);
    try {
      const token = await auth.currentUser!.getIdToken();
      const res = await fetch(
        'https://us-central1-invest-in-it.cloudfunctions.net/deleteUser',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ uid }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error ?? res.statusText);
      }
      setUsers(prev => prev.filter(u => u.uid !== uid));
    } catch (e: any) {
      alert(`Delete failed: ${e.message}`);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/20 flex items-center justify-center">
            <Shield size={18} className="text-red-400" />
          </div>
          <div>
            <h1 className="text-white text-xl font-bold">Admin Panel</h1>
            <p className="text-slate-500 text-sm">Manage all users</p>
          </div>
        </div>
        <button
          onClick={loadUsers}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-slate-400 hover:text-slate-200 rounded-lg text-xs font-medium transition-all disabled:opacity-40"
        >
          <RefreshCw size={13} className={clsx(loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Users size={13} className="text-slate-500" />
            <p className="text-slate-500 text-xs uppercase tracking-wider">Total Users</p>
          </div>
          <p className="text-white font-mono font-bold text-2xl">{users.length}</p>
        </div>
        <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp size={13} className="text-slate-500" />
            <p className="text-slate-500 text-xs uppercase tracking-wider">Profitable</p>
          </div>
          <p className="text-emerald-400 font-mono font-bold text-2xl">{users.filter(u => u.pnl >= 0).length}</p>
        </div>
        <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl p-4 col-span-2 sm:col-span-1">
          <div className="flex items-center gap-2 mb-1">
            <TrendingDown size={13} className="text-slate-500" />
            <p className="text-slate-500 text-xs uppercase tracking-wider">In Loss</p>
          </div>
          <p className="text-red-400 font-mono font-bold text-2xl">{users.filter(u => u.pnl < 0).length}</p>
        </div>
      </div>

      {/* Users table */}
      <div className="bg-[#0F172A] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06]">
          <h2 className="text-slate-200 font-semibold text-sm">All Users</h2>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-5 text-red-400 text-sm">
            <AlertTriangle size={15} />
            {error}
          </div>
        )}

        {!loading && !error && users.length === 0 && (
          <p className="text-slate-500 text-sm text-center py-12">No users found.</p>
        )}

        {!loading && !error && users.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                  {['#', 'User', 'UID', 'Holdings', 'Cash', 'Live Value', 'Return', 'P&L', 'Last Updated', ''].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {users.map((u, i) => {
                  const isMe = u.uid === user.uid;
                  const avatarColor = ['#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#3B82F6'][
                    u.displayName.charCodeAt(0) % 6
                  ];
                  const isConfirming = confirmUid === u.uid;
                  const isDeleting = deleting === u.uid;

                  return (
                    <tr key={u.uid} className={clsx('transition-colors', isMe && 'bg-violet-500/[0.04]')}>
                      <td className="px-4 py-3 text-slate-500 font-mono text-xs">{i + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: `${avatarColor}30`, border: `1px solid ${avatarColor}50` }}>
                            {u.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-white text-xs font-semibold">{u.displayName}</p>
                            {isMe && <span className="text-[9px] bg-violet-500/20 text-violet-400 px-1 py-0.5 rounded font-semibold">You</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-slate-600 font-mono text-[10px]">{u.uid.slice(0, 12)}…</span>
                      </td>
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">{u.holdings.length}</td>
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">£{u.cashBalance.toFixed(2)}</td>
                      <td className="px-4 py-3 text-white font-mono text-xs font-semibold">£{u.liveValue.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={clsx('font-mono text-xs font-bold', u.pnlPct >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                          {u.pnlPct >= 0 ? '+' : ''}{u.pnlPct.toFixed(2)}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={clsx('font-mono text-xs font-semibold', u.pnl >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                          {u.pnl >= 0 ? '+' : ''}£{Math.abs(u.pnl).toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-[10px] whitespace-nowrap">
                        {new Date(u.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-4 py-3">
                        {isMe ? (
                          <span className="text-slate-700 text-[10px]">—</span>
                        ) : isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleDelete(u.uid)}
                              disabled={isDeleting}
                              className="px-2 py-1 bg-red-500 hover:bg-red-400 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-40"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmUid(null)}
                              className="px-2 py-1 bg-white/[0.06] hover:bg-white/[0.10] text-slate-400 text-[10px] font-bold rounded-lg transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmUid(u.uid)}
                            disabled={isDeleting}
                            title={`Delete ${u.displayName}`}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-40"
                          >
                            {isDeleting ? (
                              <RefreshCw size={13} className="animate-spin" />
                            ) : (
                              <Trash2 size={13} />
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Fix My Portfolio */}
      <div className="bg-[#0F172A] border border-amber-500/20 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <RotateCcw size={15} className="text-amber-400" />
          <h2 className="text-amber-300 font-semibold text-sm">Fix My Portfolio</h2>
        </div>
        <p className="text-slate-500 text-xs leading-relaxed">
          Resets <strong className="text-slate-400">your own</strong> portfolio to 5 holdings bought at real Yahoo Finance
          opening prices on <strong className="text-slate-400">28 May 2026</strong> — £200 of each (whole shares, £0 commission).
          Starting balance £1,000.
        </p>
        <div className="grid grid-cols-5 gap-2 text-[10px] text-slate-500 font-mono">
          {[['STAN','1950p','10 shares'],['RTO','462.1p','43 shares'],['EZJ','386p','51 shares'],['WEIR','2490p','8 shares'],['BBOX','151.4p','132 shares']].map(([sym, price, sh]) => (
            <div key={sym} className="bg-white/[0.03] rounded-lg p-2 text-center">
              <p className="text-slate-300 font-bold">{sym}</p>
              <p>{price}</p>
              <p className="text-slate-600">{sh}</p>
            </div>
          ))}
        </div>
        <button
          onClick={fixMyPortfolio}
          disabled={fixingPortfolio}
          className="flex items-center gap-1.5 px-4 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 hover:text-amber-200 rounded-lg text-xs font-semibold transition-all disabled:opacity-40"
        >
          <RotateCcw size={13} className={clsx(fixingPortfolio && 'animate-spin')} />
          {fixingPortfolio ? 'Fixing…' : 'Fix My Portfolio'}
        </button>
        {fixResult && (
          <p className={clsx('text-xs font-mono', fixResult.ok ? 'text-emerald-400' : 'text-red-400')}>
            {fixResult.msg}
          </p>
        )}
      </div>

      <p className="text-slate-700 text-[10px]">
        Deleting a user removes their Firebase Auth account and all Firestore data (portfolio, settings, public profile) permanently.
      </p>
    </div>
  );
}
