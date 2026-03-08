# 📊 TradeBoard - Trading Analytics Dashboard

A beautiful, dark-themed trading analytics dashboard inspired by Topstep's "Deathboard" style. Track your trades, visualize your performance, and gain insights into your trading journey.

![TradeBoard Dashboard](https://via.placeholder.com/800x400/0f0f0f/26de81?text=TradeBoard+Dashboard)

## ✨ Features

### 📈 Overview Dashboard
- **7 Key Stat Cards**: Total Win, Trade Win%, Avg Win/Loss Ratio, Day Win%, Profit Factor, Best Day %, and more
- **Daily P&L Bar Chart**: Visualize your last 30 days of trading performance
- **Equity Curve**: Track cumulative P&L starting from zero
- **Symbol Breakdown Pie Chart**: See which symbols are most profitable
- **Monthly Comparison Chart**: Compare performance across months
- **Cumulative Trade Count Graph**: Track your trading activity over time

### 📅 Calendar View
- **Monthly Calendar**: Big cells showing P&L for each trading day
- **Weekly Totals**: Inline weekly totals after each Saturday
- **Color-Coded Days**: Green for profitable days, red for losses
- **Quick Trade Entry**: Click any day to add a trade

### 💼 Trade Management
- **Add/Edit/Delete Trades**: Simple trade entry with Date, Symbol, Side, P&L, and Notes
- **Screenshot Attachments**: Attach chart screenshots to your trades (stored as base64)
- **Trade List**: View all your trades in a scrollable list

### ⚙️ Settings
- **Starting Balance**: Set your initial account balance
- **Targets**: Daily, weekly, and monthly profit targets
- **Loss Limits**: Set your maximum daily loss limit

### 📥 Import/Export
- **CSV Export**: Download all your trades as a CSV file
- **CSV Import**: Import trades from a CSV file
- **Clear All**: Delete all trades with confirmation dialog

## 🎨 Design

- **Dark Theme**: Easy on the eyes with #0f0f0f background
- **Green/Red Colors**: #26de81 for profits, #fc5c65 for losses
- **Responsive Design**: Works on desktop, tablet, and mobile
- **Smooth Animations**: Subtle transitions and hover effects

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ or Bun
- npm, yarn, or bun

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/tradeboard.git
cd tradeboard

# Install dependencies
bun install
# or
npm install

# Set up the database
bun run db:push
# or
npm run db:push

# Start the development server
bun run dev
# or
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see your dashboard.

### Environment Variables

Create a `.env` file in the root directory:

```env
DATABASE_URL="file:./db/trades.db"
```

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── analytics/     # Analytics calculations
│   │   ├── equity-curve/  # Equity curve data
│   │   ├── export/        # CSV export
│   │   ├── import/        # CSV import
│   │   ├── journal/       # Journal entries API
│   │   ├── settings/      # User settings
│   │   ├── summary/       # Daily summaries
│   │   └── trades/        # Trade CRUD operations
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Main dashboard
│   └── globals.css        # Global styles
├── components/
│   └── ui/                # shadcn/ui components
├── hooks/                 # Custom React hooks
└── lib/
    ├── db.ts              # Prisma client
    └── utils.ts           # Utility functions

prisma/
└── schema.prisma          # Database schema
```

## 🛠️ Tech Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4
- **UI Components**: shadcn/ui (Radix UI)
- **Charts**: Recharts
- **Database**: Prisma ORM with SQLite
- **Icons**: Lucide React
- **Date Handling**: date-fns

## 📊 CSV Import Format

Import trades using a CSV file with the following columns:

```csv
date,symbol,side,pnl,notes
2024-01-15,BTC,long,150.00,Good breakout trade
2024-01-15,ETH,short,-75.50,Stopped out
2024-01-16,ES,long,320.00,Trend following
```

Required columns:
- `date` - Date in YYYY-MM-DD format
- `symbol` - Trading symbol (BTC, ETH, ES, NQ, etc.)
- `side` - "long" or "short"
- `pnl` - Profit/Loss amount (positive or negative)

Optional columns:
- `notes` - Trade notes

## 🔒 Security

- No external API keys required
- All data stored locally in SQLite
- No user authentication (single-user desktop app)
- Screenshots stored as base64 in the database

## 📝 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

Contributions are welcome! Feel free to:
- Report bugs
- Suggest new features
- Submit pull requests

## 🙏 Acknowledgments

- Inspired by [Topstep](https://topstep.com)'s Deathboard design
- Built with [Next.js](https://nextjs.org), [Tailwind CSS](https://tailwindcss.com), and [shadcn/ui](https://ui.shadcn.com)
- Charts powered by [Recharts](https://recharts.org)

---

Made with ❤️ for traders who want to track their performance.

**Happy Trading! 📈**
