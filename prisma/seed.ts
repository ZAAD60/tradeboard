import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Clear existing data
  await prisma.trade.deleteMany();
  await prisma.dailySummary.deleteMany();

  // Generate sample trades for the past 30 days
  const trades = [];
  const today = new Date();
  
  // Sample trading data with realistic P&L values
  const sampleData = [
    { date: -30, pnl: 308.44, symbol: 'ES', side: 'long', entry: 4500, exit: 4506, qty: 1 },
    { date: -29, pnl: 312.22, symbol: 'NQ', side: 'long', entry: 15800, exit: 15812, qty: 1 },
    { date: -28, pnl: -224.10, symbol: 'ES', side: 'short', entry: 4510, exit: 4514.5, qty: 1 },
    { date: -27, pnl: 329.17, symbol: 'CL', side: 'long', entry: 78.50, exit: 79.20, qty: 5 },
    { date: -26, pnl: 306.23, symbol: 'ES', side: 'long', entry: 4505, exit: 4511, qty: 1 },
    { date: -25, pnl: 314.40, symbol: 'GC', side: 'long', entry: 1950, exit: 1956, qty: 1 },
    { date: -24, pnl: -189.50, symbol: 'NQ', side: 'short', entry: 15820, exit: 15825, qty: 2 },
    { date: -23, pnl: 229.41, symbol: 'ES', side: 'long', entry: 4498, exit: 4503, qty: 1 },
    { date: -22, pnl: 315.33, symbol: 'CL', side: 'long', entry: 77.80, exit: 78.40, qty: 5 },
    { date: -21, pnl: 320.38, symbol: 'NQ', side: 'long', entry: 15750, exit: 15765, qty: 1 },
    { date: -20, pnl: -163.90, symbol: 'ES', side: 'short', entry: 4502, exit: 4505, qty: 2 },
    { date: -19, pnl: 184.00, symbol: 'GC', side: 'long', entry: 1945, exit: 1949, qty: 1 },
    { date: -18, pnl: 275.50, symbol: 'ES', side: 'long', entry: 4490, exit: 4495.5, qty: 1 },
    { date: -17, pnl: -245.80, symbol: 'NQ', side: 'short', entry: 15780, exit: 15788, qty: 1 },
    { date: -16, pnl: 198.25, symbol: 'CL', side: 'long', entry: 76.90, exit: 77.30, qty: 5 },
    { date: -15, pnl: 387.15, symbol: 'ES', side: 'long', entry: 4485, exit: 4492, qty: 1 },
    { date: -14, pnl: -156.40, symbol: 'GC', side: 'short', entry: 1955, exit: 1958, qty: 1 },
    { date: -13, pnl: 412.80, symbol: 'NQ', side: 'long', entry: 15720, exit: 15740, qty: 1 },
    { date: -12, pnl: 289.60, symbol: 'ES', side: 'long', entry: 4478, exit: 4484, qty: 1 },
    { date: -11, pnl: -198.25, symbol: 'CL', side: 'short', entry: 77.50, exit: 77.90, qty: 5 },
    { date: -10, pnl: 356.90, symbol: 'ES', side: 'long', entry: 4470, exit: 4477, qty: 1 },
    { date: -9, pnl: 267.45, symbol: 'NQ', side: 'long', entry: 15690, exit: 15705, qty: 1 },
    { date: -8, pnl: -287.30, symbol: 'ES', side: 'short', entry: 4480, exit: 4486, qty: 1 },
    { date: -7, pnl: 445.20, symbol: 'GC', side: 'long', entry: 1940, exit: 1948, qty: 2 },
    { date: -6, pnl: 178.90, symbol: 'CL', side: 'long', entry: 76.50, exit: 76.85, qty: 5 },
    { date: -5, pnl: 392.55, symbol: 'ES', side: 'long', entry: 4465, exit: 4473, qty: 1 },
    { date: -4, pnl: -134.60, symbol: 'NQ', side: 'short', entry: 15710, exit: 15715, qty: 2 },
    { date: -3, pnl: 425.80, symbol: 'ES', side: 'long', entry: 4460, exit: 4468.5, qty: 1 },
    { date: -2, pnl: 312.75, symbol: 'GC', side: 'long', entry: 1935, exit: 1942, qty: 1 },
    { date: -1, pnl: 187.40, symbol: 'CL', side: 'long', entry: 76.20, exit: 76.55, qty: 5 },
    { date: 0, pnl: 256.30, symbol: 'ES', side: 'long', entry: 4455, exit: 4460, qty: 1 },
  ];

  // Skip weekends for realistic trading data
  const isWeekend = (date: Date) => {
    const day = date.getDay();
    return day === 0 || day === 6;
  };

  for (const data of sampleData) {
    const tradeDate = new Date(today);
    tradeDate.setDate(tradeDate.getDate() + data.date);
    
    // Skip if weekend
    if (isWeekend(tradeDate)) continue;
    
    trades.push({
      date: tradeDate,
      symbol: data.symbol,
      side: data.side,
      entryPrice: data.entry,
      exitPrice: data.exit,
      quantity: data.qty,
      pnl: data.pnl,
      notes: `${data.side === 'long' ? 'Long' : 'Short'} position on ${data.symbol}`,
    });
  }

  // Create trades
  for (const trade of trades) {
    await prisma.trade.create({
      data: trade,
    });
  }

  // Create daily summaries
  const dailyPnls = new Map<string, { totalPnl: number; count: number; wins: number; losses: number }>();
  
  for (const trade of trades) {
    const dateKey = trade.date.toISOString().split('T')[0];
    const existing = dailyPnls.get(dateKey) || { totalPnl: 0, count: 0, wins: 0, losses: 0 };
    
    existing.totalPnl += trade.pnl;
    existing.count += 1;
    if (trade.pnl >= 0) existing.wins += 1;
    else existing.losses += 1;
    
    dailyPnls.set(dateKey, existing);
  }

  for (const [dateStr, data] of dailyPnls) {
    await prisma.dailySummary.create({
      data: {
        date: new Date(dateStr),
        totalPnl: data.totalPnl,
        tradeCount: data.count,
        winCount: data.wins,
        lossCount: data.losses,
      },
    });
  }

  console.log(`Created ${trades.length} trades and ${dailyPnls.size} daily summaries`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
