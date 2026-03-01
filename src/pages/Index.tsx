import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { DailyPrep } from "@/components/trading/DailyPrep";
import { JournalTrade } from "@/components/trading/JournalTrade";
import { MindsetCheck } from "@/components/trading/MindsetCheck";
import { ProgressStats } from "@/components/trading/ProgressStats";
import { PositionSizeCalculator } from "@/components/trading/PositionSizeCalculator";
import { OnboardingBalance } from "@/components/OnboardingBalance";
import { BottomNav } from "@/components/BottomNav";
import { supabase } from "@/integrationssupa/client";
import type { User, Session } from "@supabase/supabase-js";

const Index = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<{ first_name: string; last_name: string | null; starting_balance: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDailyPrep, setShowDailyPrep] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [showMindset, setShowMindset] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [dailyPrepCompleted, setDailyPrepCompleted] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    // Check if daily prep was completed today
    const completedDate = localStorage.getItem("dailyPrepCompleted");
    const today = new Date().toDateString();
    setDailyPrepCompleted(completedDate === today);
  }, []);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (!session) {
        navigate("/auth");
      } else {
        // Fetch profile data
        setTimeout(() => {
          fetchProfile(session.user.id);
        }, 0);
      }
    });

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (!session) {
        navigate("/auth");
      } else {
        fetchProfile(session.user.id);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("first_name, last_name, starting_balance, onboarding_completed")
      .eq("id", userId)
      .single();

    if (error) {
      console.error("Error fetching profile:", error);
      return;
    }

    setProfile(data);
    
    // Show onboarding if not completed
    if (!data.onboarding_completed) {
      setShowOnboarding(true);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 md:p-12 pb-32">
      {showOnboarding && user && (
        <OnboardingBalance 
          userId={user.id} 
          onComplete={() => {
            setShowOnboarding(false);
            fetchProfile(user.id);
          }} 
        />
      )}
      
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header Section */}
        <div className="space-y-4 text-center pt-8">
          <h1 className="text-6xl md:text-7xl font-light tracking-tight">
            {getGreeting()}, <span className="font-medium">{profile?.first_name || "trader"}</span>
          </h1>
          <p className="text-lg text-muted-foreground">
            Trade your plan, not your emotions.
          </p>
        </div>

        {/* Progress Section */}
        <ProgressStats />


        {/* Playing Card Style Action Cards */}
        <div className="grid gap-6 grid-cols-2 lg:grid-cols-4 px-4 max-w-5xl mx-auto">
          <Card 
            className={`cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-border rounded-none overflow-hidden aspect-[2.5/3.5] ${
              dailyPrepCompleted ? 'opacity-50' : ''
            }`}
            onClick={() => setShowDailyPrep(true)}
          >
            <CardContent className="p-8 text-center space-y-4 flex flex-col items-center justify-center h-full">
              <div className="w-20 h-20 mx-auto mb-3 rounded-none bg-foreground/5 flex items-center justify-center">
                <span className="text-4xl">{dailyPrepCompleted ? '✅' : '📊'}</span>
              </div>
              <h3 className="font-medium text-lg">Daily Prep</h3>
              <p className="text-sm text-muted-foreground">
                {dailyPrepCompleted ? 'Completed today' : 'Set your bias & risk'}
              </p>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-border rounded-none overflow-hidden aspect-[2.5/3.5]"
            onClick={() => setShowJournal(true)}
          >
            <CardContent className="p-8 text-center space-y-4 flex flex-col items-center justify-center h-full">
              <div className="w-20 h-20 mx-auto mb-3 rounded-none bg-foreground/5 flex items-center justify-center">
                <span className="text-4xl">📝</span>
              </div>
              <h3 className="font-medium text-lg">Journal a Trade</h3>
              <p className="text-sm text-muted-foreground">
                Document your trade
              </p>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-border rounded-none overflow-hidden aspect-[2.5/3.5]"
            onClick={() => setShowMindset(true)}
          >
            <CardContent className="p-8 text-center space-y-4 flex flex-col items-center justify-center h-full">
              <div className="w-20 h-20 mx-auto mb-3 rounded-none bg-foreground/5 flex items-center justify-center">
                <span className="text-4xl">🧠</span>
              </div>
              <h3 className="font-medium text-lg">Mindset Check</h3>
              <p className="text-sm text-muted-foreground">
                How are you feeling?
              </p>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-border rounded-none overflow-hidden aspect-[2.5/3.5]"
            onClick={() => setShowCalculator(true)}
          >
            <CardContent className="p-8 text-center space-y-4 flex flex-col items-center justify-center h-full">
              <div className="w-20 h-20 mx-auto mb-3 rounded-none bg-foreground/5 flex items-center justify-center">
                <span className="text-4xl">🧮</span>
              </div>
              <h3 className="font-medium text-lg">Position Sizing</h3>
              <p className="text-sm text-muted-foreground">
                Calculate lot size
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Modals/Dialogs */}
        {showDailyPrep && (
          <DailyPrep 
            onClose={() => setShowDailyPrep(false)} 
            onComplete={() => setDailyPrepCompleted(true)}
          />
        )}
        {showJournal && <JournalTrade onClose={() => setShowJournal(false)} />}
        {showMindset && <MindsetCheck onClose={() => setShowMindset(false)} />}
        {showCalculator && <PositionSizeCalculator onClose={() => setShowCalculator(false)} />}
      </div>

      <BottomNav />
    </div>
  );
};

export default Index;
