import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET - Export all trades as CSV
export async function GET() {
  try {
    const trades = await db.trade.findMany({
      orderBy: { date: 'asc' },
    });
    
    // CSV Header
    const headers = ['id', 'date', 'symbol', 'side', 'entryPrice', 'exitPrice', 'quantity', 'pnl', 'notes', 'screenshot', 'createdAt', 'updatedAt'];
    
    // CSV Rows
    const csvRows = [
      headers.join(','), // Header row
      ...trades.map(trade => 
        headers.map(header => {
          let value = trade[header as keyof typeof trade];
          if (value instanceof Date) {
            value = value.toISOString();
          }
          if (value === null || value === undefined) {
            return '';
          }
          // Escape quotes and wrap in quotes if contains comma or quote
          const stringValue = String(value);
          if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
            return `"${stringValue.replace(/"/g, '""')}"`;
          }
          return stringValue;
        }).join(',')
      )
    ];
    
    const csv = csvRows.join('\n');
    
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="trades-export.csv"',
      },
    });
  } catch (error) {
    console.error('Error exporting trades:', error);
    return NextResponse.json({ error: 'Failed to export trades' }, { status: 500 });
  }
}
