import { Card, CardContent } from "@/components/ui/card";
import { useTradeStats } from "@/hooks/useTradeStats";
import { useEffect } from "react";
import { supabase } from "@/integrationssupa/client";

export const ProgressStats = () => {
  const { stats: tradeStats, loading, refetch } = useTradeStats();

  // Subscribe to real-time updates for journal entries
  useEffect(() => {
    const channel = supabase
      .channel('journal-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'journal_entries'
        },
        () => {
          console.log('Trade data updated, refreshing stats...');
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetch]);

  const stats = {
    winningStreak: tradeStats?.winningStreak || 0,
    weeklyProfit: tradeStats?.weeklyProfit || 0,
    totalTrades: tradeStats?.totalTrades || 0,
    winRate: Math.round(tradeStats?.winRate || 0),
  };

  if (loading) {
    return (
      <div className="space-y-4 px-4">
        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider text-center">
          Your Progress
        </h2>
        <div className="grid gap-3 grid-cols-4 max-w-2xl mx-auto">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="bg-black border-black rounded-none aspect-square flex items-center justify-center animate-pulse">
              <CardContent className="p-4" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4">
      <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider text-center">
        Your Progress
      </h2>
      
      <div className="grid gap-3 grid-cols-4 max-w-2xl mx-auto">
        <Card className="bg-black border-black rounded-none aspect-square flex items-center justify-center hover:shadow-md transition-shadow relative">
          {stats.winningStreak > 0 && (
            <div className="absolute -top-1.5 -left-1.5 text-xl leading-none">🔥</div>
          )}
          <CardContent className="p-4 text-center flex flex-col items-center justify-center h-full gap-1">
            <p className="text-xl md:text-2xl font-light text-white">{stats.winningStreak}</p>
            <p className="text-[9px] md:text-[10px] text-white/70 uppercase tracking-wide leading-tight">
              Win<br />Streak
            </p>
          </CardContent>
        </Card>

        <Card className="bg-black border-black rounded-none overflow-hidden aspect-square flex items-center justify-center hover:shadow-md transition-shadow">
          <CardContent className="p-4 text-center flex flex-col items-center justify-center h-full gap-1">
            <p className={`text-lg md:text-xl font-light ${
              stats.weeklyProfit > 0 
                ? 'text-green-500' 
                : stats.weeklyProfit < 0
                ? 'text-red-500'
                : 'text-white'
            }`}>
              {stats.weeklyProfit > 0 ? '+' : ''}
              {Math.abs(stats.weeklyProfit) >= 1000 
                ? `$${(stats.weeklyProfit / 1000).toFixed(1)}k`
                : `$${Math.round(stats.weeklyProfit)}`
              }
            </p>
            <p className="text-[9px] md:text-[10px] text-white/70 uppercase tracking-wide leading-tight">
              Weekly<br />P&L
            </p>
          </CardContent>
        </Card>

        <Card className="bg-black border-black rounded-none overflow-hidden aspect-square flex items-center justify-center hover:shadow-md transition-shadow">
          <CardContent className="p-4 text-center flex flex-col items-center justify-center h-full gap-1">
            <p className="text-xl md:text-2xl font-light text-white">{stats.totalTrades}</p>
            <p className="text-[9px] md:text-[10px] text-white/70 uppercase tracking-wide leading-tight">
              Total<br />Trades
            </p>
          </CardContent>
        </Card>

        <Card className="bg-black border-black rounded-none overflow-hidden aspect-square flex items-center justify-center hover:shadow-md transition-shadow">
          <CardContent className="p-4 text-center flex flex-col items-center justify-center h-full gap-1">
            <p className="text-xl md:text-2xl font-light text-white">{stats.winRate}%</p>
            <p className="text-[9px] md:text-[10px] text-white/70 uppercase tracking-wide leading-tight">
              Win<br />Rate
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
