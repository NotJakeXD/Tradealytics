import { useState, useEffect } from "react";
import { supabase } from "@/integrationssupa/client";

interface MoodPerformance {
  mood: string;
  wins: number;
  losses: number;
  winRate: number;
  totalPL: number;
}

interface MoodPerformanceStats {
  performances: MoodPerformance[];
  loading: boolean;
}

export const useMoodPerformance = () => {
  const [stats, setStats] = useState<MoodPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMoodPerformance();
  }, []);

  const fetchMoodPerformance = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch mindset checks
      const { data: mindsetChecks } = await supabase
        .from("mindset_checks")
        .select("*")
        .eq("user_id", user.id)
        .order("check_date", { ascending: false });

      // Fetch trades
      const { data: trades } = await supabase
        .from("journal_entries")
        .select("*")
        .order("trade_date", { ascending: true });

      if (!mindsetChecks || !trades) {
        setStats([]);
        return;
      }

      // Group mood checks by date
      const moodByDate: Record<string, string> = {};
      mindsetChecks.forEach(check => {
        const dateKey = new Date(check.check_date).toISOString().split('T')[0];
        // Use the first check of the day (most recent query first, so last one wins for earliest)
        moodByDate[dateKey] = check.emotional_state;
      });

      // Calculate performance by mood
      const moodStats: Record<string, { wins: number; losses: number; totalPL: number }> = {};

      trades.forEach(trade => {
        if (trade.profit_loss === null) return;
        
        const tradeDateKey = new Date(trade.trade_date).toISOString().split('T')[0];
        const mood = moodByDate[tradeDateKey];
        
        if (!mood) return; // No mood check for this day

        if (!moodStats[mood]) {
          moodStats[mood] = { wins: 0, losses: 0, totalPL: 0 };
        }

        moodStats[mood].totalPL += trade.profit_loss;
        if (trade.profit_loss > 0) {
          moodStats[mood].wins++;
        } else {
          moodStats[mood].losses++;
        }
      });

      // Convert to array with calculated win rates
      const performances: MoodPerformance[] = Object.entries(moodStats)
        .map(([mood, data]) => ({
          mood,
          wins: data.wins,
          losses: data.losses,
          winRate: (data.wins + data.losses) > 0 
            ? (data.wins / (data.wins + data.losses)) * 100 
            : 0,
          totalPL: data.totalPL,
        }))
        .sort((a, b) => {
          // Sort by mood quality (Great > Good > Okay > Bad > Horrible)
          const moodOrder = { "Great": 1, "Good": 2, "Okay": 3, "Bad": 4, "Horrible": 5 };
          return (moodOrder[a.mood as keyof typeof moodOrder] || 99) - 
                 (moodOrder[b.mood as keyof typeof moodOrder] || 99);
        });

      setStats(performances);
    } catch (error) {
      console.error("Error fetching mood performance:", error);
    } finally {
      setLoading(false);
    }
  };

  return { stats, loading, refetch: fetchMoodPerformance };
};
