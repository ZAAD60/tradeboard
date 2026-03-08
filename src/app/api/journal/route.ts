import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

// Create a fresh client for this route - v2
const prisma = new PrismaClient();

// GET - Fetch journal entries
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'daily' or 'weekly'
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    
    let whereClause: any = {};
    
    if (type) {
      whereClause.type = type;
    }
    
    if (startDate && endDate) {
      whereClause.date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }
    
    const entries = await prisma.journalEntry.findMany({
      where: whereClause,
      orderBy: { date: 'desc' },
    });
    
    return NextResponse.json(entries);
  } catch (error) {
    console.error('Error fetching journal entries:', error);
    return NextResponse.json({ error: 'Failed to fetch journal entries' }, { status: 500 });
  }
}

// POST - Create a journal entry
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { date, type, title, content, mood, lessons } = body;
    
    const entry = await prisma.journalEntry.create({
      data: {
        date: new Date(date),
        type,
        title,
        content,
        mood,
        lessons,
      },
    });
    
    return NextResponse.json(entry);
  } catch (error) {
    console.error('Error creating journal entry:', error);
    return NextResponse.json({ error: 'Failed to create journal entry' }, { status: 500 });
  }
}

// PUT - Update a journal entry
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, date, type, title, content, mood, lessons } = body;
    
    if (!id) {
      return NextResponse.json({ error: 'Journal entry ID is required' }, { status: 400 });
    }
    
    const entry = await prisma.journalEntry.update({
      where: { id },
      data: {
        date: new Date(date),
        type,
        title,
        content,
        mood,
        lessons,
      },
    });
    
    return NextResponse.json(entry);
  } catch (error) {
    console.error('Error updating journal entry:', error);
    return NextResponse.json({ error: 'Failed to update journal entry' }, { status: 500 });
  }
}

// DELETE - Delete a journal entry
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Journal entry ID is required' }, { status: 400 });
    }
    
    await prisma.journalEntry.delete({ where: { id } });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting journal entry:', error);
    return NextResponse.json({ error: 'Failed to delete journal entry' }, { status: 500 });
  }
}
