-- =============================================================================
-- PHASE 3, file 1/3: new review statuses
-- RUN THIS FILE ALONE FIRST, then run file 2 in a NEW query.
-- (Postgres does not let a new enum value be used in the same transaction that
--  adds it, so these three lines must be committed before file 2 uses them.)
-- Safe to re-run.
-- =============================================================================

alter type public.verification_status add value if not exists 'submitted';
alter type public.verification_status add value if not exists 'under_review';
alter type public.verification_status add value if not exists 'resubmission_required';
