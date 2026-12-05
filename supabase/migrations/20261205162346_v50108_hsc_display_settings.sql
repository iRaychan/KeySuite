begin;

alter table public.ks_selector_display_settings
  drop constraint ks_selector_display_settings_family_ck,
  add constraint ks_selector_display_settings_family_ck
    check (selector_family in ('CHC', 'ES', 'CHC_PRODUCT', 'HSC'));

commit;
