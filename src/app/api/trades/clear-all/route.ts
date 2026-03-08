import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// DELETE - Clear all trades and daily summaries
export async function DELETE() {
  try {
    // Delete all daily summaries first
    await db.dailySummary.deleteMany({});
    
    // Delete all trades
    await db.trade.deleteMany({});
    
    return NextResponse.json({ success: true, message: 'All trades cleared' });
  } catch (error) {
    console.error('Error clearing all trades:', error);
    return NextResponse.json({ error: 'Failed to clear trades' }, { status: 500 });
  }
}
