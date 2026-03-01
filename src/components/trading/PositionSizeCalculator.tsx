import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ArrowLeftRight, Calculator } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";

interface PositionSizeCalculatorProps {
  onClose: () => void;
}

export const PositionSizeCalculator = ({ onClose }: PositionSizeCalculatorProps) => {
  const [accountBalance, setAccountBalance] = useState("");
  const [riskPercent, setRiskPercent] = useState("2");
  const [entryPrice, setEntryPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [usePips, setUsePips] = useState(false);
  const [stopLossPips, setStopLossPips] = useState("");
  const [pipSize, setPipSize] = useState("");
  const [contractSize, setContractSize] = useState("100000");
  const [results, setResults] = useState<{
    lots: string;
    units: string;
    moneyAtRisk: string;
  } | null>(null);

  const calculatePosition = () => {
    const balance = parseFloat(accountBalance);
    const risk = parseFloat(riskPercent);

    if (!balance || !risk) return;

    const moneyAtRisk = balance * (risk / 100);
    let units = 0;
    let lots = 0;

    if (usePips) {
      // Pips mode calculation
      const pips = parseFloat(stopLossPips);
      const pip = parseFloat(pipSize);
      const contract = parseFloat(contractSize);

      if (!pips || !pip || !contract) return;

      const stopLossInCurrency = pips * pip;
      units = moneyAtRisk / stopLossInCurrency;
      lots = units / contract;
    } else {
      // Price mode calculation
      const entry = parseFloat(entryPrice);
      const stop = parseFloat(stopLoss);

      if (!entry || !stop) return;

      const stopDistance = Math.abs(entry - stop);
      units = moneyAtRisk / stopDistance;
      lots = units / 100000; // Standard lot = 100,000 units
    }

    setResults({
      lots: parseFloat(lots.toFixed(2)).toString(),
      units: units.toFixed(0),
      moneyAtRisk: moneyAtRisk.toFixed(2),
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[400px] p-0 border-0 max-h-[90vh]">
        <ScrollArea className="max-h-[90vh]">
          <div className="bg-card border border-border rounded-lg p-6">
            <DialogHeader className="mb-4">
              <DialogTitle className="text-2xl font-light text-center flex items-center justify-center gap-2">
                <Calculator className="w-6 h-6" />
                Position Calculator
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="accountBalance" className="text-xs">Account Balance</Label>
                  <Input
                    id="accountBalance"
                    type="number"
                    placeholder="10000"
                    value={accountBalance}
                    onChange={(e) => setAccountBalance(e.target.value)}
                    className="h-10"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="risk" className="text-xs">Risk (%)</Label>
                  <Input
                    id="risk"
                    type="number"
                    placeholder="2"
                    value={riskPercent}
                    onChange={(e) => setRiskPercent(e.target.value)}
                    className="h-10"
                  />
                </div>
              </div>

              {!usePips ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="entry" className="text-xs">Entry Price</Label>
                      <Input
                        id="entry"
                        type="number"
                        step="0.00001"
                        placeholder="1.17413"
                        value={entryPrice}
                        onChange={(e) => setEntryPrice(e.target.value)}
                        className="h-10"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="stopLoss" className="text-xs">Stop Loss</Label>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => setUsePips(true)}
                                className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1"
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Switch to pips</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      <Input
                        id="stopLoss"
                        type="number"
                        step="0.00001"
                        placeholder="1.15065"
                        value={stopLoss}
                        onChange={(e) => setStopLoss(e.target.value)}
                        className="h-10"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="stopLossPips" className="text-xs">Stop loss (pips)</Label>
                      <button
                        type="button"
                        onClick={() => setUsePips(false)}
                        className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                      </button>
                    </div>
                    <Input
                      id="stopLossPips"
                      type="number"
                      placeholder="200"
                      value={stopLossPips}
                      onChange={(e) => setStopLossPips(e.target.value)}
                      className="h-10"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="pipSize" className="text-xs">Pip Size</Label>
                      <Input
                        id="pipSize"
                        type="number"
                        step="0.01"
                        placeholder="0.1"
                        value={pipSize}
                        onChange={(e) => setPipSize(e.target.value)}
                        className="h-10"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="contractSize" className="text-xs">Contract Size</Label>
                      <Input
                        id="contractSize"
                        type="number"
                        placeholder="100000"
                        value={contractSize}
                        onChange={(e) => setContractSize(e.target.value)}
                        className="h-10"
                      />
                    </div>
                  </div>
                </>
              )}

              <Button
                onClick={calculatePosition}
                className="w-full h-12"
              >
                Calculate
              </Button>

              {results && (
                <div className="pt-4 border-t space-y-3">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Lots (trade size)</p>
                    <p className="text-xl font-semibold">{results.lots}</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Units (trade size)</p>
                    <p className="text-xl font-semibold">{results.units}</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Money at risk</p>
                    <p className="text-xl font-semibold">US${results.moneyAtRisk}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
