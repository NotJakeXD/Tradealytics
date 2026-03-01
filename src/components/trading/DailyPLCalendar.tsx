import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar as CalendarIcon } from "lucide-react";
import { useState, useMemo } from "react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface DailyPLCalendarProps {
  trades: Array<{
    trade_date: string;
    profit_loss: number;
  }>;
}

export function DailyPLCalendar({ trades }: DailyPLCalendarProps) {
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  // Calculate daily P&L
  const dailyPL = trades.reduce((acc, trade) => {
    const date = new Date(trade.trade_date).toDateString();
    if (!acc[date]) {
      acc[date] = 0;
    }
    acc[date] += trade.profit_loss;
    return acc;
  }, {} as Record<string, number>);

  const getDayPL = (date: Date) => {
    const dateStr = date.toDateString();
    return dailyPL[dateStr];
  };

  const monthTotalPL = useMemo(() => {
    const year = selectedMonth.getFullYear();
    const month = selectedMonth.getMonth();
    
    return trades
      .filter(trade => {
        const tradeDate = new Date(trade.trade_date);
        return tradeDate.getFullYear() === year && tradeDate.getMonth() === month;
      })
      .reduce((sum, trade) => sum + trade.profit_loss, 0);
  }, [trades, selectedMonth]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              Daily P&L Calendar
            </CardTitle>
            <CardDescription>Win/loss overview by day</CardDescription>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground mb-1">Monthly Total</div>
            <div className={cn(
              "text-lg font-bold",
              monthTotalPL > 0 ? "text-green-600" : monthTotalPL < 0 ? "text-red-600" : "text-muted-foreground"
            )}>
              {monthTotalPL > 0 ? '+' : ''}${monthTotalPL.toFixed(2)}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col items-center">
        <DayPicker
          mode="single"
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          showOutsideDays={true}
          className="p-3"
          classNames={{
            months: "flex flex-col",
            month: "space-y-4 w-full",
            caption: "flex justify-center pt-1 relative items-center mb-4",
            caption_label: "text-base font-semibold",
            nav: "space-x-1 flex items-center",
            nav_button: cn(
              buttonVariants({ variant: "outline" }),
              "h-8 w-8 bg-transparent p-0 opacity-50 hover:opacity-100",
            ),
            nav_button_previous: "absolute left-1",
            nav_button_next: "absolute right-1",
            table: "w-full border-collapse",
            head_row: "grid grid-cols-7 gap-1 mb-2",
            head_cell: "text-muted-foreground w-12 h-16 md:h-12 flex items-center justify-center font-medium text-xs",
            row: "grid grid-cols-7 gap-1 mb-1",
            cell: "relative p-0",
            day: "w-12 h-16 md:h-12 p-1 font-normal flex flex-col items-center justify-center rounded-md hover:bg-accent text-xs",
            day_today: "bg-accent text-accent-foreground font-semibold",
            day_outside: "text-muted-foreground opacity-40",
            day_disabled: "text-muted-foreground opacity-30",
            day_hidden: "invisible",
          }}
          modifiers={{
            winning: (date) => getDayPL(date) > 0,
            losing: (date) => getDayPL(date) < 0,
          }}
          modifiersClassNames={{
            winning: "bg-green-500 text-white font-bold hover:bg-green-600",
            losing: "bg-red-500 text-white font-bold hover:bg-red-600",
          }}
          components={{
            IconLeft: () => <ChevronLeft className="h-4 w-4" />,
            IconRight: () => <ChevronRight className="h-4 w-4" />,
            DayContent: ({ date }) => {
              const pl = getDayPL(date);
              return (
                <div className="flex flex-col items-center justify-center w-full h-full">
                  <div className="text-xs">{date.getDate()}</div>
                  {pl !== undefined && (
                    <div className="text-[8px] font-semibold leading-none mt-0.5">
                      {pl > 0 ? '+' : ''}${Math.abs(pl).toFixed(0)}
                    </div>
                  )}
                </div>
              );
            },
          }}
        />
      </CardContent>
    </Card>
  );
}
