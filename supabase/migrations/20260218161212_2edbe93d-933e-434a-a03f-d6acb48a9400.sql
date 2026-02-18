
-- Fix: remove overly permissive INSERT policy on profiles (trigger uses SECURITY DEFINER, doesn't need RLS bypass)
DROP POLICY IF EXISTS "profiles_admin_insert" ON public.profiles;

-- Only allow service role (via trigger) or admin to insert profiles
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));
