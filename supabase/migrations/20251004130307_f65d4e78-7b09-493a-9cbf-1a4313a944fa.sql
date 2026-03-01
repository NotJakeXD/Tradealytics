-- Add unique constraint to daily_prep table to ensure one entry per user per day
ALTER TABLE public.daily_prep 
ADD CONSTRAINT daily_prep_user_date_unique UNIQUE (user_id, prep_date);