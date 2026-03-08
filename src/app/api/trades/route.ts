import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET - Fetch all trades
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
      orderBy: { date: 'desc' },
    });
    
    return NextResponse.json(trades);
  } catch (error) {
    console.error('Error fetching trades:', error);
    return NextResponse.json({ error: 'Failed to fetch trades' }, { status: 500 });
  }
}

// POST - Create a new trade
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { date, symbol, side, pnl, notes, screenshot } = body;
    
    const trade = await db.trade.create({
      data: {
        date: new Date(date),
        symbol: symbol.toUpperCase(),
        side,
        entryPrice: 0,
        exitPrice: 0,
        quantity: 1,
        pnl: parseFloat(pnl),
        notes,
        screenshot,
      },
    });
    
    // Update or create daily summary
    const tradeDate = new Date(date);
    tradeDate.setHours(0, 0, 0, 0);
    
    const existingSummary = await db.dailySummary.findUnique({
      where: { date: tradeDate },
    });
    
    const isWin = parseFloat(pnl) >= 0;
    
    if (existingSummary) {
      await db.dailySummary.update({
        where: { date: tradeDate },
        data: {
          totalPnl: existingSummary.totalPnl + parseFloat(pnl),
          tradeCount: existingSummary.tradeCount + 1,
          winCount: existingSummary.winCount + (isWin ? 1 : 0),
          lossCount: existingSummary.lossCount + (isWin ? 0 : 1),
        },
      });
    } else {
      await db.dailySummary.create({
        data: {
          date: tradeDate,
          totalPnl: parseFloat(pnl),
          tradeCount: 1,
          winCount: isWin ? 1 : 0,
          lossCount: isWin ? 0 : 1,
        },
      });
    }
    
    return NextResponse.json(trade);
  } catch (error) {
    console.error('Error creating trade:', error);
    return NextResponse.json({ error: 'Failed to create trade' }, { status: 500 });
  }
}

// DELETE - Delete a trade
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Trade ID is required' }, { status: 400 });
    }
    
    const trade = await db.trade.findUnique({ where: { id } });
    
    if (!trade) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }
    
    // Update daily summary
    const tradeDate = new Date(trade.date);
    tradeDate.setHours(0, 0, 0, 0);
    
    const existingSummary = await db.dailySummary.findUnique({
      where: { date: tradeDate },
    });
    
    if (existingSummary) {
      const isWin = trade.pnl >= 0;
      const newTradeCount = existingSummary.tradeCount - 1;
      
      if (newTradeCount <= 0) {
        await db.dailySummary.delete({ where: { date: tradeDate } });
      } else {
        await db.dailySummary.update({
          where: { date: tradeDate },
          data: {
            totalPnl: existingSummary.totalPnl - trade.pnl,
            tradeCount: newTradeCount,
            winCount: existingSummary.winCount - (isWin ? 1 : 0),
            lossCount: existingSummary.lossCount - (isWin ? 0 : 1),
          },
        });
      }
    }
    
    await db.trade.delete({ where: { id } });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting trade:', error);
    return NextResponse.json({ error: 'Failed to delete trade' }, { status: 500 });
  }
}

// PUT - Update a trade
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, date, symbol, side, pnl, notes, screenshot } = body;
    
    if (!id) {
      return NextResponse.json({ error: 'Trade ID is required' }, { status: 400 });
    }
    
    const oldTrade = await db.trade.findUnique({ where: { id } });
    
    if (!oldTrade) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }
    
    const trade = await db.trade.update({
      where: { id },
      data: {
        date: new Date(date),
        symbol: symbol.toUpperCase(),
        side,
        entryPrice: 0,
        exitPrice: 0,
        quantity: 1,
        pnl: parseFloat(pnl),
        notes,
        screenshot,
      },
    });
    
    // Update summaries if date changed or P&L changed
    if (oldTrade.pnl !== parseFloat(pnl) || oldTrade.date.getTime() !== new Date(date).getTime()) {
      // Handle old date summary
      const oldDate = new Date(oldTrade.date);
      oldDate.setHours(0, 0, 0, 0);
      const oldSummary = await db.dailySummary.findUnique({ where: { date: oldDate } });
      
      if (oldSummary) {
        const wasWin = oldTrade.pnl >= 0;
        const newCount = oldSummary.tradeCount - 1;
        if (newCount <= 0) {
          await db.dailySummary.delete({ where: { date: oldDate } });
        } else {
          await db.dailySummary.update({
            where: { date: oldDate },
            data: {
              totalPnl: oldSummary.totalPnl - oldTrade.pnl,
              tradeCount: newCount,
              winCount: oldSummary.winCount - (wasWin ? 1 : 0),
              lossCount: oldSummary.lossCount - (wasWin ? 0 : 1),
            },
          });
        }
      }
      
      // Handle new date summary
      const newDate = new Date(date);
      newDate.setHours(0, 0, 0, 0);
      const newSummary = await db.dailySummary.findUnique({ where: { date: newDate } });
      const isWin = parseFloat(pnl) >= 0;
      
      if (newSummary) {
        await db.dailySummary.update({
          where: { date: newDate },
          data: {
            totalPnl: newSummary.totalPnl + parseFloat(pnl),
            tradeCount: newSummary.tradeCount + 1,
            winCount: newSummary.winCount + (isWin ? 1 : 0),
            lossCount: newSummary.lossCount + (isWin ? 0 : 1),
          },
        });
      } else {
        await db.dailySummary.create({
          data: {
            date: newDate,
            totalPnl: parseFloat(pnl),
            tradeCount: 1,
            winCount: isWin ? 1 : 0,
            lossCount: isWin ? 0 : 1,
          },
        });
      }
    }
    
    return NextResponse.json(trade);
  } catch (error) {
    console.error('Error updating trade:', error);
    return NextResponse.json({ error: 'Failed to update trade' }, { status: 500 });
  }
}
