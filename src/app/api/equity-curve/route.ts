import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const summaries = await db.dailySummary.findMany({
      orderBy: { date: 'asc' },
    });
    
    const equityCurve: { date: string; pnl: number; cumulative: number }[] = [];
    let cumulativePnl = 0;
    
    // Always start from 0 (one day before first trade)
    if (summaries.length > 0) {
      const firstDate = new Date(summaries[0].date);
      const startDate = new Date(firstDate);
      startDate.setDate(startDate.getDate() - 1);
      
      // Starting point at 0
      equityCurve.push({
        date: startDate.toISOString().split('T')[0],
        pnl: 0,
        cumulative: 0,
      });
      
      // Add each trading day's cumulative P&L
      for (const summary of summaries) {
        cumulativePnl += summary.totalPnl;
        equityCurve.push({
          date: summary.date.toISOString().split('T')[0],
          pnl: summary.totalPnl,
          cumulative: cumulativePnl,
        });
      }
    }
    
    return NextResponse.json({
      equityCurve,
      totalPnl: cumulativePnl,
    });
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
