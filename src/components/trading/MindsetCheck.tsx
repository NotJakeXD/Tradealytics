import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Slider } from "@/components/ui/slider";
import { Frown, Meh, Smile, Angry } from "lucide-react";
import { supabase } from "@/integrationssupa/client";

interface MindsetCheckProps {
  onClose: () => void;
}

// Mood levels with clear labels for stats correlation
const getMoodLabel = (value: number): string => {
  if (value <= 20) return "Horrible";
  if (value <= 40) return "Bad";
  if (value <= 60) return "Okay";
  if (value <= 80) return "Good";
  return "Great";
};

const getMoodIcon = (value: number) => {
  if (value <= 20) return Angry;
  if (value <= 40) return Frown;
  if (value <= 60) return Meh;
  return Smile;
};

export const MindsetCheck = ({ onClose }: MindsetCheckProps) => {
  const [sliderValue, setSliderValue] = useState([50]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleValueChange = (value: number[]) => {
    setSliderValue(value);
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    const moodLabel = getMoodLabel(sliderValue[0]);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to record your mindset",
          variant: "destructive",
        });
        return;
      }

      // Save to mindset_checks table
      const { error } = await supabase
        .from("mindset_checks")
        .insert({
          user_id: user.id,
          emotional_state: moodLabel,
          energy_level: sliderValue[0],
          focus_level: sliderValue[0], // Using same value for simplicity
        });

      if (error) throw error;

      setIsAnimating(true);
      toast({
        title: "Mindset recorded",
        description: `Feeling ${moodLabel.toLowerCase()} today`,
      });
      
      setTimeout(() => {
        onClose();
      }, 300);
    } catch (error) {
      console.error("Error saving mindset:", error);
      toast({
        title: "Error",
        description: "Failed to save mindset check",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const MoodIcon = getMoodIcon(sliderValue[0]);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[320px] p-0 border-0">
        <div 
          className={`aspect-[2.5/3.5] bg-card border border-border rounded-lg p-8 flex flex-col items-center justify-center space-y-6 transition-all duration-300 ${
            isAnimating ? 'opacity-0 translate-x-full scale-95' : 'opacity-100 translate-x-0 scale-100'
          }`}
        >
          <div className="text-center space-y-3">
            <h2 className="text-lg font-medium text-muted-foreground">
              How are you feeling today?
            </h2>
            <MoodIcon className="w-16 h-16 mx-auto" strokeWidth={1.5} />
            <p className="text-xl font-light">
              {getMoodLabel(sliderValue[0])}
            </p>
          </div>

          <div className="w-full space-y-4">
            <Slider
              value={sliderValue}
              onValueChange={handleValueChange}
              max={100}
              step={1}
              className="cursor-pointer"
            />
            
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Horrible</span>
              <span>Great</span>
            </div>

            <Button
              onClick={handleConfirm}
              className="w-full h-12"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Saving..." : "Confirm"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
