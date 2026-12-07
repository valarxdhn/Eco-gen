-- Permit the staff role used by the application's explicit role checks.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('viewer', 'staff', 'moderator', 'admin'));
