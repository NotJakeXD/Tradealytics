import { Home, BookOpen, TrendingUp, User, Users } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

export const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { icon: TrendingUp, label: "Stats", path: "/stats" },
    { icon: BookOpen, label: "Journal", path: "/journal" },
    { icon: Home, label: "Home", path: "/", isCenter: true },
    { icon: Users, label: "Friends", path: "/friends" },
    { icon: User, label: "Profile", path: "/profile" },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50 pb-2 safe-bottom">
      <div className="max-w-5xl mx-auto px-2 h-14 flex items-center justify-around">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          const isCenter = item.isCenter;
          
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-lg touch-manipulation active:scale-95",
                isCenter 
                  ? "min-w-[70px] min-h-[56px]" 
                  : "min-w-[60px] min-h-[48px]",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
              style={{ WebkitTapHighlightColor: 'transparent' }}
            >
              <Icon className={cn(
                isCenter ? "h-6 w-6" : "h-5 w-5"
              )} />
              <span className={cn(
                "font-medium",
                isCenter ? "text-[11px]" : "text-[10px]"
              )}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
