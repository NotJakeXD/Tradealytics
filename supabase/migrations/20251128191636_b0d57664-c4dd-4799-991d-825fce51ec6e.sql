-- Fix profiles RLS policy - restrict viewing to own profile and friends only
DROP POLICY IF EXISTS "Authenticated users can view other profiles" ON public.profiles;

CREATE POLICY "Users can view their friends profiles"
ON public.profiles
FOR SELECT
USING (
  id = auth.uid() 
  OR id IN (
    SELECT friend_id FROM public.friendships 
    WHERE user_id = auth.uid() AND status = 'accepted'
    UNION
    SELECT user_id FROM public.friendships 
    WHERE friend_id = auth.uid() AND status = 'accepted'
  )
);

-- Make journal-attachments bucket private
UPDATE storage.buckets 
SET public = false 
WHERE id = 'journal-attachments';

-- Add DELETE policy for daily_prep
CREATE POLICY "Users can delete their own daily prep"
ON public.daily_prep
FOR DELETE
USING (auth.uid() = user_id);

-- Add DELETE policy for mindset_checks
CREATE POLICY "Users can delete their own mindset checks"
ON public.mindset_checks
FOR DELETE
USING (auth.uid() = user_id);
