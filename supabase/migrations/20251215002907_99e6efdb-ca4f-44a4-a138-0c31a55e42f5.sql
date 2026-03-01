-- Allow users to search for profiles by username for friend requests
CREATE POLICY "Users can search profiles by username"
ON public.profiles
FOR SELECT
USING (username IS NOT NULL);