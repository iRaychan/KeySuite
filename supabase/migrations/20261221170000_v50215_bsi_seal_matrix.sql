begin;

-- Extend the installed BSI Option A catalogue. Existing rows and adjustments
-- are kept, including Carbon / SiC with EPDM.
lock table public.ks_bsi_seals in share row exclusive mode;

do $$
begin
  if exists (
    select 1
    from (values
      ('CAR-CER-VITON','Car/Cer','Viton',true),
      ('SIC-SIC-VITON','SiC/SiC','Viton',false),
      ('SIC-SIC-NBR','SiC/SiC','NBR',false),
      ('TC-TC-VITON','TC/TC','Viton',false),
      ('CAR-SIC-EPDM','Car/SiC','EPDM',false)
    ) expected(code,face,elastomer,standard)
    where not exists (
      select 1 from public.ks_bsi_seals existing
      where (existing.code,existing.face,existing.elastomer,existing.standard) =
        (expected.code,expected.face,expected.elastomer,expected.standard)
    )
  ) or (select count(*) from public.ks_bsi_seals where standard) <> 1 then
    raise exception 'The installed BSI Option A seal catalogue differs from the expected baseline';
  end if;

  if exists (
    select 1 from public.ks_bsi_seals
    where (face,elastomer) in (
      ('Car/Cer','EPDM'),('Car/Cer','NBR'),('SiC/SiC','EPDM'),('TC/TC','EPDM'),('TC/TC','NBR')
    )
  ) then
    raise exception 'One or more of the proposed BSI seal combinations already exist';
  end if;
end $$;

insert into public.ks_bsi_seals(code,face,elastomer,label,standard) values
  ('CAR-CER-EPDM','Car/Cer','EPDM','Carbon / Ceramic · EPDM',false),
  ('CAR-CER-NBR','Car/Cer','NBR','Carbon / Ceramic · NBR',false),
  ('SIC-SIC-EPDM','SiC/SiC','EPDM','SiC / SiC · EPDM',false),
  ('TC-TC-EPDM','TC/TC','EPDM','TC / TC · EPDM',false),
  ('TC-TC-NBR','TC/TC','NBR','TC / TC · NBR',false);

commit;
