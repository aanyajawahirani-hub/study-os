-- Restrict direct table privileges for StudyOS account state.
-- Row Level Security remains responsible for per-user row isolation.
-- Table grants are narrowed separately because RLS does not govern TRUNCATE.

REVOKE ALL PRIVILEGES ON TABLE public.studyos_user_state FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.studyos_user_state FROM authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.studyos_user_state
TO authenticated;
