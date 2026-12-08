-- API callers must verify the Supabase session and take p_user_id from that session.
create function dorse_private.kilitli_uye(p_user_id uuid)
returns public.uye language plpgsql set search_path = ''
as $$
declare
  v_atolye public.atolye;
  v_uye public.uye;
begin
  select a.* into v_atolye from public.atolye a
  where a.id = (select u.atolye_id from public.uye u where u.user_id = p_user_id)
  for update;

  select * into v_uye from public.uye
  where atolye_id = v_atolye.id and user_id = p_user_id for update;

  if not found or not v_uye.aktif
    or not exists (select 1 from auth.users au
      where au.id = p_user_id and au.is_anonymous = (v_atolye.demo_bitis is not null)) then
    raise exception 'yetki_yok';
  end if;
  if v_atolye.demo_bitis <= clock_timestamp() then
    raise exception 'demo_suresi_doldu';
  end if;
  return v_uye;
end;
$$;

create function dorse_private.siparis_ac(
  p_user_id uuid, p_demo_nesli integer, p_istek_id uuid,
  p_tip public.dorse_tipi, p_dingil numeric, p_boy numeric, p_renk text,
  p_opsiyonlar text[] default '{}', p_hedef_teslim date default null,
  p_musteri_id uuid default null, p_musteri_ad text default null,
  p_telefon text default null, p_eposta text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uye public.uye;
  v_siparis public.siparis;
  v_onceki public.olay;
  v_musteri_id uuid := p_musteri_id;
  v_ozet bytea;
  v_zaman timestamptz;
  v_kod text;
  v_rastgele bytea;
  v_alfabe constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
begin
  v_uye := dorse_private.kilitli_uye(p_user_id);
  if v_uye.rol <> 'patron' then raise exception 'yetki_yok'; end if;
  if p_demo_nesli is distinct from (select case when demo_bitis is not null then demo_nesli end
    from public.atolye where id = v_uye.atolye_id) then
    raise exception 'demo_nesli_uyusmuyor';
  end if;

  v_ozet := sha256(convert_to(jsonb_build_array('siparis_ac', p_tip, p_dingil, p_boy, p_renk,
    p_opsiyonlar, p_hedef_teslim, p_musteri_id, p_musteri_ad, p_telefon, p_eposta)::text, 'UTF8'));
  select * into v_onceki from public.olay where atolye_id = v_uye.atolye_id and istek_id = p_istek_id;
  if found then
    if v_onceki.uye_id <> v_uye.id or v_onceki.istek_ozeti <> v_ozet then
      raise exception 'istek_id_cakismasi';
    end if;
    select * into strict v_siparis from public.siparis where id = v_onceki.siparis_id;
    return jsonb_build_object('siparis_id', v_siparis.id, 'no', v_siparis.no, 'surum', v_onceki.sonuc_surumu);
  end if;

  if p_istek_id is null or p_dingil is null or p_dingil <> trunc(p_dingil) or p_dingil not between 2 and 4 then
    raise exception 'siparis_gecersiz';
  end if;
  if p_musteri_id is null then
    insert into public.musteri (atolye_id, ad, telefon, eposta)
    values (v_uye.atolye_id, btrim(p_musteri_ad), nullif(btrim(p_telefon), ''), nullif(btrim(p_eposta), ''))
    returning id into v_musteri_id;
  elsif p_musteri_ad is not null or p_telefon is not null or p_eposta is not null then
    raise exception 'musteri_secimi_gecersiz';
  end if;

  v_zaman := clock_timestamp();
  insert into public.siparis (atolye_id, musteri_id, tip, dingil, boy, renk, opsiyonlar, acilis_tarihi, hedef_teslim)
  values (v_uye.atolye_id, v_musteri_id, p_tip, p_dingil, p_boy, btrim(p_renk), p_opsiyonlar,
    (v_zaman at time zone 'Europe/Istanbul')::date, p_hedef_teslim)
  returning * into v_siparis;

  -- A random UUID has fixed version/variant bits at byte offsets 6 and 8.
  -- Use twelve unaffected bytes, five bits each, for uniform Crockford characters.
  loop
    v_rastgele := uuid_send(gen_random_uuid());
    select string_agg(substr(v_alfabe, 1 + (get_byte(v_rastgele, i) & 31), 1), '' order by i)
    into v_kod from unnest(array[0,1,2,3,4,5,9,10,11,12,13,14]) as i;
    insert into dorse_private.takip_anahtari (atolye_id, siparis_id, takip_ozeti)
    values (v_uye.atolye_id, v_siparis.id, sha256(convert_to(v_kod, 'UTF8')))
    on conflict (takip_ozeti) do nothing;
    exit when found;
  end loop;

  insert into public.olay (atolye_id, siparis_id, uye_id, istek_id, istek_ozeti, tur, zaman, sonuc_surumu)
  values (v_uye.atolye_id, v_siparis.id, v_uye.id, p_istek_id, v_ozet, 'siparis_ac', v_zaman, v_siparis.surum);
  return jsonb_build_object('siparis_id', v_siparis.id, 'no', v_siparis.no, 'surum', v_siparis.surum,
    'takip_kodu', concat('TK-', substr(v_kod, 1, 4), '-', substr(v_kod, 5, 4), '-', substr(v_kod, 9, 4)));
end;
$$;

create function dorse_private.demo_ac(p_user_id uuid, p_kod_ozeti bytea default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_atolye public.atolye;
  v_uye public.uye;
  v_ornek jsonb;
  v_kod_bitis timestamptz;
begin
  if not exists (select 1 from auth.users where id = p_user_id and is_anonymous) then
    raise exception 'yetki_yok';
  end if;
  -- Serializes duplicate bootstrap calls before a workshop row exists.
  perform pg_advisory_xact_lock(hashtextextended('dorse_demo:' || p_user_id::text, 0));
  if exists (select 1 from public.uye where user_id = p_user_id) then
    v_uye := dorse_private.kilitli_uye(p_user_id);
    select * into strict v_atolye from public.atolye where id = v_uye.atolye_id;
    if v_uye.rol <> 'patron' or v_atolye.demo_bitis is null then raise exception 'yetki_yok'; end if;
  else
    insert into public.atolye (demo_bitis) values (clock_timestamp() + interval '24 hours')
    returning * into v_atolye;
    insert into public.uye (atolye_id, user_id, ad, rol)
    values (v_atolye.id, p_user_id, 'Demo Patronu', 'patron') returning * into v_uye;
    v_ornek := dorse_private.siparis_ac(p_user_id, v_atolye.demo_nesli, gen_random_uuid(),
      'damperli', 3, 9.5, 'Kırmızı', array['hidrolik_silindir', 'hardox_kasa'],
      (clock_timestamp() at time zone 'Europe/Istanbul')::date + 14, p_musteri_ad => 'Örnek Müşteri');
  end if;

  if p_kod_ozeti is not null then
    insert into dorse_private.demo_eslesme (atolye_id, kod_ozeti, demo_nesli, bitis)
    values (v_atolye.id, p_kod_ozeti, v_atolye.demo_nesli,
      least(v_atolye.demo_bitis, clock_timestamp() + interval '5 minutes'))
    on conflict (atolye_id) do update set kod_ozeti = excluded.kod_ozeti,
      demo_nesli = excluded.demo_nesli, bitis = excluded.bitis
    returning bitis into v_kod_bitis;
  end if;

  return jsonb_build_object('atolye_id', v_atolye.id, 'uye_id', v_uye.id,
    'demo_bitis', v_atolye.demo_bitis, 'demo_nesli', v_atolye.demo_nesli,
    'ornek_siparis', v_ornek, 'kod_bitis', v_kod_bitis);
end;
$$;

create function dorse_private.demo_eslestir(
  p_user_id uuid, p_kod_ozeti bytea, p_rol public.uye_rolu, p_uzmanlik public.uzmanlik default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_atolye public.atolye;
  v_uye_id uuid;
begin
  if p_rol is null or p_rol not in ('usta', 'kontrolcu') or (p_rol = 'usta') <> (p_uzmanlik is not null) then
    raise exception 'yetki_yok';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id and is_anonymous) then
    raise exception 'yetki_yok';
  end if;
  select a.* into v_atolye from public.atolye a
  where a.id = (select e.atolye_id from dorse_private.demo_eslesme e where e.kod_ozeti = p_kod_ozeti)
  for update;
  if v_atolye.demo_bitis is null or v_atolye.demo_bitis <= clock_timestamp() then
    raise exception 'eslesme_kodu_gecersiz';
  end if;

  delete from dorse_private.demo_eslesme where atolye_id = v_atolye.id and kod_ozeti = p_kod_ozeti
    and demo_nesli = v_atolye.demo_nesli and bitis > clock_timestamp();
  if not found then raise exception 'eslesme_kodu_gecersiz'; end if;

  insert into public.uye (atolye_id, user_id, ad, rol, uzmanlik)
  values (v_atolye.id, p_user_id, 'Demo Personeli', p_rol, p_uzmanlik)
  on conflict (user_id) do nothing returning id into v_uye_id;
  if not found then raise exception 'uye_zaten_var'; end if;
  return jsonb_build_object('atolye_id', v_atolye.id, 'uye_id', v_uye_id, 'demo_nesli', v_atolye.demo_nesli);
end;
$$;

-- p_gecis is the accepted result of packages/kurallar.gecis, produced by the API.
-- For a retry the API may pass NULL to retrieve an already accepted request.
create function dorse_private.komut_uygula(
  p_user_id uuid, p_siparis_id uuid, p_demo_nesli integer, p_beklenen_surum integer,
  p_acik_is_id uuid, p_istek_id uuid, p_tur public.olay_turu, p_gecis jsonb
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uye public.uye;
  v_siparis public.siparis;
  v_is public.is_kaydi;
  v_onceki public.olay;
  v_ozet bytea;
  v_zaman timestamptz;
  v_yazim jsonb := p_gecis->'isKaydi';
  v_alanlar jsonb := p_gecis->'siparis';
begin
  v_uye := dorse_private.kilitli_uye(p_user_id);
  if p_demo_nesli is distinct from (select case when demo_bitis is not null then demo_nesli end
    from public.atolye where id = v_uye.atolye_id) then
    raise exception 'demo_nesli_uyusmuyor';
  end if;
  if p_tur is null or p_tur not in ('ise_basla', 'isi_bitir') or p_istek_id is null then
    raise exception 'olay_gecersiz';
  end if;

  select * into v_siparis from public.siparis where atolye_id = v_uye.atolye_id and id = p_siparis_id for update;
  if not found then raise exception 'siparis_bulunamadi'; end if;

  -- Stable intent excludes the API's snapshot and calculated writes.
  v_ozet := sha256(convert_to(jsonb_build_array(p_tur, p_siparis_id)::text, 'UTF8'));
  select * into v_onceki from public.olay where atolye_id = v_uye.atolye_id and istek_id = p_istek_id;
  if found then
    if v_onceki.uye_id <> v_uye.id or v_onceki.istek_ozeti <> v_ozet then
      raise exception 'istek_id_cakismasi';
    end if;
    return jsonb_build_object('siparis_id', p_siparis_id, 'surum', v_onceki.sonuc_surumu);
  end if;

  if v_siparis.surum is distinct from p_beklenen_surum then raise exception 'surum_uyusmuyor'; end if;
  if v_uye.rol <> 'usta' or v_uye.uzmanlik is distinct from v_siparis.bekleyen_uzmanlik then
    raise exception 'yetki_yok';
  end if;
  if v_siparis.istasyon is distinct from 'pres_lazer'::public.istasyon then raise exception 'olay_gecersiz'; end if;

  select * into v_is from public.is_kaydi
  where atolye_id = v_uye.atolye_id and siparis_id = p_siparis_id and bitis is null for update;
  if v_is.id is distinct from p_acik_is_id or (v_is.id is not null and v_is.istasyon <> v_siparis.istasyon) then
    raise exception 'acik_is_uyusmuyor';
  end if;
  if p_gecis->'ok' is distinct from 'true'::jsonb or p_gecis->'hataKaydi' is distinct from 'null'::jsonb then
    raise exception 'olay_gecersiz';
  end if;

  -- Keep this endpoint within the two transitions of the first production flow.
  if (v_alanlar->>'durum') is distinct from (case p_tur when 'ise_basla' then 'pres_lazerde' else 'kaynakta' end)
    or (v_alanlar->>'musteriAsama') is distinct from (v_alanlar->>'durum') then
    raise exception 'olay_gecersiz';
  end if;

  if p_tur = 'ise_basla' then
    if v_is.id is not null then raise exception 'acik_is_var'; end if;
    if v_yazim->>'islem' is distinct from 'ac' then raise exception 'olay_gecersiz'; end if;
    v_zaman := (v_yazim->>'baslangic')::timestamptz;
    insert into public.is_kaydi (atolye_id, siparis_id, istasyon, uye_id, baslangic)
    values (v_uye.atolye_id, p_siparis_id, v_siparis.istasyon, v_uye.id, v_zaman);
  else
    if v_is.id is null then raise exception 'acik_is_yok'; end if;
    if v_is.uye_id <> v_uye.id then raise exception 'is_baska_uyede'; end if;
    if v_yazim->>'islem' is distinct from 'kapat' or (v_yazim->>'id')::uuid is distinct from v_is.id then
      raise exception 'olay_gecersiz';
    end if;
    v_zaman := (v_yazim->>'bitis')::timestamptz;
    if v_zaman is null then raise exception 'olay_gecersiz'; end if;
    update public.is_kaydi set bitis = v_zaman where id = v_is.id;
  end if;

  update public.siparis set durum = (v_alanlar->>'durum')::public.siparis_durumu,
    istasyon = (v_alanlar->>'istasyon')::public.istasyon,
    bekleyen_uzmanlik = (v_alanlar->>'bekleyenUzmanlik')::public.uzmanlik,
    musteri_asama = (v_alanlar->>'musteriAsama')::public.musteri_asama,
    surum = surum + 1 where id = p_siparis_id returning * into v_siparis;
  insert into public.olay (atolye_id, siparis_id, uye_id, istek_id, istek_ozeti, tur, zaman, sonuc_surumu)
  values (v_uye.atolye_id, p_siparis_id, v_uye.id, p_istek_id, v_ozet, p_tur, v_zaman, v_siparis.surum);
  return jsonb_build_object('siparis_id', p_siparis_id, 'surum', v_siparis.surum);
end;
$$;

create function dorse_private.musteri_sorgula(p_takip_ozeti bytea)
returns table (musteri_asama public.musteri_asama, kalite_duzeltmesi boolean, hedef_teslim date)
language sql stable security definer set search_path = ''
as $$
  select s.musteri_asama, case when s.durum = 'kaynak_tamirinde' then true
    else s.durum::text::public.musteri_asama < s.musteri_asama end, s.hedef_teslim
  from dorse_private.takip_anahtari t
  join public.siparis s on (s.atolye_id, s.id) = (t.atolye_id, t.siparis_id)
  join public.atolye a on a.id = s.atolye_id
  where t.takip_ozeti = p_takip_ozeti and (a.demo_bitis is null or a.demo_bitis > statement_timestamp());
$$;

revoke execute on all functions in schema dorse_private from public, anon, authenticated, service_role, dorse_server;
grant execute on function dorse_private.demo_ac(uuid, bytea),
  dorse_private.siparis_ac(uuid, integer, uuid, public.dorse_tipi, numeric, numeric, text, text[], date, uuid, text, text, text),
  dorse_private.demo_eslestir(uuid, bytea, public.uye_rolu, public.uzmanlik),
  dorse_private.komut_uygula(uuid, uuid, integer, integer, uuid, uuid, public.olay_turu, jsonb),
  dorse_private.musteri_sorgula(bytea) to dorse_server;
