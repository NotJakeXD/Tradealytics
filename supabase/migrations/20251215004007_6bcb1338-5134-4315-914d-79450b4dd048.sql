-- Replace the handle_new_user function with a hardened version
-- that validates and sanitizes user metadata before insertion

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _first_name text;
  _last_name text;
BEGIN
  -- Extract and validate first_name (limit to 100 characters, strip control characters)
  _first_name := NULLIF(TRIM(regexp_replace(
    COALESCE(LEFT(NEW.raw_user_meta_data->>'first_name', 100), ''),
    E'[\\x00-\\x1F\\x7F]', '', 'g'
  )), '');
  
  -- Extract and validate last_name (limit to 100 characters, strip control characters)
  _last_name := NULLIF(TRIM(regexp_replace(
    COALESCE(LEFT(NEW.raw_user_meta_data->>'last_name', 100), ''),
    E'[\\x00-\\x1F\\x7F]', '', 'g'
  )), '');

  INSERT INTO public.profiles (id, first_name, last_name)
  VALUES (
    NEW.id,
    _first_name,
    _last_name
  );
  RETURN NEW;
END;
$$;