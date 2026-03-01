-- Add starting_balance column to profiles table
ALTER TABLE public.profiles
ADD COLUMN starting_balance numeric DEFAULT 10000;