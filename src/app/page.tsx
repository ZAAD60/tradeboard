'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { format, startOfWeek, addDays, isSameDay, startOfMonth, endOfMonth, subMonths, addMonths, getDay, isToday, isSameMonth } from 'date-fns';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, ReferenceLine, PieChart, Pie, LineChart, Line, Legend } from 'recharts';
import { Plus, TrendingUp, Calendar as CalendarIcon, BarChart3, Info, Edit2, Trash2, Activity, ChevronLeft, ChevronRight, Settings, Download, Upload, Image as ImageIcon, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from '@/hooks/use-toast';

// Types
interface Trade {
  id: string;
  date: string;
  symbol: string;
  side: string;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number;
  notes: string | null;
  screenshot: string | null;
}

interface DailySummary {
  id: string;
  date: string;
  totalPnl: number;
  tradeCount: number;
  winCount: number;
  lossCount: number;
}

interface UserSettings {
  id: string;
  startingBalance: number;
  currency: string;
  dailyTarget: number | null;
  weeklyTarget: number | null;
  monthlyTarget: number | null;
  dailyLossLimit: number | null;
}

interface Analytics {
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
  bestDay: { date: string; pnl: number } | null;
  bestDayPercent: number;
  worstDay: { date: string; pnl: number } | null;
  symbolBreakdown: { symbol: string; pnl: number; count: number; winCount: number }[];
  monthlyComparison: { month: string; pnl: number; tradeCount: number }[];
  cumulativeTradeCount: { date: string; count: number }[];
}

interface EquityCurveData {
  equityCurve: { date: string; pnl: number; cumulative: number }[];
  totalPnl: number;
}

// Format currency
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);
};

// Format percent
const formatPercent = (value: number) => `${value.toFixed(2)}%`;

// Semi-donut Gauge
const SemiDonutGauge = ({ 
  percent, 
  size = 90, 
  strokeWidth = 8, 
  winCount = 0,
  lossCount = 0
}: { 
  percent: number; 
  size?: number; 
  strokeWidth?: number; 
  winCount?: number;
  lossCount?: number;
}) => {
  const radius = (size - strokeWidth) / 2;
  
  return (
    <div className="relative flex flex-col items-center">
      <svg width={size} height={size / 2 + 5} className="overflow-visible">
        <path
          d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
          fill="none"
          stroke="#2a2a2a"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <path
          d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
          fill="none"
          stroke="#26de81"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${(percent / 100) * (Math.PI * radius)} ${Math.PI * radius}`}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute bottom-0 flex gap-3 text-[10px] text-[#888888]">
        <span className="text-[#26de81]">{winCount}</span>
        <span className="text-[#fc5c65]">{lossCount}</span>
      </div>
    </div>
  );
};

// Horizontal Ratio Bar
const RatioBar = ({ ratio, maxRatio = 3 }: { ratio: number; maxRatio?: number }) => {
  const percentage = Math.min((ratio / maxRatio) * 100, 100);
  
  return (
    <div className="w-full h-2 bg-[#2a2a2a] rounded-full overflow-hidden mt-2">
      <div 
        className="h-full bg-gradient-to-r from-[#26de81] to-[#39d353] rounded-full transition-all duration-500"
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
};

// Stat Card
const StatCard = ({ 
  label, 
  value, 
  color = 'white', 
  tooltip,
  children,
  className = ''
}: { 
  label: string; 
  value: string | React.ReactNode; 
  color?: string;
  tooltip?: string;
  children?: React.ReactNode;
  className?: string;
}) => (
  <div className={`stat-card bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-4 flex flex-col ${className}`}>
    <div className="flex items-center gap-1 mb-2">
      <span className="text-[11px] uppercase tracking-wider text-[#888888]">{label}</span>
      {tooltip && (
        <UITooltip>
          <TooltipTrigger>
            <Info className="w-3 h-3 text-[#888888] cursor-help" />
          </TooltipTrigger>
          <TooltipContent className="bg-[#1a1a1f] border-[#2a2a2a] text-white">
            <p className="text-xs">{tooltip}</p>
          </TooltipContent>
        </UITooltip>
      )}
    </div>
    <div className="text-[24px] font-bold font-mono" style={{ color }}>
      {value}
    </div>
    {children}
  </div>
);

// Mini Stat Row
const MiniStatRow = ({ label, value, color }: { label: string; value: string; color: string }) => (
  <div className="flex items-center justify-between py-1.5">
    <span className="text-xs text-[#888888]">{label}</span>
    <span className="text-sm font-mono font-bold" style={{ color }}>{value}</span>
  </div>
);

// Monthly Calendar Cell
const CalendarCell = ({ 
  date, 
  summary, 
  onClick,
  isCurrentMonth 
}: { 
  date: Date; 
  summary?: DailySummary; 
  onClick: () => void;
  isCurrentMonth: boolean;
}) => {
  const hasTrades = summary && summary.tradeCount > 0;
  const pnl = summary?.totalPnl || 0;
  const isProfit = pnl >= 0;
  const isWeekend = getDay(date) === 0 || getDay(date) === 6;
  
  const getBgClass = () => {
    if (!isCurrentMonth) return 'bg-[#0f0f0f] opacity-40';
    if (isWeekend && !hasTrades) return 'bg-[#0f0f0f]';
    if (!hasTrades) return 'bg-[#1e1e24] hover:bg-[#252530]';
    if (pnl === 0) return 'bg-[#1e1e24]';
    return isProfit ? 'bg-[#0d3d2a] hover:bg-[#0f4a33]' : 'bg-[#3d1a1a] hover:bg-[#4a1f1f]';
  };
  
  return (
    <div
      onClick={onClick}
      className={`min-h-[90px] p-2 rounded-lg border cursor-pointer transition-all ${getBgClass()} ${
        isCurrentMonth ? 'border-[#2a2a2a]' : 'border-[#1a1a1a]'
      } ${isToday(date) ? 'ring-2 ring-[#26de81]' : ''}`}
    >
      <div className="text-xs text-[#888888] font-medium">
        {format(date, 'd')}
      </div>
      {hasTrades && isCurrentMonth && (
        <div className="mt-2">
          <div className={`text-sm font-mono font-bold ${isProfit ? 'text-[#26de81]' : 'text-[#fc5c65]'}`}>
            {isProfit ? '+' : ''}{formatCurrency(pnl)}
          </div>
          <div className="text-[10px] text-[#888888] mt-0.5">
            {summary.tradeCount} trade{summary.tradeCount > 1 ? 's' : ''}
          </div>
        </div>
      )}
    </div>
  );
};

// Settings Modal
const SettingsModal = ({ 
  isOpen, 
  onClose, 
  settings,
  onSuccess 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  settings: UserSettings | null;
  onSuccess: () => void;
}) => {
  const [formData, setFormData] = useState({
    startingBalance: '50000',
    dailyTarget: '',
    weeklyTarget: '',
    monthlyTarget: '',
    dailyLossLimit: '',
  });
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    if (settings) {
      setFormData({
        startingBalance: settings.startingBalance.toString(),
        dailyTarget: settings.dailyTarget?.toString() || '',
        weeklyTarget: settings.weeklyTarget?.toString() || '',
        monthlyTarget: settings.monthlyTarget?.toString() || '',
        dailyLossLimit: settings.dailyLossLimit?.toString() || '',
      });
    }
  }, [settings, isOpen]);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startingBalance: parseFloat(formData.startingBalance),
          dailyTarget: formData.dailyTarget ? parseFloat(formData.dailyTarget) : null,
          weeklyTarget: formData.weeklyTarget ? parseFloat(formData.weeklyTarget) : null,
          monthlyTarget: formData.monthlyTarget ? parseFloat(formData.monthlyTarget) : null,
          dailyLossLimit: formData.dailyLossLimit ? parseFloat(formData.dailyLossLimit) : null,
        }),
      });
      
      if (!response.ok) throw new Error('Failed to save settings');
      
      toast({ title: 'Settings saved', description: 'Your settings have been updated.' });
      onSuccess();
      onClose();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to save settings.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#1a1a1f] border-[#2a2a2a] text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">Settings</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div>
            <Label className="text-[#888888]">Starting Balance ($)</Label>
            <Input
              type="number"
              step="0.01"
              value={formData.startingBalance}
              onChange={(e) => setFormData({ ...formData, startingBalance: e.target.value })}
              className="bg-[#0f0f0f] border-[#2a2a2a] text-white font-mono"
              required
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-[#888888]">Daily Target ($)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="Optional"
                value={formData.dailyTarget}
                onChange={(e) => setFormData({ ...formData, dailyTarget: e.target.value })}
                className="bg-[#0f0f0f] border-[#2a2a2a] text-white font-mono"
              />
            </div>
            <div>
              <Label className="text-[#888888]">Daily Loss Limit ($)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="Optional"
                value={formData.dailyLossLimit}
                onChange={(e) => setFormData({ ...formData, dailyLossLimit: e.target.value })}
                className="bg-[#0f0f0f] border-[#2a2a2a] text-white font-mono"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-[#888888]">Weekly Target ($)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="Optional"
                value={formData.weeklyTarget}
                onChange={(e) => setFormData({ ...formData, weeklyTarget: e.target.value })}
                className="bg-[#0f0f0f] border-[#2a2a2a] text-white font-mono"
              />
            </div>
            <div>
              <Label className="text-[#888888]">Monthly Target ($)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="Optional"
                value={formData.monthlyTarget}
                onChange={(e) => setFormData({ ...formData, monthlyTarget: e.target.value })}
                className="bg-[#0f0f0f] border-[#2a2a2a] text-white font-mono"
              />
            </div>
          </div>
          
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 border-[#2a2a2a] text-white hover:bg-[#2a2a2a]">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1 bg-[#26de81] text-[#0f0f0f] hover:bg-[#1fa86a]">
              {loading ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Trade Modal
const TradeModal = ({ 
  isOpen, 
  onClose, 
  trade, 
  date,
  onSuccess 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  trade?: Trade | null;
  date?: Date;
  onSuccess: () => void;
}) => {
  const [formData, setFormData] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    symbol: '',
    side: 'long',
    pnl: '',
    notes: '',
    screenshot: '',
  });
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    if (trade) {
      setFormData({
        date: format(new Date(trade.date), 'yyyy-MM-dd'),
        symbol: trade.symbol,
        side: trade.side,
        pnl: trade.pnl.toString(),
        notes: trade.notes || '',
        screenshot: trade.screenshot || '',
      });
    } else if (date) {
      setFormData(prev => ({
        ...prev,
        date: format(date, 'yyyy-MM-dd'),
      }));
    } else {
      setFormData({
        date: format(new Date(), 'yyyy-MM-dd'),
        symbol: '',
        side: 'long',
        pnl: '',
        notes: '',
        screenshot: '',
      });
    }
  }, [trade, date, isOpen]);
  
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, screenshot: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const url = trade ? `/api/trades?id=${trade.id}` : '/api/trades';
      const method = trade ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      
      if (!response.ok) throw new Error('Failed to save trade');
      
      toast({
        title: trade ? 'Trade updated' : 'Trade added',
        description: `Successfully ${trade ? 'updated' : 'added'} trade for ${formData.symbol}`,
      });
      
      onSuccess();
      onClose();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save trade. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#1a1a1f] border-[#2a2a2a] text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">
            {trade ? 'Edit Trade' : 'Add New Trade'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-[#888888]">Date</Label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="bg-[#0f0f0f] border-[#2a2a2a] text-white"
                required
              />
            </div>
            <div>
              <Label className="text-[#888888]">Symbol</Label>
              <Input
                placeholder="BTC, ETH, ES..."
                value={formData.symbol}
                onChange={(e) => setFormData({ ...formData, symbol: e.target.value.toUpperCase() })}
                className="bg-[#0f0f0f] border-[#2a2a2a] text-white"
                required
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-[#888888]">Side</Label>
              <Select value={formData.side} onValueChange={(v) => setFormData({ ...formData, side: v })}>
                <SelectTrigger className="bg-[#0f0f0f] border-[#2a2a2a] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1f] border-[#2a2a2a]">
                  <SelectItem value="long" className="text-white hover:bg-[#2a2a2a]">Long</SelectItem>
                  <SelectItem value="short" className="text-white hover:bg-[#2a2a2a]">Short</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[#888888]">P&L ($)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="Enter profit/loss"
                value={formData.pnl}
                onChange={(e) => setFormData({ ...formData, pnl: e.target.value })}
                className={`bg-[#0f0f0f] border-[#2a2a2a] text-white font-mono text-lg ${
                  parseFloat(formData.pnl) > 0 ? 'text-[#26de81]' : parseFloat(formData.pnl) < 0 ? 'text-[#fc5c65]' : ''
                }`}
                required
              />
            </div>
          </div>
          
          <div>
            <Label className="text-[#888888]">Notes (Optional)</Label>
            <Textarea
              placeholder="Trade notes, lessons learned..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="bg-[#0f0f0f] border-[#2a2a2a] text-white min-h-[60px]"
            />
          </div>
          
          <div>
            <Label className="text-[#888888]">Screenshot (Optional)</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            {formData.screenshot ? (
              <div className="relative mt-2">
                <img 
                  src={formData.screenshot} 
                  alt="Trade screenshot" 
                  className="w-full h-32 object-cover rounded-lg border border-[#2a2a2a]"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFormData({ ...formData, screenshot: '' })}
                  className="absolute top-1 right-1 h-6 w-6 p-0 bg-[#0f0f0f]/80 hover:bg-[#fc5c65]/80"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="w-full mt-2 border-dashed border-[#2a2a2a] text-[#888888] hover:text-white hover:border-[#26de81]"
              >
                <ImageIcon className="w-4 h-4 mr-2" />
                Upload Screenshot
              </Button>
            )}
          </div>
          
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 border-[#2a2a2a] text-white hover:bg-[#2a2a2a]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="flex-1 bg-[#26de81] text-[#0f0f0f] hover:bg-[#1fa86a]"
            >
              {loading ? 'Saving...' : trade ? 'Update Trade' : 'Add Trade'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Trade List
const TradeList = ({ 
  trades, 
  onEdit, 
  onRefresh 
}: { 
  trades: Trade[]; 
  onEdit: (trade: Trade) => void;
  onRefresh: () => void;
}) => {
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this trade?')) return;
    
    try {
      const response = await fetch(`/api/trades?id=${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete');
      
      toast({ title: 'Trade deleted', description: 'Trade has been removed.' });
      onRefresh();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete trade.', variant: 'destructive' });
    }
  };
  
  if (trades.length === 0) {
    return (
      <div className="text-center py-12 text-[#888888]">
        <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>No trades recorded yet.</p>
        <p className="text-sm mt-2">Click &quot;Add Trade&quot; to get started!</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2">
      {trades.map((trade) => (
        <div
          key={trade.id}
          className="bg-[#1e1e24] border border-[#2a2a2a] rounded-lg p-3 flex items-center justify-between hover:border-[#3a3a3a] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className={`w-2 h-2 rounded-full ${trade.pnl >= 0 ? 'bg-[#26de81]' : 'bg-[#fc5c65]'}`} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-white">{trade.symbol}</span>
                <span className="text-xs text-[#888888] uppercase">{trade.side}</span>
                {trade.screenshot && <ImageIcon className="w-3 h-3 text-[#888888]" />}
              </div>
              <div className="text-xs text-[#888888]">
                {format(new Date(trade.date), 'MMM d, yyyy')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className={`font-mono font-bold ${trade.pnl >= 0 ? 'text-[#26de81]' : 'text-[#fc5c65]'}`}>
                {trade.pnl >= 0 ? '+' : ''}{formatCurrency(trade.pnl)}
              </div>
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => onEdit(trade)} className="h-7 w-7 p-0 text-[#888888] hover:text-white hover:bg-[#2a2a2a]">
                <Edit2 className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleDelete(trade.id)} className="h-7 w-7 p-0 text-[#888888] hover:text-[#fc5c65] hover:bg-[#3a1a1a]">
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

// Main Dashboard
export default function TradeDashboard() {
  const [activeView, setActiveView] = useState<'overview' | 'calendar'>('overview');
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [equityCurve, setEquityCurve] = useState<EquityCurveData | null>(null);
  const [summaries, setSummaries] = useState<DailySummary[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsRes, equityRes, summariesRes, tradesRes, settingsRes] = await Promise.all([
        fetch('/api/analytics'),
        fetch('/api/equity-curve'),
        fetch('/api/summary'),
        fetch('/api/trades'),
        fetch('/api/settings'),
      ]);
      
      const [analyticsData, equityData, summariesData, tradesData, settingsData] = await Promise.all([
        analyticsRes.json(),
        equityRes.json(),
        summariesRes.json(),
        tradesRes.json(),
        settingsRes.json(),
      ]);
      
      setAnalytics(analyticsData);
      setEquityCurve(equityData);
      setSummaries(summariesData);
      setTrades(tradesData);
      setSettings(settingsData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, []);
  
  useEffect(() => {
    fetchData();
  }, [fetchData]);
  
  const handleAddTrade = () => {
    setSelectedTrade(null);
    setSelectedDate(undefined);
    setModalOpen(true);
  };
  
  const handleEditTrade = (trade: Trade) => {
    setSelectedTrade(trade);
    setSelectedDate(undefined);
    setModalOpen(true);
  };
  
  const handleCalendarCellClick = (date: Date) => {
    setSelectedDate(date);
    setSelectedTrade(null);
    setModalOpen(true);
  };
  
  const handleClearAll = async () => {
    if (!confirm('Are you sure you want to delete ALL trades? This action cannot be undone.')) return;
    
    try {
      const response = await fetch('/api/trades/clear-all', { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to clear trades');
      
      toast({
        title: 'All trades cleared',
        description: 'All your trading data has been deleted.',
      });
      
      fetchData();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to clear trades. Please try again.',
        variant: 'destructive',
      });
    }
  };
  
  const handleExportCSV = async () => {
    try {
      const response = await fetch('/api/export');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trades-export-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({ title: 'Export successful', description: 'Your trades have been exported.' });
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to export trades.', variant: 'destructive' });
    }
  };
  
  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/import', {
        method: 'POST',
        body: formData,
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: 'Import successful',
          description: `Imported ${result.imported} trades.${result.errors ? ` ${result.errors.length} errors.` : ''}`,
        });
        fetchData();
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to import trades.', variant: 'destructive' });
    }
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };
  
  // Generate calendar days for the month
  const generateCalendarDays = () => {
    const monthStart = startOfMonth(calendarMonth);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 });
    
    const days: Date[] = [];
    let currentDate = startDate;
    
    for (let i = 0; i < 42; i++) {
      days.push(currentDate);
      currentDate = addDays(currentDate, 1);
    }
    
    return days;
  };
  
  const calendarDays = generateCalendarDays();
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  
  // Calculate weekly totals
  const getWeeklyTotals = () => {
    const weeks: { weekNum: number; total: number; dates: Date[] }[] = [];
    const days = generateCalendarDays();
    
    for (let i = 0; i < days.length; i += 7) {
      const weekDaysArr = days.slice(i, i + 7);
      let weekTotal = 0;
      
      for (const day of weekDaysArr) {
        const summary = summaries.find(s => isSameDay(new Date(s.date), day));
        if (summary && isSameMonth(day, calendarMonth)) {
          weekTotal += summary.totalPnl;
        }
      }
      
      weeks.push({
        weekNum: Math.floor(i / 7) + 1,
        total: weekTotal,
        dates: weekDaysArr,
      });
    }
    
    return weeks;
  };
  
  const weeklyTotals = getWeeklyTotals();
  
  // Prepare daily P&L bar chart data
  const dailyPnlData = summaries
    .filter(s => s.tradeCount > 0)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-30)
    .map(s => ({
      date: format(new Date(s.date), 'MMM d'),
      pnl: s.totalPnl,
      isProfit: s.totalPnl >= 0,
    }));
  
  // Symbol breakdown pie chart data
  const symbolPieData = analytics?.symbolBreakdown?.map(s => ({
    name: s.symbol,
    value: Math.abs(s.pnl),
    pnl: s.pnl,
    count: s.count,
    fill: s.pnl >= 0 ? '#26de81' : '#fc5c65',
  })) || [];
  
  // Monthly comparison data
  const monthlyComparisonData = analytics?.monthlyComparison?.map(m => ({
    month: format(new Date(m.month + '-01'), 'MMM yyyy'),
    pnl: m.pnl,
    tradeCount: m.tradeCount,
    isProfit: m.pnl >= 0,
  })) || [];
  
  // Cumulative trade count data
  const cumulativeTradeData = analytics?.cumulativeTradeCount?.map(d => ({
    date: format(new Date(d.date), 'MMM d'),
    count: d.count,
  })) || [];
  
  return (
    <TooltipProvider>
      <div className="min-h-screen bg-[#0f0f0f] flex flex-col">
        {/* Header */}
        <header className="bg-[#0d0d0d] border-b border-[#2a2a2a] sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-6 h-6 text-[#26de81]" />
                TradeBoard
              </h1>
              
              <div className="flex gap-1 bg-[#1a1a1f] rounded-lg p-1">
                <button
                  onClick={() => setActiveView('overview')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeView === 'overview'
                      ? 'bg-[#26de81] text-[#0f0f0f]'
                      : 'text-[#888888] hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 inline mr-2" />
                  Overview
                </button>
                <button
                  onClick={() => setActiveView('calendar')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeView === 'calendar'
                      ? 'bg-[#26de81] text-[#0f0f0f]'
                      : 'text-[#888888] hover:text-white'
                  }`}
                >
                  <CalendarIcon className="w-4 h-4 inline mr-2" />
                  Calendar
                </button>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleImportCSV}
                className="hidden"
              />
              <Button 
                onClick={() => fileInputRef.current?.click()} 
                variant="outline"
                className="border-[#2a2a2a] text-[#888888] hover:text-white hover:border-[#26de81]"
              >
                <Upload className="w-4 h-4 mr-2" />
                Import
              </Button>
              <Button 
                onClick={handleExportCSV} 
                variant="outline"
                className="border-[#2a2a2a] text-[#888888] hover:text-white hover:border-[#26de81]"
              >
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
              <Button 
                onClick={() => setSettingsModalOpen(true)} 
                variant="outline"
                className="border-[#2a2a2a] text-[#888888] hover:text-white hover:border-[#26de81]"
              >
                <Settings className="w-4 h-4" />
              </Button>
              <Button 
                onClick={handleClearAll} 
                variant="outline"
                className="border-[#fc5c65] text-[#fc5c65] hover:bg-[#fc5c65]/10 font-medium"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Clear All
              </Button>
              <Button onClick={handleAddTrade} className="bg-[#26de81] text-[#0f0f0f] hover:bg-[#1fa86a] font-medium">
                <Plus className="w-4 h-4 mr-2" />
                Add Trade
              </Button>
            </div>
          </div>
        </header>
        
        {/* Main Content */}
        <main className="flex-1 max-w-7xl mx-auto px-4 py-6 w-full">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#26de81]" />
            </div>
          ) : activeView === 'overview' ? (
            <div className="space-y-6">
              {/* Top Stats Row - 7 Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                <StatCard
                  label="Total Win"
                  value={analytics ? formatCurrency(analytics.netPnl) : '$0.00'}
                  color={analytics && analytics.netPnl >= 0 ? '#26de81' : '#fc5c65'}
                  tooltip="Net profit/loss across all trades"
                />
                
                <StatCard
                  label="Trade Win %"
                  value={analytics ? formatPercent(analytics.tradeWinPercent) : '0%'}
                  tooltip="Percentage of trades that were profitable"
                >
                  {analytics && analytics.tradeCount > 0 && (
                    <div className="mt-2 flex justify-center">
                      <SemiDonutGauge 
                        percent={analytics.tradeWinPercent} 
                        winCount={analytics.winCount}
                        lossCount={analytics.lossCount}
                      />
                    </div>
                  )}
                </StatCard>
                
                <StatCard
                  label="Avg Win / Avg Loss"
                  value={analytics ? analytics.avgWinLossRatio.toFixed(2) : '0.00'}
                  tooltip="Ratio of average winning trade to average losing trade"
                >
                  {analytics && analytics.avgWinLossRatio > 0 && (
                    <RatioBar ratio={analytics.avgWinLossRatio} />
                  )}
                </StatCard>
                
                <StatCard label="Avg Win / Avg Loss" value="">
                  <MiniStatRow label="Avg Win →" value={analytics ? formatCurrency(analytics.avgWin) : '$0.00'} color="#26de81" />
                  <div className="border-t border-[#2a2a2a] my-0.5" />
                  <MiniStatRow label="Avg Loss →" value={analytics ? formatCurrency(analytics.avgLoss) : '$0.00'} color="#fc5c65" />
                </StatCard>
                
                <StatCard
                  label="Day Win %"
                  value={analytics && analytics.tradeCount > 0 ? formatPercent(analytics.dayWinPercent) : 'No trades'}
                  tooltip="Percentage of trading days that were profitable"
                >
                  {analytics && analytics.tradeCount > 0 && (
                    <div className="mt-2 flex justify-center gap-4 text-[11px]">
                      <span className="text-[#26de81] font-medium">{analytics.dayWinCount} won</span>
                      <span className="text-[#fc5c65] font-medium">{analytics.dayLossCount} lost</span>
                    </div>
                  )}
                </StatCard>
                
                <StatCard
                  label="Profit Factor"
                  value={analytics ? analytics.profitFactor.toFixed(2) : '0.00'}
                  tooltip="Ratio of gross profits to gross losses"
                >
                  {analytics && analytics.profitFactor > 0 && (
                    <div className="mt-2 flex justify-center">
                      <SemiDonutGauge percent={Math.min(analytics.profitFactor / 5 * 100, 100)} />
                    </div>
                  )}
                </StatCard>
                
                <StatCard
                  label="Best Day % of Total"
                  value={analytics && analytics.bestDay ? formatPercent(analytics.bestDayPercent) : '0%'}
                  tooltip="Best single day P&L as percentage of total profit"
                />
              </div>
              
              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Symbol Breakdown Pie Chart */}
                <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
                  <h3 className="text-sm uppercase tracking-wider text-[#888888] mb-4">Symbol Breakdown</h3>
                  {symbolPieData.length > 0 ? (
                    <div className="h-[250px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={symbolPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {symbolPieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1a1a1f',
                              border: '1px solid #2a2a2a',
                              borderRadius: '8px',
                              color: '#fff',
                            }}
                            formatter={(value: number, name: string, props: any) => [
                              <span key="pnl" className={props.pnl >= 0 ? 'text-[#26de81]' : 'text-[#fc5c65]'}>
                                {props.pnl >= 0 ? '+' : ''}{formatCurrency(props.pnl)} ({props.count} trades)
                              </span>,
                              props.payload.name
                            ]}
                          />
                          <Legend 
                            formatter={(value) => <span className="text-white text-xs">{value}</span>}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-[250px] flex items-center justify-center text-[#888888]">
                      <p>No symbol data yet.</p>
                    </div>
                  )}
                </div>
                
                {/* Monthly Comparison Chart */}
                <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
                  <h3 className="text-sm uppercase tracking-wider text-[#888888] mb-4">Monthly Comparison</h3>
                  {monthlyComparisonData.length > 0 ? (
                    <div className="h-[250px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={monthlyComparisonData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
                          <XAxis 
                            dataKey="month" 
                            tick={{ fill: '#888888', fontSize: 10 }} 
                            stroke="#2a2a2a"
                            tickFormatter={(v) => v.split(' ')[0]}
                          />
                          <YAxis 
                            tick={{ fill: '#888888', fontSize: 10 }} 
                            stroke="#2a2a2a"
                            tickFormatter={(v) => `$${v}`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1a1a1f',
                              border: '1px solid #2a2a2a',
                              borderRadius: '8px',
                              color: '#fff',
                            }}
                            formatter={(value: number, name: string, props: any) => [
                              <span key="pnl" className={props.payload.isProfit ? 'text-[#26de81]' : 'text-[#fc5c65]'}>
                                {props.payload.isProfit ? '+' : ''}{formatCurrency(value)}
                              </span>,
                              'P&L'
                            ]}
                          />
                          <ReferenceLine y={0} stroke="#2a2a2a" />
                          <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                            {monthlyComparisonData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.isProfit ? '#26de81' : '#fc5c65'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-[250px] flex items-center justify-center text-[#888888]">
                      <p>No monthly data yet.</p>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Cumulative Trade Count & Daily P&L */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Cumulative Trade Count */}
                <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
                  <h3 className="text-sm uppercase tracking-wider text-[#888888] mb-4">Cumulative Trade Count</h3>
                  {cumulativeTradeData.length > 0 ? (
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={cumulativeTradeData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
                          <XAxis 
                            dataKey="date" 
                            tick={{ fill: '#888888', fontSize: 10 }} 
                            stroke="#2a2a2a"
                          />
                          <YAxis 
                            tick={{ fill: '#888888', fontSize: 10 }} 
                            stroke="#2a2a2a"
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1a1a1f',
                              border: '1px solid #2a2a2a',
                              borderRadius: '8px',
                              color: '#fff',
                            }}
                            formatter={(value: number) => [value, 'Trades']}
                          />
                          <Line 
                            type="monotone" 
                            dataKey="count" 
                            stroke="#26de81" 
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-[#888888]">
                      <p>No trade data yet.</p>
                    </div>
                  )}
                </div>
                
                {/* Daily P&L Bar Chart */}
                <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
                  <h3 className="text-sm uppercase tracking-wider text-[#888888] mb-4">Daily P&L</h3>
                  {dailyPnlData.length > 0 ? (
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dailyPnlData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
                          <XAxis 
                            dataKey="date" 
                            tick={{ fill: '#888888', fontSize: 10 }} 
                            stroke="#2a2a2a"
                            interval="preserveStartEnd"
                          />
                          <YAxis 
                            tick={{ fill: '#888888', fontSize: 10 }} 
                            stroke="#2a2a2a"
                            tickFormatter={(v) => `$${v}`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1a1a1f',
                              border: '1px solid #2a2a2a',
                              borderRadius: '8px',
                              color: '#fff',
                            }}
                            formatter={(value: number) => [formatCurrency(value), 'P&L']}
                          />
                          <ReferenceLine y={0} stroke="#2a2a2a" />
                          <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                            {dailyPnlData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.isProfit ? '#26de81' : '#fc5c65'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-[#888888]">
                      <div className="text-center">
                        <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No trading data yet.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Equity Curve */}
              <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm uppercase tracking-wider text-[#888888]">EQUITY CURVE</h3>
                  <div className="flex items-center gap-4 text-xs">
                    <span className={`font-mono font-bold ${equityCurve && equityCurve.totalPnl >= 0 ? 'text-[#26de81]' : 'text-[#fc5c65]'}`}>
                      {equityCurve ? (equityCurve.totalPnl >= 0 ? '+' : '') + formatCurrency(equityCurve.totalPnl) : '$0.00'}
                    </span>
                  </div>
                </div>
                
                {equityCurve && equityCurve.equityCurve.length > 1 ? (
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart 
                        data={equityCurve.equityCurve} 
                        margin={{ top: 10, right: 30, left: 60, bottom: 10 }}
                      >
                        <defs>
                          <linearGradient id="pnlGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#26de81" stopOpacity={0.4} />
                            <stop offset="100%" stopColor="#26de81" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tick={{ fill: '#666', fontSize: 10 }}
                          tickFormatter={(v) => format(new Date(v), 'MMM d')}
                          stroke="#333"
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: '#666', fontSize: 10 }}
                          tickFormatter={(v) => `${v >= 0 ? '+' : ''}$${Math.abs(v).toLocaleString()}`}
                          stroke="#333"
                          tickLine={false}
                          axisLine={false}
                          domain={['auto', 'auto']}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1a1a1f',
                            border: '1px solid #333',
                            borderRadius: '6px',
                            color: '#fff',
                          }}
                          labelFormatter={(v) => format(new Date(v as string), 'MMMM d, yyyy')}
                          formatter={(value: number) => [
                            <span key="pnl" className={value >= 0 ? 'text-[#26de81] font-bold' : 'text-[#fc5c65] font-bold'}>
                              {value >= 0 ? '+' : ''}{formatCurrency(value)}
                            </span>, 
                            'P&L'
                          ]}
                        />
                        <ReferenceLine y={0} stroke="#555" strokeWidth={1} strokeDasharray="3 3" />
                        <Area 
                          type="monotone" 
                          dataKey="cumulative" 
                          stroke="#26de81" 
                          strokeWidth={2} 
                          fill="url(#pnlGradient)" 
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-[#888888]">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-white">$0.00</p>
                      <p className="text-sm mt-1">Add trades to see your equity curve</p>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Recent Trades */}
              <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm uppercase tracking-wider text-[#888888]">Recent Trades</h3>
                  <span className="text-xs text-[#888888]">{trades.length} total trades</span>
                </div>
                <TradeList trades={trades} onEdit={handleEditTrade} onRefresh={fetchData} />
              </div>
            </div>
          ) : (
            /* Calendar View */
            <div className="bg-[#1a1a1f] border border-[#2a2a2a] rounded-lg p-5">
              {/* Month Navigation */}
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-white">
                  {format(calendarMonth, 'MMMM yyyy')}
                </h3>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}
                    className="text-[#888888] hover:text-white hover:bg-[#2a2a2a]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCalendarMonth(new Date())}
                    className="text-xs text-[#888888] hover:text-white hover:bg-[#2a2a2a] px-3"
                  >
                    Today
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}
                    className="text-[#888888] hover:text-white hover:bg-[#2a2a2a]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              
              {/* Calendar Grid with Inline Weekly Totals */}
              <div>
                {/* Day Headers + Total Header */}
                <div className="grid grid-cols-8 gap-1 mb-1">
                  {weekDays.map((day) => (
                    <div key={day} className="text-center text-xs uppercase tracking-wider text-[#888888] py-2 font-medium">
                      {day}
                    </div>
                  ))}
                  <div className="text-center text-xs uppercase tracking-wider text-[#888888] py-2 font-medium">
                    Total
                  </div>
                </div>
                
                {/* Calendar Grid with Weekly Totals */}
                {Array.from({ length: 6 }).map((_, weekIdx) => {
                  const weekDays_slice = calendarDays.slice(weekIdx * 7, (weekIdx + 1) * 7);
                  const weekTotal = weeklyTotals[weekIdx]?.total || 0;
                  const hasCurrentMonthDays = weekDays_slice.some(day => isSameMonth(day, calendarMonth));
                  
                  if (!hasCurrentMonthDays) return null;
                  
                  return (
                    <div key={weekIdx} className="grid grid-cols-8 gap-1 mb-1">
                      {weekDays_slice.map((day, dayIdx) => {
                        const summary = summaries.find(s => isSameDay(new Date(s.date), day));
                        const isCurrentMonth = isSameMonth(day, calendarMonth);
                        
                        return (
                          <CalendarCell
                            key={dayIdx}
                            date={day}
                            summary={summary}
                            onClick={() => handleCalendarCellClick(day)}
                            isCurrentMonth={isCurrentMonth}
                          />
                        );
                      })}
                      {/* Weekly Total Cell */}
                      <div className={`min-h-[90px] p-2 rounded-lg border flex flex-col items-center justify-center ${
                        weekTotal === 0 
                          ? 'bg-[#0f0f0f] border-[#1a1a1a]' 
                          : weekTotal >= 0 
                            ? 'bg-[#0d3d2a] border-[#26de81]/30' 
                            : 'bg-[#3d1a1a] border-[#fc5c65]/30'
                      }`}>
                        <span className="text-[10px] text-[#888888] uppercase">Week {weekIdx + 1}</span>
                        <span className={`font-mono font-bold text-sm mt-1 ${weekTotal >= 0 ? 'text-[#26de81]' : 'text-[#fc5c65]'}`}>
                          {weekTotal === 0 ? '-' : `${weekTotal >= 0 ? '+' : ''}${formatCurrency(weekTotal)}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {/* Monthly Total */}
              <div className="mt-4 pt-4 border-t border-[#2a2a2a]">
                <div className="flex items-center justify-between bg-[#1e1e24] rounded px-4 py-3 border border-[#2a2a2a] max-w-md mx-auto">
                  <span className="text-sm text-[#888888] uppercase font-medium">Monthly Total</span>
                  <span className={`font-mono font-bold text-xl ${
                    weeklyTotals.reduce((sum, w) => sum + w.total, 0) >= 0 ? 'text-[#26de81]' : 'text-[#fc5c65]'
                  }`}>
                    {weeklyTotals.reduce((sum, w) => sum + w.total, 0) >= 0 ? '+' : ''}
                    {formatCurrency(weeklyTotals.reduce((sum, w) => sum + w.total, 0))}
                  </span>
                </div>
              </div>
              
              {/* Legend */}
              <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t border-[#2a2a2a]">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#0d3d2a] border border-[#26de81]/30" />
                  <span className="text-xs text-[#888888]">Profitable Day</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#3d1a1a] border border-[#fc5c65]/30" />
                  <span className="text-xs text-[#888888]">Losing Day</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#1e1e24] border border-[#2a2a2a]" />
                  <span className="text-xs text-[#888888]">No Trades</span>
                </div>
              </div>
            </div>
          )}
        </main>
        
        {/* Footer */}
        <footer className="bg-[#0d0d0d] border-t border-[#2a2a2a] py-3">
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-between text-xs text-[#888888]">
            <span>TradeBoard - Trading Analytics Dashboard</span>
            <span>Starting Balance: {formatCurrency(settings?.startingBalance || 50000)}</span>
          </div>
        </footer>
        
        <TradeModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setSelectedTrade(null);
            setSelectedDate(undefined);
          }}
          trade={selectedTrade}
          date={selectedDate}
          onSuccess={fetchData}
        />
        
        <SettingsModal
          isOpen={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
          settings={settings}
          onSuccess={fetchData}
        />
      </div>
    </TooltipProvider>
  );
}
