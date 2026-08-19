const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();

// yahoo-finance2 v3 requires class instantiation
const YahooFinance = require('yahoo-finance2').default;
const yf = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });

const CORS_OPTIONS = { cors: ['*'] };

/**
 * GET /chart?symbol=STAN.L&from=2025-06-03
 * Returns real 1-year daily OHLCV history for a single stock.
 */
exports.chart = onRequest(CORS_OPTIONS, async (req, res) => {
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }

  const symbol = (req.query.symbol ?? '').toString();
  if (!symbol) { res.status(400).json({ error: 'No symbol provided' }); return; }

  const from = (req.query.from ?? new Date(Date.now() - 366 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]).toString();

  try {
    const result = await yf.chart(symbol, { period1: from, interval: '1d' });
    const quotes = (result.quotes ?? [])
      .filter(q => q.close != null)
      .map(q => ({
        date: new Date(q.date).toISOString().split('T')[0],
        price: Math.round(q.close * 100) / 100,
        open: Math.round((q.open ?? q.close) * 100) / 100,
        high: Math.round((q.high ?? q.close) * 100) / 100,
        low: Math.round((q.low ?? q.close) * 100) / 100,
        volume: Math.round((q.volume ?? 0) / 1e5) / 10,
      }));
    res.json({ quotes });
  } catch (err) {
    console.error('[chart]', err);
    res.status(500).json({ error: String(err) });
  }
});

/**
 * GET /quotes?symbols=LLOY.L,AZN.L,...
 * Returns Yahoo Finance quote data in the same shape as the Vite dev proxy.
 */
exports.quotes = onRequest(CORS_OPTIONS, async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  const symbolsParam = (req.query.symbols ?? '').toString();
  const symbols = symbolsParam.split(',').filter(Boolean);

  if (symbols.length === 0) {
    res.status(400).json({ error: 'No symbols provided' });
    return;
  }

  try {
    const quotes = await yf.quote(symbols, {
      fields: [
        'regularMarketPrice',
        'regularMarketChangePercent',
        'marketCap',
        'trailingPE',
        'trailingAnnualDividendYield',
        'currency',
      ],
    });

    const result = Array.isArray(quotes) ? quotes : [quotes];
    res.json({ quoteResponse: { result } });
  } catch (err) {
    console.error('[quotes]', err);
    res.status(500).json({ error: String(err) });
  }
});

/**
 * GET /fundamentals?symbols=AZN.L,LLOY.L,...
 * Returns Yahoo Finance quoteSummary (financialData + defaultKeyStatistics)
 * for real fundamental data used by the Stock Scan scoring engine.
 */
exports.fundamentals = onRequest({ ...CORS_OPTIONS, timeoutSeconds: 120, memory: '256MiB' }, async (req, res) => {
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }

    const symbolsParam = (req.query.symbols ?? '').toString();
    const symbols = symbolsParam.split(',').filter(Boolean);

    if (symbols.length === 0) {
      res.status(400).json({ error: 'No symbols provided' });
      return;
    }

    // Fetch quoteSummary in parallel batches of 5 to avoid rate limits
    const BATCH = 5;
    const results = [];

    for (let i = 0; i < symbols.length; i += BATCH) {
      const chunk = symbols.slice(i, i + BATCH);
      const settled = await Promise.allSettled(
        chunk.map(sym =>
          yf.quoteSummary(sym, { modules: ['financialData', 'defaultKeyStatistics'] })
            .then(data => ({ symbol: sym, ...data }))
        )
      );
      for (let j = 0; j < chunk.length; j++) {
        const r = settled[j];
        results.push(
          r.status === 'fulfilled'
            ? r.value
            : { symbol: chunk[j], error: true, reason: String(r.reason) }
        );
      }
    }

    res.json({ results });
  });

const ADMIN_EMAIL = 'vicweigler@gmail.com';

/**
 * POST /deleteUser  { uid }
 * Only callable by the admin account. Deletes the Firebase Auth user and all
 * their Firestore documents (portfolios, settings, public_portfolios).
 * Uses onRequest so CORS headers are always present, even on error responses.
 */
exports.deleteUser = onRequest({ invoker: 'public' }, async (req, res) => {
  // Set CORS headers on every response — must come before any early return
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // Verify Firebase ID token from Authorization header
  const authHeader = req.headers.authorization ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing auth token' });
    return;
  }
  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(authHeader.slice(7));
  } catch {
    res.status(401).json({ error: 'Invalid auth token' });
    return;
  }
  if (decoded.email !== ADMIN_EMAIL) {
    res.status(403).json({ error: 'Admin only' });
    return;
  }

  const { uid } = req.body ?? {};
  if (!uid || typeof uid !== 'string') {
    res.status(400).json({ error: 'uid required' });
    return;
  }
  if (uid === decoded.uid) {
    res.status(400).json({ error: 'Cannot delete your own account' });
    return;
  }

  const db = admin.firestore();
  await Promise.all([
    admin.auth().deleteUser(uid),
    db.collection('portfolios').doc(uid).delete(),
    db.collection('settings').doc(uid).delete(),
    db.collection('public_portfolios').doc(uid).delete(),
  ]);

  res.json({ success: true });
});
