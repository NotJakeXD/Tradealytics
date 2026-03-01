import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrationssupa/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BottomNav } from "@/components/BottomNav";
import { ArrowLeft, UserPlus, Check, X, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { UsernamePrompt } from "@/components/UsernamePrompt";

interface Profile {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
}

interface Friendship {
  id: string;
  user_id: string;
  friend_id: string;
  status: string;
  created_at: string;
  friend_profile?: Profile;
  user_profile?: Profile;
}

interface FriendStats {
  weeklyProfit: number;
  totalTrades: number;
  winRate: number;
}

export default function Friends() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Friendship[]>([]);
  const [sentRequests, setSentRequests] = useState<Friendship[]>([]);
  const [friendStats, setFriendStats] = useState<Record<string, FriendStats>>({});
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [showUsernamePrompt, setShowUsernamePrompt] = useState(false);
  const [hasUsername, setHasUsername] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    setCurrentUserId(session.user.id);
    await checkUsername(session.user.id);
    if (hasUsername) {
      fetchFriendships();
    }
  };

  const checkUsername = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .single();

    if (!error && data) {
      const hasUser = !!data.username;
      setHasUsername(hasUser);
      setShowUsernamePrompt(!hasUser);
    }
  };

  const fetchFriendships = async () => {
    setLoading(true);

    // Fetch accepted friendships
    const { data: acceptedData, error: acceptedError } = await supabase
      .from("friendships")
      .select(`
        id,
        user_id,
        friend_id,
        status,
        created_at,
        friend_profile:profiles!friendships_friend_id_fkey(id, username, first_name, last_name),
        user_profile:profiles!friendships_user_id_fkey(id, username, first_name, last_name)
      `)
      .eq("status", "accepted")
      .or(`user_id.eq.${currentUserId},friend_id.eq.${currentUserId}`);

    if (!acceptedError && acceptedData) {
      setFriends(acceptedData);
      // Fetch stats for each friend
      acceptedData.forEach((friendship) => {
        const friendId = friendship.user_id === currentUserId ? friendship.friend_id : friendship.user_id;
        fetchFriendStats(friendId);
      });
    }

    // Fetch pending requests received
    const { data: pendingData, error: pendingError } = await supabase
      .from("friendships")
      .select(`
        id,
        user_id,
        friend_id,
        status,
        created_at,
        user_profile:profiles!friendships_user_id_fkey(id, username, first_name, last_name)
      `)
      .eq("friend_id", currentUserId)
      .eq("status", "pending");

    if (!pendingError && pendingData) {
      setPendingRequests(pendingData);
    }

    // Fetch sent requests
    const { data: sentData, error: sentError } = await supabase
      .from("friendships")
      .select(`
        id,
        user_id,
        friend_id,
        status,
        created_at,
        friend_profile:profiles!friendships_friend_id_fkey(id, username, first_name, last_name)
      `)
      .eq("user_id", currentUserId)
      .eq("status", "pending");

    if (!sentError && sentData) {
      setSentRequests(sentData);
    }

    setLoading(false);
  };

  const fetchFriendStats = async (friendId: string) => {
    // Get current week start (Sunday)
    const currentWeekStart = new Date();
    currentWeekStart.setHours(0, 0, 0, 0);
    const dayOfWeek = currentWeekStart.getDay();
    currentWeekStart.setDate(currentWeekStart.getDate() - dayOfWeek);

    const { data: trades, error } = await supabase
      .from("journal_entries")
      .select("profit_loss, trade_date")
      .eq("user_id", friendId)
      .not("profit_loss", "is", null);

    if (!error && trades) {
      const weeklyTrades = trades.filter(
        (t) => new Date(t.trade_date) >= currentWeekStart
      );
      
      const weeklyProfit = weeklyTrades.reduce((sum, t) => sum + (t.profit_loss || 0), 0);
      const wins = trades.filter((t) => (t.profit_loss || 0) > 0).length;
      const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;

      setFriendStats((prev) => ({
        ...prev,
        [friendId]: {
          weeklyProfit,
          totalTrades: trades.length,
          winRate,
        },
      }));
    }
  };

  const handleAddFriend = async () => {
    if (!searchQuery.trim()) {
      toast.error("Please enter a username");
      return;
    }

    setSearching(true);

    try {
      // Search for user by username only
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, first_name, last_name")
        .eq("username", searchQuery.toLowerCase())
        .maybeSingle();

      if (error) {
        toast.error("Error searching for user");
        setSearching(false);
        return;
      }

      if (!data) {
        toast.error("User not found");
        setSearching(false);
        return;
      }

      if (data.id === currentUserId) {
        toast.error("You can't add yourself as a friend");
        setSearching(false);
        return;
      }

      // Check if friendship already exists
      const { data: existingFriendship } = await supabase
        .from("friendships")
        .select("id, status")
        .or(`and(user_id.eq.${currentUserId},friend_id.eq.${data.id}),and(user_id.eq.${data.id},friend_id.eq.${currentUserId})`)
        .maybeSingle();

      if (existingFriendship) {
        toast.error("Friend request already exists");
        setSearching(false);
        return;
      }

      // Create friendship request
      const { error: insertError } = await supabase.from("friendships").insert({
        user_id: currentUserId,
        friend_id: data.id,
        status: "pending",
      });

      if (insertError) {
        toast.error("Failed to send friend request");
      } else {
        toast.success("Friend request sent!");
        setSearchQuery("");
        fetchFriendships();
      }
    } catch (error) {
      console.error("Error adding friend:", error);
      toast.error("Failed to send friend request");
    } finally {
      setSearching(false);
    }
  };

  const handleAcceptRequest = async (friendshipId: string) => {
    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", friendshipId);

    if (error) {
      toast.error("Failed to accept request");
    } else {
      toast.success("Friend request accepted!");
      fetchFriendships();
    }
  };

  const handleRejectRequest = async (friendshipId: string) => {
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendshipId);

    if (error) {
      toast.error("Failed to reject request");
    } else {
      toast.success("Friend request rejected");
      fetchFriendships();
    }
  };

  const getFriendDisplayName = (friendship: Friendship) => {
    const profile = friendship.user_id === currentUserId 
      ? friendship.friend_profile 
      : friendship.user_profile;
    
    if (profile?.username) return `@${profile.username}`;
    if (profile?.first_name && profile?.last_name) {
      return `${profile.first_name} ${profile.last_name}`;
    }
    return "Unknown User";
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <UsernamePrompt 
        open={showUsernamePrompt} 
        onComplete={() => {
          setShowUsernamePrompt(false);
          setHasUsername(true);
          fetchFriendships();
        }}
      />

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-light">Friends</h1>
        </div>

        {hasUsername && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Add Friend</CardTitle>
                <CardDescription>Search by username</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input
                    placeholder="@username"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && handleAddFriend()}
                  />
                  <Button onClick={handleAddFriend} disabled={searching}>
                    <UserPlus className="h-4 w-4 mr-2" />
                    {searching ? "Searching..." : "Add"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Tabs defaultValue="friends" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="friends">Friends</TabsTrigger>
                <TabsTrigger value="requests">
                  Requests {pendingRequests.length > 0 && `(${pendingRequests.length})`}
                </TabsTrigger>
                <TabsTrigger value="sent">Sent</TabsTrigger>
              </TabsList>

              <TabsContent value="friends" className="mt-6">
                {loading ? (
                  <div className="text-center py-12">
                    <p className="text-muted-foreground">Loading friends...</p>
                  </div>
                ) : friends.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-muted-foreground">
                        No friends yet. Add friends to track progress together!
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {friends.map((friendship) => {
                      const friendId = friendship.user_id === currentUserId 
                        ? friendship.friend_id 
                        : friendship.user_id;
                      const stats = friendStats[friendId];

                      return (
                        <Card key={friendship.id}>
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="font-medium">{getFriendDisplayName(friendship)}</h3>
                                {stats && (
                                  <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                                    <div className="flex items-center gap-1">
                                      <TrendingUp className="h-3 w-3" />
                                      <span className={stats.weeklyProfit >= 0 ? "text-green-500" : "text-red-500"}>
                                        {stats.weeklyProfit >= 0 ? "+" : ""}
                                        ${Math.round(stats.weeklyProfit)}
                                      </span>
                                      <span className="text-xs">this week</span>
                                    </div>
                                    <div>
                                      <span className="font-medium">{stats.totalTrades}</span> trades
                                    </div>
                                    <div>
                                      <span className="font-medium">{stats.winRate.toFixed(0)}%</span> win rate
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="requests" className="mt-6">
                {pendingRequests.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-muted-foreground">No pending requests</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {pendingRequests.map((request) => (
                      <Card key={request.id}>
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-medium">{getFriendDisplayName(request)}</h3>
                              <p className="text-xs text-muted-foreground">
                                Sent {new Date(request.created_at).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleAcceptRequest(request.id)}
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleRejectRequest(request.id)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="sent" className="mt-6">
                {sentRequests.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-muted-foreground">No sent requests</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {sentRequests.map((request) => (
                      <Card key={request.id}>
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-medium">{getFriendDisplayName(request)}</h3>
                              <p className="text-xs text-muted-foreground">Pending</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
