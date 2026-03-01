import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrationssupa/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BottomNav } from "@/components/BottomNav";
import { ArrowLeft, Plus, Trash2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

interface Journal {
  id: string;
  title: string | null;
  content: string;
  journal_date: string;
  created_at: string;
  image_urls: string[] | null;
}

interface DailyPrep {
  id: string;
  prep_date: string;
  trade_plan: string | null;
  risk_parameters: string | null;
  key_levels: string | null;
  market_conditions: string | null;
  created_at: string;
}

interface TradeJournal {
  id: string;
  symbol: string;
  trade_date: string;
  direction: string;
  entry_price: number;
  exit_price: number | null;
  position_size: number;
  profit_loss: number | null;
  risk_reward: number | null;
  emotions: string | null;
  notes: string | null;
  what_went_well: string | null;
  what_to_improve: string | null;
  created_at: string;
}

export default function Journal() {
  const navigate = useNavigate();
  const [showJournalForm, setShowJournalForm] = useState(false);
  const [entries, setEntries] = useState<Journal[]>([]);
  const [dailyPreps, setDailyPreps] = useState<DailyPrep[]>([]);
  const [tradeJournals, setTradeJournals] = useState<TradeJournal[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  
  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    checkAuth();
  }, []);

  // Generate signed URLs for all image paths
  useEffect(() => {
    const generateSignedUrls = async () => {
      const allImagePaths = entries
        .flatMap(entry => entry.image_urls || [])
        .filter(path => !signedUrls[path]); // Only generate for paths we don't have yet

      if (allImagePaths.length === 0) return;

      const newSignedUrls: Record<string, string> = {};
      
      for (const path of allImagePaths) {
        const { data, error } = await supabase.storage
          .from('journal-attachments')
          .createSignedUrl(path, 3600); // 1 hour expiry

        if (!error && data) {
          newSignedUrls[path] = data.signedUrl;
        }
      }

      setSignedUrls(prev => ({ ...prev, ...newSignedUrls }));
    };

    generateSignedUrls();
  }, [entries]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    fetchEntries();
  };

  const fetchEntries = async () => {
    setLoading(true);
    
    // Fetch journal entries
    const { data: journalData, error: journalError } = await supabase
      .from("journals")
      .select("*")
      .order("journal_date", { ascending: false });

    if (journalError) {
      toast.error("Failed to load journal entries");
      console.error(journalError);
    } else {
      setEntries(journalData || []);
    }

    // Fetch daily prep entries
    const { data: prepData, error: prepError } = await supabase
      .from("daily_prep")
      .select("*")
      .order("prep_date", { ascending: false });

    if (prepError) {
      toast.error("Failed to load daily prep entries");
      console.error(prepError);
    } else {
      setDailyPreps(prepData || []);
    }

    // Fetch trade journals
    const { data: tradeData, error: tradeError } = await supabase
      .from("journal_entries")
      .select("*")
      .order("trade_date", { ascending: false });

    if (tradeError) {
      toast.error("Failed to load trade journals");
      console.error(tradeError);
    } else {
      setTradeJournals(tradeData || []);
    }

    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!content.trim()) {
      toast.error("Please write something in your journal");
      return;
    }

    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Not authenticated");
        setSaving(false);
        return;
      }

      // Upload images if any
      const imagePaths: string[] = [];
      if (selectedImages.length > 0) {
        for (const image of selectedImages) {
          const fileExt = image.name.split('.').pop();
          const fileName = `${user.id}/${Date.now()}-${Math.random()}.${fileExt}`;
          
          const { error: uploadError } = await supabase.storage
            .from('journal-attachments')
            .upload(fileName, image);

          if (uploadError) {
            console.error('Image upload error:', uploadError);
          } else {
            imagePaths.push(fileName);
          }
        }
      }

      const { error } = await supabase.from("journals").insert({
        user_id: user.id,
        title: title.trim() || null,
        content: content.trim(),
        journal_date: selectedDate,
        image_urls: imagePaths.length > 0 ? imagePaths : null,
      });

      if (error) {
        toast.error("Failed to save journal entry");
        console.error(error);
      } else {
        toast.success("Journal entry saved");
        setTitle("");
        setContent("");
        setSelectedImages([]);
        setSelectedDate(new Date().toISOString().split("T")[0]);
        setShowJournalForm(false);
        fetchEntries();
      }
    } catch (error) {
      console.error('Submission error:', error);
      toast.error("An error occurred");
    }

    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this journal entry?")) {
      return;
    }

    const { error } = await supabase.from("journals").delete().eq("id", id);

    if (error) {
      toast.error("Failed to delete entry");
    } else {
      toast.success("Entry deleted");
      fetchEntries();
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const filteredEntries = entries.filter(entry => {
    if (selectedMonth === "all") return true;
    const entryDate = new Date(entry.journal_date);
    const [year, month] = selectedMonth.split("-");
    return entryDate.getFullYear() === parseInt(year) && 
           entryDate.getMonth() === parseInt(month);
  });

  const getMonthOptions = () => {
    const months = [];
    const now = new Date();
    // Generate last 12 months
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const value = `${date.getFullYear()}-${date.getMonth()}`;
      const label = date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      months.push({ value, label });
    }
    return months;
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-3xl font-light">Journal</h1>
          </div>
          <Button onClick={() => setShowJournalForm(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Entry
          </Button>
        </div>

        <Tabs defaultValue="journal" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="journal">Journal Entries</TabsTrigger>
            <TabsTrigger value="trades">Trade Journal</TabsTrigger>
            <TabsTrigger value="dailyprep">Daily Prep</TabsTrigger>
          </TabsList>
          
          <TabsContent value="journal" className="mt-6">
            <div className="mb-4">
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Filter by month" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Months</SelectItem>
                  {getMonthOptions().map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {loading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading entries...</p>
              </div>
            ) : filteredEntries.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground mb-4">
                    {selectedMonth === "all" 
                      ? "No journal entries yet. Start writing your thoughts!"
                      : "No journal entries for this month."}
                  </p>
                  <Button onClick={() => setShowJournalForm(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Write First Entry
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredEntries.map((entry) => (
                  <Card key={entry.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          {entry.title && (
                            <CardTitle className="text-base mb-0.5 truncate">{entry.title}</CardTitle>
                          )}
                          <CardDescription className="text-xs">{formatDate(entry.journal_date)}</CardDescription>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => handleDelete(entry.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-2 pb-3 space-y-2">
                      <p className="text-xs leading-relaxed whitespace-pre-wrap line-clamp-3">{entry.content}</p>
                      
                      {entry.image_urls && entry.image_urls.length > 0 && (
                        <div className="grid grid-cols-3 gap-1.5">
                          {entry.image_urls.map((path, idx) => (
                            signedUrls[path] && (
                              <img
                                key={idx}
                                src={signedUrls[path]}
                                alt={`Attachment ${idx + 1}`}
                                className="rounded border w-full h-20 object-cover"
                              />
                            )
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="trades" className="mt-6">
            {loading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading trade journals...</p>
              </div>
            ) : tradeJournals.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">
                    No trade journals yet. Journal your trades from the home screen!
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {tradeJournals.map((trade) => (
                  <Card key={trade.id} className="hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-1">
                            <CardTitle className="text-lg">{trade.symbol}</CardTitle>
                            <span className={`px-2 py-0.5 text-xs rounded-full ${
                              trade.direction === 'long' 
                                ? 'bg-green-500/20 text-green-500' 
                                : 'bg-red-500/20 text-red-500'
                            }`}>
                              {trade.direction.toUpperCase()}
                            </span>
                            {trade.profit_loss !== null && (
                              <span className={`text-sm font-medium ${
                                trade.profit_loss > 0 
                                  ? 'text-green-500' 
                                  : trade.profit_loss < 0
                                  ? 'text-red-500'
                                  : 'text-muted-foreground'
                              }`}>
                                {trade.profit_loss > 0 ? '+' : ''}${trade.profit_loss.toFixed(2)}
                              </span>
                            )}
                          </div>
                          <CardDescription>{formatDate(trade.trade_date)}</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Entry Price</p>
                          <p>${trade.entry_price}</p>
                        </div>
                        {trade.exit_price && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Exit Price</p>
                            <p>${trade.exit_price}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Position Size</p>
                          <p>{trade.position_size}</p>
                        </div>
                        {trade.risk_reward && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Risk/Reward</p>
                            <p>{trade.risk_reward}:1</p>
                          </div>
                        )}
                      </div>
                      
                      {trade.notes && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Why Did You Enter?</p>
                          <p className="text-sm">{trade.notes}</p>
                        </div>
                      )}
                      
                      {(trade.what_went_well || trade.what_to_improve) && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">What Did You Learn?</p>
                          <p className="text-sm">{trade.what_went_well || trade.what_to_improve}</p>
                        </div>
                      )}
                      
                      {trade.emotions && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Emotions</p>
                          <p className="text-sm">{trade.emotions}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="dailyprep" className="mt-6">
            {loading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading daily prep...</p>
              </div>
            ) : dailyPreps.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">
                    No daily prep entries yet. Complete your daily prep from the home screen!
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {dailyPreps.map((prep) => (
                  <Card key={prep.id} className="hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="mb-1 text-lg">Daily Prep</CardTitle>
                          <CardDescription>{formatDate(prep.prep_date)}</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {prep.trade_plan && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Trade Plan</p>
                          <p className="text-sm">{prep.trade_plan}</p>
                        </div>
                      )}
                      {prep.risk_parameters && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Risk Parameters</p>
                          <p className="text-sm">{prep.risk_parameters}</p>
                        </div>
                      )}
                      {prep.key_levels && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Key Levels</p>
                          <p className="text-sm">{prep.key_levels}</p>
                        </div>
                      )}
                      {prep.market_conditions && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Market Conditions</p>
                          <p className="text-sm">{prep.market_conditions}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* New Journal Entry Dialog */}
      <Dialog open={showJournalForm} onOpenChange={setShowJournalForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Journal Entry</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="title">Title (optional)</Label>
              <Input
                id="title"
                placeholder="Give your entry a title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="content">Your Thoughts</Label>
              <Textarea
                id="content"
                placeholder="Write freely about your day, your trades, your feelings, lessons learned..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                className="resize-none"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Add Images (optional)</Label>
              <div>
                <input
                  type="file"
                  id="images"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setSelectedImages(files);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => document.getElementById('images')?.click()}
                >
                  <ImageIcon className="w-4 h-4 mr-2" />
                  Add Images
                </Button>
                {selectedImages.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {selectedImages.length} image(s) selected
                  </p>
                )}
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowJournalForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Entry"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <BottomNav />
    </div>
  );
}
