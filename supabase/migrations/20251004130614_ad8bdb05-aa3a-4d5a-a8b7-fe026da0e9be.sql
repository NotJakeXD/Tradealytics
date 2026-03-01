-- Create storage bucket for journal attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('journal-attachments', 'journal-attachments', false);

-- Create RLS policies for journal attachments bucket
CREATE POLICY "Users can upload their own journal attachments"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'journal-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own journal attachments"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'journal-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own journal attachments"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'journal-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Add columns to journals table for attachments
ALTER TABLE public.journals
ADD COLUMN image_urls text[],
ADD COLUMN audio_url text;

-- Create stoic_insights table
CREATE TABLE public.stoic_insights (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  insight_date date NOT NULL DEFAULT CURRENT_DATE,
  insight_text text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on stoic_insights
ALTER TABLE public.stoic_insights ENABLE ROW LEVEL SECURITY;

-- Everyone can read stoic insights
CREATE POLICY "Anyone can view stoic insights"
ON public.stoic_insights
FOR SELECT
USING (true);

-- Only system can insert stoic insights (will be done via edge function)
CREATE POLICY "Service role can insert stoic insights"
ON public.stoic_insights
FOR INSERT
WITH CHECK (true);

-- Add unique constraint to ensure one insight per day
ALTER TABLE public.stoic_insights
ADD CONSTRAINT stoic_insights_date_unique UNIQUE (insight_date);