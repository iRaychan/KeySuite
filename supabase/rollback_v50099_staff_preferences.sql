-- Revert access to the preview RPC. Keep the saved configuration for a future release.
-- Restore the V5.00.98 Duty Spacing Fix frontend before running this rollback.
begin;
drop function if exists public.keysuite_staff_profiles_v50099(text,uuid,bigint,jsonb);
drop function if exists keysuite_staff.manage_profile_v50099(text,uuid,bigint,jsonb);
commit;
