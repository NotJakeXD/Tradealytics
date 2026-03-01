import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrationssupa/client";
import { toast } from "sonner";

interface OnboardingBalanceProps {
  userId: string;
  onComplete: () => void;
}

export const OnboardingBalance = ({ userId, onComplete }: OnboardingBalanceProps) => {
  const [balance, setBalance] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!balance || parseFloat(balance) <= 0) {
      toast.error("Please enter a valid account balance");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ 
          starting_balance: parseFloat(balance),
          onboarding_completed: true 
        })
        .eq("id", userId);

      if (error) throw error;

      toast.success("Account balance set!");
      onComplete();
    } catch (error) {
      console.error("Error setting balance:", error);
      toast.error("Failed to save balance");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={true}>
      <DialogContent 
        className="sm:max-w-[320px] p-0 border-0"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <div className="aspect-[2.5/3.5] bg-card border border-border rounded-lg p-8 flex flex-col items-center justify-center space-y-6">
          <div className="text-center space-y-2">
            <div className="text-4xl mb-4">💰</div>
            <h2 className="text-xl font-light">Welcome!</h2>
            <p className="text-sm text-muted-foreground">
              Let's set up your account
            </p>
          </div>

          <form onSubmit={handleSubmit} className="w-full space-y-4">
            <div className="space-y-2">
              <Label htmlFor="balance" className="text-sm">
                Starting Account Balance
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  $
                </span>
                <Input
                  id="balance"
                  type="number"
                  step="0.01"
                  placeholder="10000"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="pl-8 h-14 text-lg"
                  autoFocus
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">
                This helps us track your equity curve accurately
              </p>
            </div>
            
            <Button 
              type="submit" 
              className="w-full h-12"
              disabled={saving}
            >
              {saving ? "Saving..." : "Continue"}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};
