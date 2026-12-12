alter type public.olay_turu add value 'demo_sifirla';

create function dorse_private.demo_ornegi(p_user_id uuid, p_nesil integer)
returns jsonb language sql set search_path = ''
as $$
  select dorse_private.siparis_ac(p_user_id, p_nesil, gen_random_uuid(),
      'damperli', 3, 9.5, 'Kırmızı', array['hidrolik_silindir', 'hardox_kasa'],
      (clock_timestamp() at time zone 'Europe/Istanbul')::date + 14, p_musteri_ad => 'Örnek Müşteri');
$$;

create or replace function dorse_private.demo_ac(p_user_id uuid, p_kod_ozeti bytea default null)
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
    v_ornek := dorse_private.demo_ornegi(p_user_id, v_atolye.demo_nesli);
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

-- Caller holds the workshop lock. Remove dependent rows before their parents.
create function dorse_private.demo_verisini_sil(p_atolye uuid)
returns void language plpgsql set search_path = ''
as $$
begin
  delete from dorse_private.demo_eslesme where atolye_id = p_atolye;
  delete from dorse_private.takip_anahtari where atolye_id = p_atolye;
  delete from public.is_kaydi where atolye_id = p_atolye;
  delete from public.hata_kaydi where atolye_id = p_atolye;
  delete from public.olay where atolye_id = p_atolye;
  delete from public.siparis where atolye_id = p_atolye;
  delete from public.musteri where atolye_id = p_atolye;
end;
$$;

create function dorse_private.demo_sifirla(p_user_id uuid, p_demo_nesli integer, p_istek_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uye public.uye;
  v_atolye public.atolye;
  v_onceki public.olay;
  v_ornek jsonb;
  v_ozet bytea := sha256(convert_to(jsonb_build_array('demo_sifirla', p_demo_nesli)::text, 'UTF8'));
begin
  v_uye := dorse_private.kilitli_uye(p_user_id);
  select * into strict v_atolye from public.atolye where id = v_uye.atolye_id;
  if v_uye.rol <> 'patron' or v_atolye.demo_bitis is null then raise exception 'yetki_yok'; end if;
  if p_istek_id is null then raise exception 'olay_gecersiz'; end if;
  select * into v_onceki from public.olay where atolye_id = v_atolye.id and istek_id = p_istek_id;
  if found then
    if v_onceki.uye_id <> v_uye.id or v_onceki.istek_ozeti <> v_ozet then
      raise exception 'istek_id_cakismasi';
    end if;
    return jsonb_build_object('demo_nesli', v_atolye.demo_nesli);
  end if;
  if p_demo_nesli is distinct from v_atolye.demo_nesli then raise exception 'demo_nesli_uyusmuyor'; end if;

  perform dorse_private.demo_verisini_sil(v_atolye.id);
  update public.atolye set demo_nesli = demo_nesli + 1 where id = v_atolye.id
    returning * into v_atolye;
  v_ornek := dorse_private.demo_ornegi(p_user_id, v_atolye.demo_nesli);
  insert into public.olay (atolye_id, siparis_id, uye_id, istek_id, istek_ozeti, tur, zaman, sonuc_surumu)
  values (v_atolye.id, (v_ornek->>'siparis_id')::uuid, v_uye.id, p_istek_id, v_ozet,
    'demo_sifirla', clock_timestamp(), 0);
  return jsonb_build_object('demo_nesli', v_atolye.demo_nesli);
end;
$$;

revoke execute on function dorse_private.demo_ornegi(uuid, integer),
  dorse_private.demo_verisini_sil(uuid), dorse_private.demo_sifirla(uuid, integer, uuid)
  from public, anon, authenticated, service_role, dorse_server;
grant execute on function dorse_private.demo_sifirla(uuid, integer, uuid) to dorse_server;
