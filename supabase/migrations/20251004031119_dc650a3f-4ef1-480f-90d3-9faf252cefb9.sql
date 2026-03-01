-- Add UPDATE policy for mindset_checks table to allow users to modify their own entries
CREATE POLICY "Users can update their own mindset checks" 
ON public.mindset_checks 
FOR UPDATE 
USING (auth.uid() = user_id);