create schema dorse_private;
revoke all on schema dorse_private from public, anon, authenticated, service_role;

create type public.uye_rolu as enum ('patron', 'usta', 'kontrolcu');
create type public.uzmanlik as enum ('pres_lazer', 'kaynak', 'kumlama', 'boya', 'montaj');
create type public.istasyon as enum ('pres_lazer', 'kaynak', 'kumlama', 'boya', 'kaynak_tamiri', 'montaj', 'son_kontrol');
create type public.dorse_tipi as enum ('damperli', 'lowbed', 'tenteli');
create type public.musteri_asama as enum (
  'siparis_alindi', 'pres_lazerde', 'kaynakta', 'kumlamada', 'boyada', 'montajda',
  'son_kontrolde', 'teslime_hazir', 'teslim_edildi'
);
create type public.siparis_durumu as enum (
  'siparis_alindi', 'pres_lazerde', 'kaynakta', 'kumlamada', 'boyada', 'montajda',
  'son_kontrolde', 'teslime_hazir', 'teslim_edildi', 'kaynak_tamirinde'
);
create type public.hata_turu as enum ('kaynak', 'boya', 'montaj');
create type public.olay_turu as enum (
  'siparis_ac', 'ise_basla', 'isi_bitir', 'tamiri_bitir', 'kaynak_hatasi_bildir',
  'kontrol_sonucu_gir', 'teslim_et'
);

create table public.atolye (
  id uuid primary key default gen_random_uuid(),
  demo_bitis timestamptz,
  demo_nesli integer not null default 0 check (demo_nesli >= 0)
);

create table public.uye (
  id uuid primary key default gen_random_uuid(),
  atolye_id uuid not null references public.atolye (id),
  user_id uuid not null unique references auth.users (id),
  ad text not null check (ad ~ '[^[:space:]]'),
  rol public.uye_rolu not null,
  uzmanlik public.uzmanlik,
  aktif boolean not null default true,
  sicil_no text check (sicil_no ~ '[^[:space:]]'),
  unique (atolye_id, id),
  unique (atolye_id, sicil_no),
  check ((rol = 'usta') = (uzmanlik is not null))
);

create table public.musteri (
  id uuid primary key default gen_random_uuid(),
  atolye_id uuid not null references public.atolye (id),
  ad text not null check (ad ~ '[^[:space:]]'),
  telefon text,
  eposta text,
  unique (atolye_id, id)
);

create function dorse_private.tekil_opsiyonlar(p_opsiyonlar text[])
returns boolean language sql immutable strict set search_path = ''
as $$
  select cardinality(p_opsiyonlar) = count(distinct secim)
  from unnest(p_opsiyonlar) as secim;
$$;

create table public.siparis (
  id uuid primary key default gen_random_uuid(),
  atolye_id uuid not null references public.atolye (id),
  no bigint generated always as identity,
  musteri_id uuid not null,
  tip public.dorse_tipi not null,
  dingil smallint not null,
  boy numeric not null,
  renk text not null check (renk ~ '[^[:space:]]'),
  opsiyonlar text[] not null default '{}',
  durum public.siparis_durumu not null default 'siparis_alindi',
  istasyon public.istasyon default 'pres_lazer',
  bekleyen_uzmanlik public.uzmanlik default 'pres_lazer',
  montaj_isi_var boolean not null default true,
  musteri_asama public.musteri_asama not null default 'siparis_alindi',
  surum integer not null default 0 check (surum >= 0),
  acilis_tarihi date not null check (isfinite(acilis_tarihi)),
  hedef_teslim date check (isfinite(hedef_teslim) and hedef_teslim >= acilis_tarihi),
  teslim_tarihi date check (isfinite(teslim_tarihi) and teslim_tarihi >= acilis_tarihi),
  unique (atolye_id, id),
  unique (atolye_id, no),
  foreign key (atolye_id, musteri_id) references public.musteri (atolye_id, id),
  check (dorse_private.tekil_opsiyonlar(opsiyonlar)),
  check (case tip
    when 'damperli' then dingil between 2 and 3 and boy between 7 and 10
      and opsiyonlar @> array['hidrolik_silindir']
      and opsiyonlar <@ array['hidrolik_silindir', 'hardox_kasa', 'stepne', 'takim_dolabi']
    when 'lowbed' then dingil between 3 and 4 and boy between 10 and 14
      and opsiyonlar <@ array['arac_rampasi', 'genisletilebilir_tabla', 'stepne', 'takim_dolabi']
    when 'tenteli' then dingil between 2 and 3 and boy between 12 and 13.6
      and opsiyonlar <@ array['yan_branda', 'stepne', 'takim_dolabi']
  end),
  check (istasyon is not distinct from case durum
    when 'siparis_alindi' then 'pres_lazer'::public.istasyon
    when 'pres_lazerde' then 'pres_lazer'
    when 'kaynakta' then 'kaynak'
    when 'kumlamada' then 'kumlama'
    when 'boyada' then 'boya'
    when 'kaynak_tamirinde' then 'kaynak_tamiri'
    when 'montajda' then 'montaj'
    when 'son_kontrolde' then 'son_kontrol'
  end),
  check (bekleyen_uzmanlik is not distinct from case istasyon
    when 'kaynak_tamiri' then 'kaynak'::public.uzmanlik
    when 'son_kontrol' then null
    else istasyon::text::public.uzmanlik
  end),
  check (case when durum = 'kaynak_tamirinde' then true else musteri_asama >= durum::text::public.musteri_asama end),
  check ((durum = 'teslim_edildi') = (teslim_tarihi is not null))
);

create table public.is_kaydi (
  id uuid primary key default gen_random_uuid(),
  atolye_id uuid not null,
  siparis_id uuid not null,
  istasyon public.istasyon not null,
  uye_id uuid not null,
  baslangic timestamptz not null check (isfinite(baslangic)),
  bitis timestamptz check (isfinite(bitis) and bitis >= baslangic),
  foreign key (atolye_id, siparis_id) references public.siparis (atolye_id, id),
  foreign key (atolye_id, uye_id) references public.uye (atolye_id, id)
);

create unique index is_kaydi_tek_acik on public.is_kaydi (siparis_id) where bitis is null;

create table public.hata_kaydi (
  id uuid primary key default gen_random_uuid(),
  atolye_id uuid not null,
  siparis_id uuid not null,
  tur public.hata_turu not null,
  hedef_istasyon public.istasyon not null,
  aciklama text not null check (aciklama ~ '[^[:space:]]'),
  bildiren_id uuid not null,
  tarih timestamptz not null,
  foreign key (atolye_id, siparis_id) references public.siparis (atolye_id, id),
  foreign key (atolye_id, bildiren_id) references public.uye (atolye_id, id),
  check (hedef_istasyon = case tur
    when 'kaynak' then 'kaynak_tamiri'::public.istasyon
    else tur::text::public.istasyon
  end)
);

create table public.olay (
  id uuid primary key default gen_random_uuid(),
  atolye_id uuid not null,
  siparis_id uuid not null,
  uye_id uuid not null,
  istek_id uuid not null,
  istek_ozeti bytea not null check (octet_length(istek_ozeti) = 32),
  tur public.olay_turu not null,
  zaman timestamptz not null,
  sonuc_surumu integer not null check (sonuc_surumu >= 0),
  unique (atolye_id, istek_id),
  foreign key (atolye_id, siparis_id) references public.siparis (atolye_id, id),
  foreign key (atolye_id, uye_id) references public.uye (atolye_id, id)
);

create table dorse_private.takip_anahtari (
  atolye_id uuid not null,
  siparis_id uuid primary key,
  takip_ozeti bytea not null unique check (octet_length(takip_ozeti) = 32),
  foreign key (atolye_id, siparis_id) references public.siparis (atolye_id, id)
);

create table dorse_private.demo_eslesme (
  atolye_id uuid primary key references public.atolye (id),
  kod_ozeti bytea not null unique check (octet_length(kod_ozeti) = 32),
  demo_nesli integer not null check (demo_nesli >= 0),
  bitis timestamptz not null
);

create index siparis_musteri_idx on public.siparis (atolye_id, musteri_id);
create index siparis_kuyruk_idx on public.siparis (atolye_id, istasyon, bekleyen_uzmanlik);
create index is_kaydi_siparis_idx on public.is_kaydi (atolye_id, siparis_id);
create index is_kaydi_uye_idx on public.is_kaydi (atolye_id, uye_id);
create index hata_kaydi_siparis_idx on public.hata_kaydi (atolye_id, siparis_id);
create index hata_kaydi_bildiren_idx on public.hata_kaydi (atolye_id, bildiren_id);
create index olay_siparis_idx on public.olay (atolye_id, siparis_id);
create index olay_uye_idx on public.olay (atolye_id, uye_id);

alter table public.atolye enable row level security;
alter table public.uye enable row level security;
alter table public.musteri enable row level security;
alter table public.siparis enable row level security;
alter table public.is_kaydi enable row level security;
alter table public.hata_kaydi enable row level security;
alter table public.olay enable row level security;
alter table dorse_private.takip_anahtari enable row level security;
alter table dorse_private.demo_eslesme enable row level security;
