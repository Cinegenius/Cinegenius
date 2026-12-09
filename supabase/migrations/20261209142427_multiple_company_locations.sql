begin;
alter table public.companies add column if not exists location_settings jsonb;
alter table public.companies add constraint companies_location_settings_shape check (
  location_settings is null or coalesce((jsonb_typeof(location_settings) = 'object'
    and location_settings ->> 'version' = '1'
    and jsonb_typeof(location_settings -> 'primary') = 'object'
    and jsonb_typeof(location_settings #> '{primary,mapVisible}') = 'boolean'
    and case when jsonb_typeof(location_settings -> 'additional') = 'array'
      then jsonb_array_length(location_settings -> 'additional') <= 20 else false end), false)
);
comment on column public.companies.location_settings is 'Versioned main map preference and city-level branches/work areas; existing company rights apply.';
commit;
