import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrationssupa/client";
import { BottomNav } from "@/components/BottomNav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, TrendingUp, TrendingDown, Target, PieChart, Calendar, Brain, Award, Database, Trash2, Pencil, Wallet, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTradeStats } from "@/hooks/useTradeStats";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RePieChart, Pie, Cell } from "recharts";
import { Progress } from "@/components/ui/progress";
import { ImportData } from "@/components/trading/ImportData";
import { EditTradeDialog } from "@/components/trading/EditTradeDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { DailyPLCalendar } from "@/components/trading/DailyPLCalendar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

interface TradeEntry {
  id: string;
  symbol: string;
  direction: string;
  entry_price: number;
  exit_price: number | null;
  position_size: number;
  profit_loss: number;
  risk_reward?: number | null;
  trade_date: string;
  notes: string | null;
  what_went_well: string | null;
  what_to_improve: string | null;
}

export default function Stats() {
  const navigate = useNavigate();
  const { stats, loading, refetch } = useTradeStats();
  
  const [showImport, setShowImport] = useState(false);
  const [trades, setTrades] = useState<TradeEntry[]>([]);
  const [loadingTrades, setLoadingTrades] = useState(false);
  const [editingTrade, setEditingTrade] = useState<TradeEntry | null>(null);
  const [profitPeriod, setProfitPeriod] = useState<string>("all");
  const [isTradeHistoryOpen, setIsTradeHistoryOpen] = useState(true);

  useEffect(() => {
    checkAuth();
    fetchTrades();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
    }
  };

  const fetchTrades = async () => {
    setLoadingTrades(true);
    const { data, error } = await supabase
      .from("journal_entries")
      .select("*")
      .order("trade_date", { ascending: false });

    if (error) {
      console.error("Error fetching trades:", error);
    } else {
      setTrades(data || []);
    }
    setLoadingTrades(false);
  };

  const handleDeleteTrade = async (id: string) => {
    if (!confirm("Are you sure you want to delete this trade?")) {
      return;
    }

    const { error } = await supabase
      .from("journal_entries")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error("Failed to delete trade");
      console.error(error);
    } else {
      toast.success("Trade deleted");
      fetchTrades();
      refetch();
    }
  };

  const handleClearAllTrades = async () => {
    if (!confirm("Are you sure you want to delete ALL trades? This cannot be undone.")) {
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("journal_entries")
      .delete()
      .eq("user_id", user.id);

    if (error) {
      toast.error("Failed to clear trades");
      console.error(error);
    } else {
      toast.success("All trades cleared");
      fetchTrades();
      refetch();
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (loading || !stats) {
    return (
      <div className="min-h-screen bg-background pb-20 flex items-center justify-center">
        <p className="text-muted-foreground">Loading your stats...</p>
      </div>
    );
  }

  const emotionData = Object.entries(stats.emotionBreakdown).map(([name, value]) => ({
    name,
    value,
  }));

  const getFilteredProfit = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const filtered = trades.filter(trade => {
      const tradeDate = new Date(trade.trade_date);
      const tradeDateOnly = new Date(tradeDate.getFullYear(), tradeDate.getMonth(), tradeDate.getDate());
      
      switch (profitPeriod) {
        case "today":
          return tradeDateOnly.getTime() === today.getTime();
        case "yesterday":
          const yesterday = new Date(today);
          yesterday.setDate(yesterday.getDate() - 1);
          return tradeDateOnly.getTime() === yesterday.getTime();
        case "7days":
          const week = new Date(today);
          week.setDate(week.getDate() - 7);
          return tradeDateOnly >= week;
        case "30days":
          const month = new Date(today);
          month.setDate(month.getDate() - 30);
          return tradeDateOnly >= month;
        case "lastmonth":
          const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
          return tradeDateOnly >= lastMonthStart && tradeDateOnly <= lastMonthEnd;
        case "365days":
          const year = new Date(today);
          year.setDate(year.getDate() - 365);
          return tradeDateOnly >= year;
        default:
          return true;
      }
    });

    const totalProfit = filtered.reduce((sum, trade) => sum + (trade.profit_loss > 0 ? trade.profit_loss : 0), 0);
    const totalLoss = filtered.reduce((sum, trade) => sum + (trade.profit_loss < 0 ? Math.abs(trade.profit_loss) : 0), 0);
    
    return { totalProfit, totalLoss };
  };

  const filteredProfitData = getFilteredProfit();

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-light">Performance Analytics</h1>
        </div>

        {/* Total Account Balance */}
        <Card className="border-primary/20 bg-gradient-to-br from-green-500/5 to-transparent">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Wallet className="h-5 w-5 text-primary" />
              Total Account Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold">
              ${stats.currentBalance.toFixed(2)}
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Started with ${stats.startingBalance.toFixed(2)}
              <span className={`ml-2 font-semibold ${
                (stats.totalProfit - stats.totalLoss) > 0 
                  ? 'text-green-500' 
                  : (stats.totalProfit - stats.totalLoss) < 0
                  ? 'text-red-500'
                  : 'text-foreground'
              }`}>
                ({(stats.totalProfit - stats.totalLoss) > 0 ? '+' : ''}
                ${(stats.totalProfit - stats.totalLoss).toFixed(2)})
              </span>
            </p>
          </CardContent>
        </Card>

        {/* Core Performance Stats */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Target className="h-5 w-5" />
            Core Performance
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Win Rate</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.winRate.toFixed(1)}%</div>
                <Progress value={stats.winRate} className="mt-2" />
                <p className="text-xs text-muted-foreground mt-2">
                  {stats.winningTrades}W / {stats.losingTrades}L
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription>Total Profit</CardDescription>
                  <Select value={profitPeriod} onValueChange={setProfitPeriod}>
                    <SelectTrigger className="w-[140px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Time</SelectItem>
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="yesterday">Yesterday</SelectItem>
                      <SelectItem value="7days">Last 7 Days</SelectItem>
                      <SelectItem value="30days">Last 30 Days</SelectItem>
                      <SelectItem value="lastmonth">Last Month</SelectItem>
                      <SelectItem value="365days">Last 365 Days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-3xl font-bold ${
                  (filteredProfitData.totalProfit - filteredProfitData.totalLoss) > 0 
                    ? 'text-green-500' 
                    : (filteredProfitData.totalProfit - filteredProfitData.totalLoss) < 0
                    ? 'text-red-500'
                    : 'text-foreground'
                }`}>
                  {(filteredProfitData.totalProfit - filteredProfitData.totalLoss) > 0 ? '+' : ''}
                  ${(filteredProfitData.totalProfit - filteredProfitData.totalLoss).toFixed(2)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Net P&L
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Avg Risk:Reward</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {stats.avgRiskReward > 0 ? `1:${stats.avgRiskReward.toFixed(1)}` : 'N/A'}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Average across all trades
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Trades</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.totalTrades}</div>
                <p className="text-xs text-muted-foreground mt-2">
                  Closed positions
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Equity Curve */}
        {stats.equityCurve.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Equity Curve
              </CardTitle>
              <CardDescription>Account balance over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={stats.equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="balance" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Daily P&L Calendar */}
        <DailyPLCalendar trades={trades} />

        {/* Discipline & Habits */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Discipline & Habits
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Winning Streak
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold flex items-center gap-2">
                  {stats.winningStreak > 0 && <span className="text-2xl">🔥</span>}
                  {stats.winningStreak} days
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Consecutive winning days!
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Daily Prep Completion</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.dailyPrepCompletion.toFixed(0)}%</div>
                <Progress value={stats.dailyPrepCompletion} className="mt-2" />
                <p className="text-xs text-muted-foreground mt-2">
                  This week (Mon-Fri)
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Trade Analysis */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <PieChart className="h-5 w-5" />
            Trade Analysis
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {stats.mostProfitableAsset && (
              <Card>
                <CardHeader>
                  <CardTitle>Most Profitable Asset This Week</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-500">
                    {stats.mostProfitableAsset}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Focus on what works for you
                  </p>
                </CardContent>
              </Card>
            )}

            {stats.topProfitableDays.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Most Profitable Days</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {stats.topProfitableDays.map((dayData, idx) => (
                      <div key={dayData.day} className="flex items-center justify-between">
                        <span className="text-lg font-bold">
                          #{idx + 1} {dayData.day}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          ${dayData.profit.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-3">
                    Your best trading days of the week
                  </p>
                </CardContent>
              </Card>
            )}

            {emotionData.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Emotional State Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <RePieChart>
                      <Pie
                        data={emotionData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {emotionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RePieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

          </div>
        </div>

        {/* Import Historical Data Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Database className="h-5 w-5" />
              Import Historical Data
            </h2>
            <Button
              variant="outline"
              onClick={() => setShowImport(!showImport)}
            >
              {showImport ? "Hide" : "Show"} Import
            </Button>
          </div>
          
          {showImport && (
            <ImportData onComplete={() => {
              refetch();
              fetchTrades();
              setShowImport(false);
            }} />
          )}
        </div>

        {/* Trade History Section */}
        <Collapsible open={isTradeHistoryOpen} onOpenChange={setIsTradeHistoryOpen}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" className="p-0 hover:bg-transparent">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Trade History
                    <ChevronDown className={`h-4 w-4 transition-transform ${isTradeHistoryOpen ? 'rotate-180' : ''}`} />
                  </h2>
                </Button>
              </CollapsibleTrigger>
              {trades.length > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleClearAllTrades}
                >
                  Clear All Trades
                </Button>
              )}
            </div>
            
            <CollapsibleContent>
              {loadingTrades ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground">Loading trades...</p>
                  </CardContent>
                </Card>
              ) : trades.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground">No trades recorded yet</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {trades.map((trade) => (
                    <Card key={trade.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-lg">{trade.symbol}</span>
                              <span className="text-sm text-muted-foreground capitalize">
                                {trade.direction}
                              </span>
                              <span className={`font-bold ${
                                trade.profit_loss > 0 
                                  ? 'text-green-500' 
                                  : trade.profit_loss < 0
                                  ? 'text-red-500'
                                  : 'text-foreground'
                              }`}>
                                {trade.profit_loss > 0 ? '+' : ''}${trade.profit_loss?.toFixed(2)}
                              </span>
                              {trade.risk_reward && (
                                <span className="text-sm text-muted-foreground">
                                  R:R 1:{trade.risk_reward.toFixed(1)}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(trade.trade_date)}
                            </p>
                            {(trade.notes || trade.what_went_well || trade.what_to_improve) && (
                              <p className="text-sm text-muted-foreground mt-2">
                                {trade.notes || trade.what_went_well || trade.what_to_improve}
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setEditingTrade(trade)}
                              className="text-muted-foreground hover:text-primary"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteTrade(trade.id)}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CollapsibleContent>
          </div>
        </Collapsible>
      </div>

      {editingTrade && (
        <EditTradeDialog
          trade={editingTrade}
          open={!!editingTrade}
          onOpenChange={(open) => !open && setEditingTrade(null)}
          onSuccess={() => {
            fetchTrades();
            refetch();
          }}
        />
      )}

      <BottomNav />
    </div>
  );
}
