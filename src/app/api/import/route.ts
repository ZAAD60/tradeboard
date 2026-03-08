import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// POST - Import trades from CSV
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    
    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim());
    
    if (lines.length < 2) {
      return NextResponse.json({ error: 'CSV file is empty or has no data rows' }, { status: 400 });
    }
    
    // Parse header
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    
    // Find column indices
    const dateIdx = headers.indexOf('date');
    const symbolIdx = headers.indexOf('symbol');
    const sideIdx = headers.indexOf('side');
    const pnlIdx = headers.indexOf('pnl');
    const notesIdx = headers.indexOf('notes');
    
    if (dateIdx === -1 || symbolIdx === -1 || sideIdx === -1 || pnlIdx === -1) {
      return NextResponse.json({ error: 'CSV must have date, symbol, side, and pnl columns' }, { status: 400 });
    }
    
    // Parse data rows
    const importedTrades = [];
    const errors = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      
      if (values.length < Math.max(dateIdx, symbolIdx, sideIdx, pnlIdx) + 1) {
        errors.push(`Row ${i + 1}: Invalid format`);
        continue;
      }
      
      try {
        const date = new Date(values[dateIdx]);
        const symbol = values[symbolIdx].toUpperCase();
        const side = values[sideIdx].toLowerCase();
        const pnl = parseFloat(values[pnlIdx]);
        const notes = notesIdx !== -1 ? values[notesIdx] || null : null;
        
        if (isNaN(date.getTime())) {
          errors.push(`Row ${i + 1}: Invalid date`);
          continue;
        }
        
        if (isNaN(pnl)) {
          errors.push(`Row ${i + 1}: Invalid P&L value`);
          continue;
        }
        
        if (!['long', 'short'].includes(side)) {
          errors.push(`Row ${i + 1}: Side must be "long" or "short"`);
          continue;
        }
        
        const trade = await db.trade.create({
          data: {
            date,
            symbol,
            side,
            entryPrice: 0,
            exitPrice: 0,
            quantity: 1,
            pnl,
            notes,
          },
        });
        
        // Update daily summary
        const tradeDate = new Date(date);
        tradeDate.setHours(0, 0, 0, 0);
        
        const existingSummary = await db.dailySummary.findUnique({
          where: { date: tradeDate },
        });
        
        const isWin = pnl >= 0;
        
        if (existingSummary) {
          await db.dailySummary.update({
            where: { date: tradeDate },
            data: {
              totalPnl: existingSummary.totalPnl + pnl,
              tradeCount: existingSummary.tradeCount + 1,
              winCount: existingSummary.winCount + (isWin ? 1 : 0),
              lossCount: existingSummary.lossCount + (isWin ? 0 : 1),
            },
          });
        } else {
          await db.dailySummary.create({
            data: {
              date: tradeDate,
              totalPnl: pnl,
              tradeCount: 1,
              winCount: isWin ? 1 : 0,
              lossCount: isWin ? 0 : 1,
            },
          });
        }
        
        importedTrades.push(trade);
      } catch (err) {
        errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
    
    return NextResponse.json({
      success: true,
      imported: importedTrades.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Error importing trades:', error);
    return NextResponse.json({ error: 'Failed to import trades' }, { status: 500 });
  }
}

// Helper function to parse CSV line (handles quoted values)
function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  
  values.push(current.trim());
  return values;
}
