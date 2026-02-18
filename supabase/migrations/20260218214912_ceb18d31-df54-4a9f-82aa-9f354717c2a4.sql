
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;

CREATE POLICY "profiles_update"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  (auth.uid() = id) OR has_role(auth.uid(), 'admin'::app_role)
);
