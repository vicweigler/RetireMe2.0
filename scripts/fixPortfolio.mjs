/**
 * One-shot script: patches vicweigler@gmail.com's Firestore portfolio to the
 * correct 5-stock holdings bought at real 28 May 2026 opening prices with a
 * £1,000 starting balance, and seeds the "over time" chart start date.
 *
 * Usage: node scripts/fixPortfolio.mjs
 * Requires: firebase-tools logged in (firebase login), or GOOGLE_APPLICATION_CREDENTIALS set.
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

process.env.GOOGLE_CLOUD_PROJECT = 'invest-in-it';

const admin = require('../functions/node_modules/firebase-admin');

// Use application default credentials (firebase-tools login)
admin.initializeApp({
  projectId: 'invest-in-it',
});

const auth = admin.auth();
const db = admin.firestore();

const TARGET_EMAIL = 'vicweigler@gmail.com';
const INITIAL_BALANCE = 1000;
const BUY_DATE = '2026-05-28T08:00:00.000Z';

// Real Yahoo Finance opening prices on 28 May 2026 (pence)
const buys = [
  { companyId: '20', symbol: 'STAN', companyName: 'Standard Chartered', sector: 'Financials',   openPrice: 1950   },
  { companyId: '48', symbol: 'RTO',  companyName: 'Rentokil Initial',    sector: 'Industrials',  openPrice: 462.1  },
  { companyId: '52', symbol: 'EZJ',  companyName: 'EasyJet',             sector: 'Industrials',  openPrice: 386    },
  { companyId: '49', symbol: 'WEIR', companyName: 'Weir Group',          sector: 'Industrials',  openPrice: 2490   },
  { companyId: '87', symbol: 'BBOX', companyName: 'Tritax Big Box REIT', sector: 'Real Estate',  openPrice: 151.4  },
];

let totalSpent = 0;
const holdings = [];
const transactions = [];

for (const b of buys) {
  const shares = Math.floor(20000 / b.openPrice); // floor(£200 / price in pence)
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
  console.log(`  ${b.symbol}: ${shares} shares @ ${b.openPrice}p = £${tradeValue.toFixed(2)}`);
}

const cashBalance = Math.round((INITIAL_BALANCE - totalSpent) * 100) / 100;

console.log(`\nTotal spent: £${totalSpent.toFixed(2)}`);
console.log(`Cash remaining: £${cashBalance.toFixed(2)}`);

const portfolioDoc = {
  cashBalance,
  initialBalance: INITIAL_BALANCE,
  holdings,
  transactions,
  // Seed the opening snapshot so "Portfolio Value Over Time" starts 28 May 2026
  snapshots: [{ date: '2026-05-28', totalValue: INITIAL_BALANCE }],
  isInitialised: true,
};

const publicDoc = {
  displayName: 'vicweigler',
  initialBalance: INITIAL_BALANCE,
  cashBalance,
  holdings: holdings.map(h => ({
    companyId: h.companyId,
    symbol: h.symbol,
    companyName: h.companyName,
    sector: h.sector,
    shares: h.shares,
    avgBuyPrice: h.avgBuyPrice,
  })),
  updatedAt: new Date().toISOString(),
};

try {
  console.log(`\nLooking up UID for ${TARGET_EMAIL}…`);
  const userRecord = await auth.getUserByEmail(TARGET_EMAIL);
  const uid = userRecord.uid;
  console.log(`UID: ${uid}`);

  await db.collection('portfolios').doc(uid).set(portfolioDoc);
  console.log('✓ portfolios/' + uid + ' written');

  await db.collection('public_portfolios').doc(uid).set(publicDoc);
  console.log('✓ public_portfolios/' + uid + ' written');

  console.log('\nDone — portfolio fixed in Firestore.');
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
}
