import { useState, useEffect } from "react";
import { supabase } from "@/integrationssupa/client";

interface TradeStats {
  winRate: number;
  avgRiskReward: number;
  profitFactor: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  totalProfit: number;
  totalLoss: number;
  weeklyProfit: number;
  winningStreak: number;
  dailyPrepCompletion: number;
  mostProfitableAsset: string | null;
  topProfitableDays: { day: string; profit: number }[];
  emotionBreakdown: Record<string, number>;
  equityCurve: { date: string; balance: number }[];
  startingBalance: number;
  currentBalance: number;
  monthlyProfits: { month: string; profit: number }[];
  quarterlyProfits: { quarter: string; profit: number }[];
}

export const useTradeStats = () => {
  const [stats, setStats] = useState<TradeStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch user profile for starting balance
      const { data: profileData } = await supabase
        .from("profiles")
        .select("starting_balance")
        .eq("id", user.id)
        .single();

      const startingBalance = profileData?.starting_balance || 10000;

      // Fetch all journal entries
      const { data: entries } = await supabase
        .from("journal_entries")
        .select("*")
        .order("trade_date", { ascending: false });

      // Fetch daily prep data
      const { data: dailyPrep } = await supabase
        .from("daily_prep")
        .select("prep_date");

      // Fetch mindset checks for emotion breakdown
      const { data: mindsetChecks } = await supabase
        .from("mindset_checks")
        .select("emotional_state");

      // Calculate core stats
      const trades = entries || [];
      // Include trades with profit_loss even if exit_price is null (for imported trades)
      const closedTrades = trades.filter(t => t.profit_loss !== null);
      
      const winningTrades = closedTrades.filter(t => (t.profit_loss || 0) > 0);
      const losingTrades = closedTrades.filter(t => (t.profit_loss || 0) < 0);
      
      const totalProfit = winningTrades.reduce((sum, t) => sum + (t.profit_loss || 0), 0);
      const totalLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.profit_loss || 0), 0));
      
      const winRate = closedTrades.length > 0 
        ? (winningTrades.length / closedTrades.length) * 100 
        : 0;

      const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : 0;

      // Calculate average R:R - use stored risk_reward if available, otherwise calculate
      const rrValues: number[] = [];
      closedTrades.forEach(t => {
        // @ts-ignore - risk_reward may not be in type yet
        if (t.risk_reward !== null && t.risk_reward !== undefined) {
          // @ts-ignore
          rrValues.push(t.risk_reward);
        } else if (t.exit_price !== null) {
          const risk = Math.abs(t.entry_price - (t.exit_price || 0));
          const reward = Math.abs((t.profit_loss || 0));
          if (risk > 0) {
            rrValues.push(reward / risk);
          }
        }
      });
      const avgRiskReward = rrValues.length > 0
        ? rrValues.reduce((sum, val) => sum + val, 0) / rrValues.length
        : 0;

      // Calculate winning streak - consecutive days with winning trades
      const winningStreak = calculateWinningStreak(closedTrades);

      // Calculate daily prep completion (current week, Monday-Sunday)
      const now = new Date();
      const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
      
      // Find Monday of current week
      const weekStart = new Date(now);
      const daysFromMonday = currentDay === 0 ? 6 : currentDay - 1; // If Sunday, go back 6 days
      weekStart.setDate(now.getDate() - daysFromMonday);
      weekStart.setHours(0, 0, 0, 0);
      
      // Find Sunday of current week
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      // Count weekdays in current week (Monday-Friday)
      const weekdaysCount = 5;
      
      // Count prep days in current week
      const weekPrepDays = (dailyPrep || []).filter(prep => {
        const prepDate = new Date(prep.prep_date);
        return prepDate >= weekStart && prepDate <= weekEnd;
      }).length;
      
      const dailyPrepCompletion = (weekPrepDays / weekdaysCount) * 100;

      // Most profitable asset this week (Sunday to Saturday)
      const currentWeekStart = new Date();
      currentWeekStart.setHours(0, 0, 0, 0);
      const dayOfWeek = currentWeekStart.getDay(); // 0 = Sunday, 1 = Monday, etc.
      currentWeekStart.setDate(currentWeekStart.getDate() - dayOfWeek); // Go back to Sunday
      
      const weeklyTrades = closedTrades.filter(t => 
        new Date(t.trade_date) >= currentWeekStart
      );
      
      const assetProfits: Record<string, number> = {};
      weeklyTrades.forEach(t => {
        if (!assetProfits[t.symbol]) assetProfits[t.symbol] = 0;
        assetProfits[t.symbol] += t.profit_loss || 0;
      });
      
      const mostProfitableAsset = Object.keys(assetProfits).length > 0
        ? Object.entries(assetProfits).sort((a, b) => b[1] - a[1])[0][0]
        : null;

      // Calculate weekly profit
      const weeklyProfit = weeklyTrades.reduce((sum, t) => sum + (t.profit_loss || 0), 0);

      // Emotion breakdown
      const emotionBreakdown: Record<string, number> = {};
      (mindsetChecks || []).forEach(check => {
        const emotion = check.emotional_state;
        emotionBreakdown[emotion] = (emotionBreakdown[emotion] || 0) + 1;
      });

      // Calculate top 2 most profitable days of the week
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayProfits: Record<string, number> = {};
      
      closedTrades.forEach(t => {
        const dayOfWeek = new Date(t.trade_date).getDay();
        const dayName = dayNames[dayOfWeek];
        dayProfits[dayName] = (dayProfits[dayName] || 0) + (t.profit_loss || 0);
      });

      const topProfitableDays = Object.entries(dayProfits)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([day, profit]) => ({ day, profit }));

      // Calculate monthly profits
      const monthlyProfitsMap: Record<string, number> = {};
      closedTrades.forEach(t => {
        const date = new Date(t.trade_date);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        monthlyProfitsMap[monthKey] = (monthlyProfitsMap[monthKey] || 0) + (t.profit_loss || 0);
      });
      const monthlyProfits = Object.entries(monthlyProfitsMap)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([month, profit]) => ({ month, profit }));

      // Calculate quarterly profits
      const quarterlyProfitsMap: Record<string, number> = {};
      closedTrades.forEach(t => {
        const date = new Date(t.trade_date);
        const quarter = Math.floor(date.getMonth() / 3) + 1;
        const quarterKey = `${date.getFullYear()}-Q${quarter}`;
        quarterlyProfitsMap[quarterKey] = (quarterlyProfitsMap[quarterKey] || 0) + (t.profit_loss || 0);
      });
      const quarterlyProfits = Object.entries(quarterlyProfitsMap)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([quarter, profit]) => ({ quarter, profit }));

      // Equity curve - aggregate by date to avoid duplicates
      // Sort trades by date ascending (oldest first) for accurate equity curve
      const sortedTrades = [...closedTrades].sort((a, b) => 
        new Date(a.trade_date).getTime() - new Date(b.trade_date).getTime()
      );
      
      // Use user's actual starting balance from profile
      let runningBalance = startingBalance;
      const dailyBalances: Record<string, number> = {};
      
      sortedTrades.forEach(t => {
        const dateKey = new Date(t.trade_date).toISOString().split('T')[0];
        if (!dailyBalances[dateKey]) {
          dailyBalances[dateKey] = runningBalance;
        }
        runningBalance += t.profit_loss || 0;
        dailyBalances[dateKey] = runningBalance;
      });

      const equityCurve = Object.entries(dailyBalances)
        .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
        .map(([date, balance]) => ({
          date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }),
          balance: Math.round(balance * 100) / 100,
        }));

      const currentBalance = startingBalance + (totalProfit - totalLoss);

      setStats({
        winRate,
        avgRiskReward,
        profitFactor,
        totalTrades: closedTrades.length,
        winningTrades: winningTrades.length,
        losingTrades: losingTrades.length,
        totalProfit,
        totalLoss,
        weeklyProfit,
        winningStreak,
        dailyPrepCompletion,
        mostProfitableAsset,
        topProfitableDays,
        emotionBreakdown,
        equityCurve,
        startingBalance,
        currentBalance,
        monthlyProfits,
        quarterlyProfits,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateWinningStreak = (trades: any[]) => {
    if (trades.length === 0) return 0;

    // Group trades by date and calculate daily P&L
    const dailyPL: Record<string, number> = {};
    trades.forEach(trade => {
      const dateKey = new Date(trade.trade_date).toISOString().split('T')[0];
      if (!dailyPL[dateKey]) {
        dailyPL[dateKey] = 0;
      }
      dailyPL[dateKey] += trade.profit_loss || 0;
    });

    // Get sorted dates (most recent first)
    const sortedDates = Object.keys(dailyPL).sort((a, b) => 
      new Date(b).getTime() - new Date(a).getTime()
    );

    if (sortedDates.length === 0) return 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const mostRecentDate = new Date(sortedDates[0]);
    mostRecentDate.setHours(0, 0, 0, 0);
    
    const daysDiff = Math.floor((today.getTime() - mostRecentDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // Allow for weekends - if last trade was Friday, today is Monday (3 days), still count
    // Generally allow up to 4 days gap to account for weekends + holidays
    if (daysDiff > 4) return 0;

    // Count consecutive winning days (1 win = 1 streak)
    let streak = 0;
    for (const dateKey of sortedDates) {
      if (dailyPL[dateKey] > 0) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  };

  return { stats, loading, refetch: fetchStats };
};
