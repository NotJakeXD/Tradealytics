-- Add risk_reward column to journal_entries table
ALTER TABLE public.journal_entries
ADD COLUMN IF NOT EXISTS risk_reward numeric;