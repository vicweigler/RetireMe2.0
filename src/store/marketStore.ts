import { create } from 'zustand';
import { StockData } from '../types';
import { FTSE100_COMPANIES } from '../data/companies';
import { buildStockData } from '../data/generator';
import { fetchRealQuotes, fetchFundamentals, fetchStockHistory, FundamentalData } from '../services/marketData';
import { PricePoint } from '../types';

interface MarketState {
  stocks: StockData[];
  fundamentals: Record<string, FundamentalData>;
  fundamentalsStatus: 'idle' | 'loading' | 'loaded' | 'error';
  lastUpdated: Date;
  isLoaded: boolean;
  isLive: boolean;
  loadingHistory: Set<string>;
  loadMarket: () => void;
  loadStockHistory: (symbol: string) => void;
}

export const useMarketStore = create<MarketState>((set, get) => ({
  stocks: [],
  fundamentals: {},
  fundamentalsStatus: 'idle',
  lastUpdated: new Date(),
  isLoaded: false,
  isLive: false,
  loadingHistory: new Set<string>(),

  loadMarket: () => {
    // Render immediately with static data so the UI isn't blank
    const stocks = FTSE100_COMPANIES.map(c => buildStockData(c));
    set({ stocks, isLoaded: true, lastUpdated: new Date() });

    // Fetch real prices in the background and patch the store
    const symbols = FTSE100_COMPANIES.map(c => c.symbol);
    fetchRealQuotes(symbols).then(quotes => {
      if (quotes.size === 0) return;

      const updatedCompanies = FTSE100_COMPANIES.map(c => {
        const q = quotes.get(c.symbol);
        if (!q) return c;
        return {
          ...c,
          currentPrice: q.currentPrice,
          dayPerf: q.dayPerf,
          ...(q.marketCap != null && { marketCap: q.marketCap }),
          ...(q.peRatio !== undefined && { peRatio: q.peRatio }),
          ...(q.dividendYield !== undefined && { dividendYield: q.dividendYield }),
        };
      });

      const updatedStocks = updatedCompanies.map(c => buildStockData(c));
      set({ stocks: updatedStocks, isLive: true, lastUpdated: new Date() });

      // After prices are in, fetch real fundamentals for the top candidates
      // so the Stock Scan modal has real data ready when the user opens it.
      // Sort by dayPerf (real from Yahoo quotes) — threeMonthPerf is 0 for all
      // stocks until a user visits each individual stock page.
      set({ fundamentalsStatus: 'loading' });
      const topSymbols = [...updatedStocks]
        .sort((a, b) => b.dayPerf - a.dayPerf)
        .slice(0, 30)
        .map(s => `${s.symbol}.L`);

      fetchFundamentals(topSymbols)
        .then(fundamentals => set({ fundamentals, fundamentalsStatus: 'loaded' }))
        .catch(() => set({ fundamentalsStatus: 'error' }));

    }).catch(err => {
      console.warn('[marketStore] Real price fetch failed, using static data.', err);
    });
  },

  loadStockHistory: (symbol: string) => {
    const { loadingHistory, stocks } = get();
    const stock = stocks.find(s => s.symbol === symbol);
    // Skip if already loaded or currently fetching
    if (!stock || stock.yearlyData.length > 0 || loadingHistory.has(symbol)) return;

    set(s => ({ loadingHistory: new Set([...s.loadingHistory, symbol]) }));

    fetchStockHistory(symbol).then((yearlyData: PricePoint[]) => {
      if (yearlyData.length === 0) return;

      const sixMonthData = yearlyData.slice(Math.max(0, yearlyData.length - 130));
      const threeMonthData = yearlyData.slice(Math.max(0, yearlyData.length - 65));
      const monthlyData = yearlyData.slice(Math.max(0, yearlyData.length - 22));
      const weeklyData = yearlyData.slice(Math.max(0, yearlyData.length - 5));

      const prices = yearlyData.map((p: PricePoint) => p.price);
      const high52w = Math.max(...prices);
      const low52w = Math.min(...prices);

      const cur = yearlyData[yearlyData.length - 1]?.price ?? 0;
      const p6m = sixMonthData[0]?.price ?? cur;
      const p3m = threeMonthData[0]?.price ?? cur;

      set(state => ({
        loadingHistory: new Set([...state.loadingHistory].filter(s => s !== symbol)),
        stocks: state.stocks.map(s =>
          s.symbol !== symbol ? s : {
            ...s,
            yearlyData,
            sixMonthData,
            threeMonthData,
            monthlyData,
            weeklyData,
            high52w,
            low52w,
            threeMonthPerf: p3m ? ((cur - p3m) / p3m) * 100 : 0,
            sixMonthPerf: p6m ? ((cur - p6m) / p6m) * 100 : 0,
          }
        ),
      }));
    }).catch(() => {
      set(s => ({ loadingHistory: new Set([...s.loadingHistory].filter(x => x !== symbol)) }));
    });
  },

}));

// Derived selectors
export const selectTopGainers = (stocks: StockData[], n = 5) =>
  [...stocks].sort((a, b) => b.dayPerf - a.dayPerf).slice(0, n);

export const selectTopDecliners = (stocks: StockData[], n = 5) =>
  [...stocks].sort((a, b) => a.dayPerf - b.dayPerf).slice(0, n);

export const selectBySymbol = (stocks: StockData[], symbol: string) =>
  stocks.find(s => s.symbol === symbol);

export const ftse100IndexLevel = (stocks: StockData[]): number => {
  // Weighted average of day performance to derive index level
  const base = 8285;
  if (stocks.length === 0) return base;
  const avgPerf = stocks.reduce((sum, s) => sum + s.dayPerf, 0) / stocks.length;
  return Math.round((base * (1 + avgPerf / 100)) * 10) / 10;
};
