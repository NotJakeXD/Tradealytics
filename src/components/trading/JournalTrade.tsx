import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrationssupa/client";

interface JournalTradeProps {
  onClose: () => void;
}

export const JournalTrade = ({ onClose }: JournalTradeProps) => {
  const [step, setStep] = useState(1);
  const [result, setResult] = useState<"win" | "loss" | null>(null);
  const [asset, setAsset] = useState("");
  const [reason, setReason] = useState("");
  const [lesson, setLesson] = useState("");
  const [riskReward, setRiskReward] = useState("");
  const [profitLoss, setProfitLoss] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleResultSelect = (selectedResult: "win" | "loss") => {
    setResult(selectedResult);
    setStep(2);
  };

  const handleAssetNext = () => {
    if (!asset) {
      toast({
        title: "Missing information",
        description: "Please enter what you traded",
        variant: "destructive",
      });
      return;
    }
    setStep(3);
  };

  const handleReasonNext = () => {
    if (!reason) {
      toast({
        title: "Missing information",
        description: "Please enter why you entered",
        variant: "destructive",
      });
      return;
    }
    setStep(4);
  };

  const handleLessonNext = () => {
    if (!lesson) {
      toast({
        title: "Missing information",
        description: "Please enter what you learned",
        variant: "destructive",
      });
      return;
    }
    setStep(5);
  };

  const handleSubmit = async () => {
    if (!profitLoss) {
      toast({
        title: "Missing information",
        description: "Please enter profit/loss amount",
        variant: "destructive",
      });
      return;
    }

    if (!riskReward) {
      toast({
        title: "Missing information",
        description: "Please enter risk:reward ratio",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const plValue = parseFloat(profitLoss);
      const rrValue = parseFloat(riskReward);
      
      // Create date in local timezone
      const now = new Date();
      const localDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      const { error } = await supabase.from("journal_entries").insert({
        user_id: user.id,
        symbol: asset,
        direction: result === "win" ? "long" : "short",
        entry_price: 0,
        exit_price: 0,
        position_size: 1,
        profit_loss: plValue,
        risk_reward: rrValue,
        notes: reason,
        what_went_well: result === "win" ? lesson : null,
        what_to_improve: result === "loss" ? lesson : null,
        trade_date: localDate.toISOString(),
      });

      if (error) throw error;

      toast({
        title: "Trade journaled",
        description: `${result === "win" ? "✅" : "❌"} ${asset} trade recorded`,
      });
      onClose();
    } catch (error) {
      console.error("Error saving trade:", error);
      toast({
        title: "Error",
        description: "Failed to save trade",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[320px] p-0 border-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Journal a Trade</DialogTitle>
          <DialogDescription>Record your trade details</DialogDescription>
        </DialogHeader>
        <div className="aspect-[2.5/3.5] bg-card border border-border rounded-lg p-8 flex flex-col items-center justify-center space-y-6">
          {step === 1 && (
            <>
              <h2 className="text-xl font-light text-center">
                Did you win or lose?
              </h2>
              <div className="w-full space-y-3">
                <Button
                  variant="outline"
                  onClick={() => handleResultSelect("win")}
                  className="w-full h-16 text-lg"
                >
                  ✅ Win
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleResultSelect("loss")}
                  className="w-full h-16 text-lg"
                >
                  ❌ Loss
                </Button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-xl font-light text-center">
                What did you trade?
              </h2>
              <div className="w-full space-y-4">
                <Input
                  placeholder="EUR/USD, AAPL..."
                  value={asset}
                  onChange={(e) => setAsset(e.target.value)}
                  className="h-14 text-lg"
                  autoFocus
                />
                <Button onClick={handleAssetNext} className="w-full h-12">
                  Next
                </Button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="text-xl font-light text-center">
                Why did you enter?
              </h2>
              <div className="w-full space-y-4">
                <Textarea
                  placeholder="Your entry reason..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                  className="resize-none"
                  autoFocus
                />
                <Button onClick={handleReasonNext} className="w-full h-12">
                  Next
                </Button>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h2 className="text-xl font-light text-center">
                What did you learn?
              </h2>
              <div className="w-full space-y-4">
                <Textarea
                  placeholder="Your key takeaway..."
                  value={lesson}
                  onChange={(e) => setLesson(e.target.value)}
                  rows={4}
                  className="resize-none"
                  autoFocus
                />
                <Button onClick={handleLessonNext} className="w-full h-12">
                  Next
                </Button>
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <h2 className="text-xl font-light text-center">
                Profit/Loss amount
              </h2>
              <div className="w-full space-y-4">
                <Input
                  type="number"
                  placeholder="Enter P/L (e.g., 150 or -75)"
                  value={profitLoss}
                  onChange={(e) => setProfitLoss(e.target.value)}
                  className="h-14 text-lg"
                  autoFocus
                />
                <Button 
                  onClick={() => {
                    if (!profitLoss) {
                      toast({
                        title: "Missing information",
                        description: "Please enter profit/loss amount",
                        variant: "destructive",
                      });
                      return;
                    }
                    setStep(6);
                  }} 
                  className="w-full h-12"
                >
                  Next
                </Button>
              </div>
            </>
          )}

          {step === 6 && (
            <>
              <h2 className="text-xl font-light text-center">
                Risk:Reward Ratio
              </h2>
              <div className="w-full space-y-4">
                <Input
                  type="number"
                  step="0.1"
                  placeholder="e.g., 2.5 for 1:2.5"
                  value={riskReward}
                  onChange={(e) => setRiskReward(e.target.value)}
                  className="h-14 text-lg"
                  autoFocus
                />
                <Button 
                  onClick={handleSubmit} 
                  className="w-full h-12"
                  disabled={loading}
                >
                  {loading ? "Saving..." : "Save"}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
