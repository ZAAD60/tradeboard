import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

interface TradeAnalytics {
  totalWin: number;
  totalLoss: number;
  netPnl: number;
  tradeCount: number;
  winCount: number;
  lossCount: number;
  tradeWinPercent: number;
  dayWinPercent: number;
  dayWinCount: number;
  dayLossCount: number;
  avgWin: number;
  avgLoss: number;
  avgWinLossRatio: number;
  profitFactor: number;
  bestDay: {
    date: string;
    pnl: number;
  } | null;
  bestDayPercent: number;
  worstDay: {
    date: string;
    pnl: number;
  } | null;
  winStreak: number;
  lossStreak: number;
  currentStreak: number;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    
    let whereClause: any = {};
    
    if (startDate && endDate) {
      whereClause.date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }
    
    const trades = await db.trade.findMany({
      where: whereClause,
      orderBy: { date: 'asc' },
    });
    
    const dailySummaries = await db.dailySummary.findMany({
      where: startDate && endDate ? {
        date: {
          gte: new Date(startDate),
          lte: new Date(endDate),
        },
      } : {},
      orderBy: { date: 'asc' },
    });
    
    if (trades.length === 0) {
      const emptyAnalytics: TradeAnalytics = {
        totalWin: 0,
        totalLoss: 0,
        netPnl: 0,
        tradeCount: 0,
        winCount: 0,
        lossCount: 0,
        tradeWinPercent: 0,
        dayWinPercent: 0,
        dayWinCount: 0,
        dayLossCount: 0,
        avgWin: 0,
        avgLoss: 0,
        avgWinLossRatio: 0,
        profitFactor: 0,
        bestDay: null,
        bestDayPercent: 0,
        worstDay: null,
        winStreak: 0,
        lossStreak: 0,
        currentStreak: 0,
      };
      return NextResponse.json(emptyAnalytics);
    }
    
    // Calculate trade-based metrics
    const wins = trades.filter(t => t.pnl >= 0);
    const losses = trades.filter(t => t.pnl < 0);
    
    const totalWin = wins.reduce((sum, t) => sum + t.pnl, 0);
    const totalLoss = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
    const netPnl = totalWin - totalLoss;
    
    const avgWin = wins.length > 0 ? totalWin / wins.length : 0;
    const avgLoss = losses.length > 0 ? totalLoss / losses.length : 0;
    const avgWinLossRatio = avgLoss > 0 ? avgWin / avgLoss : 0;
    
    const profitFactor = totalLoss > 0 ? totalWin / totalLoss : totalWin > 0 ? Infinity : 0;
    
    // Calculate day-based metrics
    const winningDays = dailySummaries.filter(d => d.totalPnl >= 0);
    const losingDays = dailySummaries.filter(d => d.totalPnl < 0);
    const dayWinPercent = dailySummaries.length > 0 
      ? (winningDays.length / dailySummaries.length) * 100 
      : 0;
    
    // Best and worst days
    const sortedByPnl = [...dailySummaries].sort((a, b) => b.totalPnl - a.totalPnl);
    const bestDay = sortedByPnl[0] ? {
      date: sortedByPnl[0].date.toISOString(),
      pnl: sortedByPnl[0].totalPnl,
    } : null;
    
    const worstDay = sortedByPnl[sortedByPnl.length - 1] ? {
      date: sortedByPnl[sortedByPnl.length - 1].date.toISOString(),
      pnl: sortedByPnl[sortedByPnl.length - 1].totalPnl,
    } : null;
    
    const bestDayPercent = netPnl > 0 && bestDay ? (bestDay.pnl / netPnl) * 100 : 0;
    
    // Calculate streaks
    let winStreak = 0;
    let lossStreak = 0;
    let currentStreak = 0;
    let tempWinStreak = 0;
    let tempLossStreak = 0;
    
    const sortedSummaries = [...dailySummaries].sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    
    for (let i = 0; i < sortedSummaries.length; i++) {
      const day = sortedSummaries[i];
      if (day.totalPnl >= 0) {
        tempWinStreak++;
        tempLossStreak = 0;
        currentStreak = tempWinStreak;
      } else {
        tempLossStreak++;
        tempWinStreak = 0;
        currentStreak = -tempLossStreak;
      }
      winStreak = Math.max(winStreak, tempWinStreak);
      lossStreak = Math.max(lossStreak, tempLossStreak);
    }
    
    const analytics: TradeAnalytics = {
      totalWin,
      totalLoss,
      netPnl,
      tradeCount: trades.length,
      winCount: wins.length,
      lossCount: losses.length,
      tradeWinPercent: trades.length > 0 ? (wins.length / trades.length) * 100 : 0,
      dayWinPercent,
      dayWinCount: winningDays.length,
      dayLossCount: losingDays.length,
      avgWin,
      avgLoss,
      avgWinLossRatio,
      profitFactor: profitFactor === Infinity ? 999.99 : profitFactor,
      bestDay,
      bestDayPercent,
      worstDay,
      winStreak,
      lossStreak,
      currentStreak,
    };
    
    return NextResponse.json(analytics);
  } catch (error) {
    console.error('Error calculating analytics:', error);
    return NextResponse.json({ error: 'Failed to calculate analytics' }, { status: 500 });
  }
}
