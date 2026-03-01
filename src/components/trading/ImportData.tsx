import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrationssupa/client";
import { toast } from "sonner";
import { Upload, Plus, Loader2 } from "lucide-react";

interface Trade {
  symbol: string;
  direction: "long" | "short";
  entry_price: number;
  exit_price: number | null;
  position_size: number;
  profit_loss: number | null;
  risk_reward?: number | null;
  trade_date: string;
  notes?: string;
  emotions?: string;
}

export const ImportData = ({ onComplete }: { onComplete: () => void }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [extractedTrades, setExtractedTrades] = useState<Trade[]>([]);
  const [processingCount, setProcessingCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  
  // Manual entry state
  const [symbol, setSymbol] = useState("");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [entryPrice, setEntryPrice] = useState("");
  const [exitPrice, setExitPrice] = useState("");
  const [positionSize, setPositionSize] = useState("");
  const [profitLoss, setProfitLoss] = useState("");
  const [riskReward, setRiskReward] = useState("");
  const [tradeDate, setTradeDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Filter for image files only
    const imageFiles = Array.from(files).filter(file => file.type.startsWith("image/"));
    
    if (imageFiles.length === 0) {
      toast.error("Please upload image files");
      return;
    }

    if (imageFiles.length > 10) {
      toast.error("Maximum 10 images at a time");
      return;
    }

    setIsLoading(true);
    setExtractedTrades([]);
    setTotalCount(imageFiles.length);
    setProcessingCount(0);

    const allTrades: Trade[] = [];

    // Process images sequentially to avoid rate limits
    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i];
      setProcessingCount(i + 1);

      try {
        // Convert image to base64
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
        });

        const { data, error } = await supabase.functions.invoke("extract-trades", {
          body: { imageBase64: base64 }
        });

        if (error) {
          console.error(`Error extracting from image ${i + 1}:`, error);
          toast.error(`Failed to extract from image ${i + 1}: ${error.message}`);
          continue;
        }

        if (data.trades && data.trades.length > 0) {
          allTrades.push(...data.trades);
          toast.success(`Extracted ${data.trades.length} trade(s) from image ${i + 1}`);
        } else {
          toast.warning(`No trades found in image ${i + 1}`);
        }

        // Small delay between requests to avoid rate limiting
        if (i < imageFiles.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

      } catch (error) {
        console.error(`Error processing image ${i + 1}:`, error);
        toast.error(`Failed to process image ${i + 1}`);
      }
    }

    if (allTrades.length > 0) {
      setExtractedTrades(allTrades);
      toast.success(`Total: Extracted ${allTrades.length} trade(s) from ${imageFiles.length} image(s)`);
    } else {
      toast.error("No trades extracted from any images");
    }

    setIsLoading(false);
    setProcessingCount(0);
    setTotalCount(0);

    // Reset file input
    e.target.value = "";
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const pl = exitPrice ? 
        (direction === "long" 
          ? (parseFloat(exitPrice) - parseFloat(entryPrice)) * parseInt(positionSize)
          : (parseFloat(entryPrice) - parseFloat(exitPrice)) * parseInt(positionSize))
        : profitLoss ? parseFloat(profitLoss) : null;

      const { error } = await supabase.from("journal_entries").insert({
        user_id: user.id,
        symbol,
        direction,
        entry_price: parseFloat(entryPrice),
        exit_price: exitPrice ? parseFloat(exitPrice) : null,
        position_size: parseInt(positionSize),
        profit_loss: pl,
        risk_reward: riskReward ? parseFloat(riskReward) : null,
        trade_date: tradeDate,
        notes: notes || null,
      });

      if (error) throw error;

      toast.success("Trade added successfully");
      
      // Reset form
      setSymbol("");
      setEntryPrice("");
      setExitPrice("");
      setPositionSize("");
      setProfitLoss("");
      setRiskReward("");
      setNotes("");
      
      onComplete();
    } catch (error) {
      console.error("Error adding trade:", error);
      toast.error("Failed to add trade");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveExtractedTrades = async () => {
    if (extractedTrades.length === 0) return;

    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const entries = extractedTrades.map(trade => ({
        user_id: user.id,
        ...trade,
      }));

      const { error } = await supabase.from("journal_entries").insert(entries);

      if (error) throw error;

      toast.success(`${extractedTrades.length} trade(s) imported successfully`);
      setExtractedTrades([]);
      onComplete();
    } catch (error) {
      console.error("Error saving trades:", error);
      toast.error("Failed to save trades");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Historical Data</CardTitle>
        <CardDescription>Add your previous trades manually or upload journal images</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="manual">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="manual">Manual Entry</TabsTrigger>
            <TabsTrigger value="upload">Upload Image</TabsTrigger>
          </TabsList>

          <TabsContent value="manual" className="space-y-4 mt-4">
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="symbol">Symbol</Label>
                  <Input
                    id="symbol"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                    placeholder="SPX, AAPL, etc."
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="direction">Direction</Label>
                  <Select value={direction} onValueChange={(v) => setDirection(v as "long" | "short")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="long">Long</SelectItem>
                      <SelectItem value="short">Short</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="entryPrice">Entry Price</Label>
                  <Input
                    id="entryPrice"
                    type="number"
                    step="0.01"
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="exitPrice">Exit Price (optional)</Label>
                  <Input
                    id="exitPrice"
                    type="number"
                    step="0.01"
                    value={exitPrice}
                    onChange={(e) => setExitPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="positionSize">Position Size</Label>
                  <Input
                    id="positionSize"
                    type="number"
                    value={positionSize}
                    onChange={(e) => setPositionSize(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tradeDate">Trade Date</Label>
                  <Input
                    id="tradeDate"
                    type="date"
                    value={tradeDate}
                    onChange={(e) => setTradeDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="profitLoss">Profit/Loss (optional)</Label>
                  <Input
                    id="profitLoss"
                    type="number"
                    step="0.01"
                    value={profitLoss}
                    onChange={(e) => setProfitLoss(e.target.value)}
                    placeholder="Will calculate if exit price provided"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="riskReward">Risk:Reward (optional)</Label>
                  <Input
                    id="riskReward"
                    type="number"
                    step="0.1"
                    value={riskReward}
                    onChange={(e) => setRiskReward(e.target.value)}
                    placeholder="e.g., 2.5 for 1:2.5"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional notes..."
                  rows={3}
                />
              </div>

              <Button type="submit" disabled={isLoading} className="w-full">
                <Plus className="h-4 w-4 mr-2" />
                {isLoading ? "Adding..." : "Add Trade"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="upload" className="space-y-4 mt-4">
            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-4">
                Upload photos of your trading journal and AI will extract the data
              </p>
              <p className="text-xs text-muted-foreground mb-4">
                You can upload up to 10 images at once
              </p>
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                disabled={isLoading}
                className="max-w-xs mx-auto"
              />
              {isLoading && (
                <div className="mt-4 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">
                    Processing image {processingCount} of {totalCount}...
                  </span>
                </div>
              )}
            </div>

            {extractedTrades.length > 0 && (
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Found {extractedTrades.length} trade(s). Review and save:
                </div>
                {extractedTrades.map((trade, idx) => (
                  <Card key={idx}>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div><strong>Symbol:</strong> {trade.symbol}</div>
                        <div><strong>Direction:</strong> {trade.direction}</div>
                        <div><strong>Entry:</strong> ${trade.entry_price}</div>
                        <div><strong>Exit:</strong> {trade.exit_price ? `$${trade.exit_price}` : "Open"}</div>
                        <div><strong>Size:</strong> {trade.position_size}</div>
                        <div><strong>P&L:</strong> {trade.profit_loss ? `$${trade.profit_loss}` : "N/A"}</div>
                        <div><strong>R:R:</strong> {trade.risk_reward ? `1:${trade.risk_reward}` : "N/A"}</div>
                        <div className="col-span-2"><strong>Date:</strong> {trade.trade_date}</div>
                        {trade.notes && <div className="col-span-2"><strong>Notes:</strong> {trade.notes}</div>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                <Button onClick={handleSaveExtractedTrades} disabled={isLoading} className="w-full">
                  {isLoading ? "Saving..." : "Save All Trades"}
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};
