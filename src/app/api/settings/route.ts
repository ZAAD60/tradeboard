import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

// Create a fresh client for this route
const prisma = new PrismaClient();

// GET - Fetch user settings
export async function GET() {
  try {
    let settings = await prisma.userSettings.findFirst();
    
    // Create default settings if none exist
    if (!settings) {
      settings = await prisma.userSettings.create({
        data: {
          startingBalance: 50000,
          currency: 'USD',
        },
      });
    }
    
    return NextResponse.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

// PUT - Update user settings
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { startingBalance, currency, dailyTarget, weeklyTarget, monthlyTarget, dailyLossLimit } = body;
    
    let settings = await prisma.userSettings.findFirst();
    
    if (settings) {
      settings = await prisma.userSettings.update({
        where: { id: settings.id },
        data: {
          startingBalance,
          currency,
          dailyTarget,
          weeklyTarget,
          monthlyTarget,
          dailyLossLimit,
        },
      });
    } else {
      settings = await prisma.userSettings.create({
        data: {
          startingBalance,
          currency,
          dailyTarget,
          weeklyTarget,
          monthlyTarget,
          dailyLossLimit,
        },
      });
    }
    
    return NextResponse.json(settings);
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
