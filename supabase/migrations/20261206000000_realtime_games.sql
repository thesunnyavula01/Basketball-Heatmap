-- Live tracker: a second device sees score/status changes (opponent score,
-- go live, final) as they happen, not just shots and free throws.
alter publication supabase_realtime add table public.games;
