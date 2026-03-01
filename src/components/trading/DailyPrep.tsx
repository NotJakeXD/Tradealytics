import { useState } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrationssupa/client";

interface DailyPrepProps {
  onClose: () => void;
  onComplete?: () => void;
}

export const DailyPrep = ({ onClose, onComplete }: DailyPrepProps) => {
  const [step, setStep] = useState(1);
  const [bias, setBias] = useState<"bullish" | "bearish" | null>(null);
  const [risk, setRisk] = useState("");
  const { toast } = useToast();

  const handleBiasSelect = (selectedBias: "bullish" | "bearish") => {
    setBias(selectedBias);
    setStep(2);
  };

  const handleRiskSubmit = async () => {
    if (!risk) {
      toast({
        title: "Missing information",
        description: "Please enter a risk amount",
        variant: "destructive",
      });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Save to database
      const { error } = await supabase.from("daily_prep").upsert({
        user_id: user.id,
        prep_date: new Date().toISOString().split('T')[0],
        trade_plan: bias,
        risk_parameters: `$${risk}`,
      }, {
        onConflict: 'user_id,prep_date'
      });

      if (error) throw error;

      // Store completion in localStorage with today's date
      const today = new Date().toDateString();
      localStorage.setItem("dailyPrepCompleted", today);

      toast({
        title: "Daily prep saved",
        description: `Bias: ${bias} | Risk: $${risk}`,
      });
      
      onComplete?.();
      onClose();
    } catch (error) {
      console.error("Error saving daily prep:", error);
      toast({
        title: "Error",
        description: "Failed to save daily prep",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[320px] p-0 border-0">
        <div className="aspect-[2.5/3.5] bg-card border border-border rounded-lg p-8 flex flex-col items-center justify-center space-y-6">
          {step === 1 && (
            <>
              <h2 className="text-xl font-light text-center">
                What's your market bias today?
              </h2>
              <div className="w-full space-y-3">
                <Button
                  variant="outline"
                  onClick={() => handleBiasSelect("bullish")}
                  className="w-full h-16 text-lg"
                >
                  📈 Bullish
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleBiasSelect("bearish")}
                  className="w-full h-16 text-lg"
                >
                  📉 Bearish
                </Button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-xl font-light text-center">
                How much are you willing to risk today?
              </h2>
              <div className="w-full space-y-4">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    $
                  </span>
                  <Input
                    type="number"
                    placeholder="100"
                    value={risk}
                    onChange={(e) => setRisk(e.target.value)}
                    className="pl-8 h-14 text-lg"
                    autoFocus
                  />
                </div>
                <Button onClick={handleRiskSubmit} className="w-full h-12">
                  Save
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
