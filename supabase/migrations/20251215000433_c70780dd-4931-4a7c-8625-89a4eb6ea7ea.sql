-- Fix 1: Add DELETE policy for profiles table
CREATE POLICY "Users can delete their own profile"
ON public.profiles
FOR DELETE
USING (auth.uid() = id);

-- Fix 2: Drop overly permissive stoic_insights INSERT policy and restrict to service role only
DROP POLICY IF EXISTS "Service role can insert stoic insights" ON public.stoic_insights;

CREATE POLICY "Service role can insert stoic insights"
ON public.stoic_insights
FOR INSERT
WITH CHECK (auth.jwt()->>'role' = 'service_role');