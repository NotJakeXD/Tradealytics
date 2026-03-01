import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrationssupa/client";
import { toast } from "sonner";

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

interface EditTradeDialogProps {
  trade: TradeEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditTradeDialog({ trade, open, onOpenChange, onSuccess }: EditTradeDialogProps) {
  const [formData, setFormData] = useState({
    symbol: trade.symbol,
    direction: trade.direction,
    entry_price: trade.entry_price,
    exit_price: trade.exit_price || 0,
    position_size: trade.position_size,
    profit_loss: trade.profit_loss,
    risk_reward: trade.risk_reward || 0,
    notes: trade.notes || "",
    what_went_well: trade.what_went_well || "",
    what_to_improve: trade.what_to_improve || "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const { error } = await supabase
      .from("journal_entries")
      .update({
        symbol: formData.symbol,
        direction: formData.direction,
        entry_price: formData.entry_price,
        exit_price: formData.exit_price || null,
        position_size: formData.position_size,
        profit_loss: formData.profit_loss,
        risk_reward: formData.risk_reward || null,
        notes: formData.notes,
        what_went_well: formData.what_went_well,
        what_to_improve: formData.what_to_improve,
      })
      .eq("id", trade.id);

    if (error) {
      toast.error("Failed to update trade");
      console.error(error);
    } else {
      toast.success("Trade updated");
      onSuccess();
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Trade</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="symbol">Symbol</Label>
              <Input
                id="symbol"
                value={formData.symbol}
                onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="direction">Direction</Label>
              <select
                id="direction"
                value={formData.direction}
                onChange={(e) => setFormData({ ...formData, direction: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                required
              >
                <option value="long">Long</option>
                <option value="short">Short</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="entry_price">Entry Price</Label>
              <Input
                id="entry_price"
                type="number"
                step="0.01"
                value={formData.entry_price}
                onChange={(e) => setFormData({ ...formData, entry_price: parseFloat(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exit_price">Exit Price</Label>
              <Input
                id="exit_price"
                type="number"
                step="0.01"
                value={formData.exit_price}
                onChange={(e) => setFormData({ ...formData, exit_price: parseFloat(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="position_size">Position Size</Label>
              <Input
                id="position_size"
                type="number"
                value={formData.position_size}
                onChange={(e) => setFormData({ ...formData, position_size: parseInt(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profit_loss">Profit/Loss ($)</Label>
              <Input
                id="profit_loss"
                type="number"
                step="0.01"
                value={formData.profit_loss}
                onChange={(e) => setFormData({ ...formData, profit_loss: parseFloat(e.target.value) })}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="risk_reward">Risk:Reward (optional)</Label>
            <Input
              id="risk_reward"
              type="number"
              step="0.1"
              value={formData.risk_reward}
              onChange={(e) => setFormData({ ...formData, risk_reward: parseFloat(e.target.value) })}
              placeholder="e.g., 2.5 for 1:2.5"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="what_went_well">What Went Well</Label>
            <Textarea
              id="what_went_well"
              value={formData.what_went_well}
              onChange={(e) => setFormData({ ...formData, what_went_well: e.target.value })}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="what_to_improve">What to Improve</Label>
            <Textarea
              id="what_to_improve"
              value={formData.what_to_improve}
              onChange={(e) => setFormData({ ...formData, what_to_improve: e.target.value })}
              rows={2}
            />
          </div>

          <div className="flex gap-3 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
