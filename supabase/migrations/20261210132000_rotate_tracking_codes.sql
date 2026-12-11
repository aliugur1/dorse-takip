alter type public.olay_turu add value 'takip_kodu_yenile';

create function dorse_private.takip_kodu_yenile(
  p_user_id uuid, p_siparis_id uuid, p_demo_nesli integer, p_beklenen_surum integer,
  p_istek_id uuid, p_takip_ozeti bytea
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uye public.uye;
  v_siparis public.siparis;
  v_onceki public.olay;
  v_ozet bytea;
begin
  v_uye := dorse_private.kilitli_uye(p_user_id);
  if v_uye.rol <> 'patron' then raise exception 'yetki_yok'; end if;
  if p_demo_nesli is distinct from (select case when demo_bitis is not null then demo_nesli end
    from public.atolye where id = v_uye.atolye_id) then
    raise exception 'demo_nesli_uyusmuyor';
  end if;
  if p_istek_id is null or length(p_takip_ozeti) is distinct from 32 then
    raise exception 'olay_gecersiz';
  end if;
  select * into v_siparis from public.siparis where atolye_id = v_uye.atolye_id and id = p_siparis_id for update;
  if not found then raise exception 'siparis_bulunamadi'; end if;

  -- The digest is generated afresh by the API. Only the requested rotation is part of the intent.
  v_ozet := sha256(convert_to(jsonb_build_array('takip_kodu_yenile', p_siparis_id)::text, 'UTF8'));
  select * into v_onceki from public.olay where atolye_id = v_uye.atolye_id and istek_id = p_istek_id;
  if found then
    if v_onceki.uye_id <> v_uye.id or v_onceki.istek_ozeti <> v_ozet then
      raise exception 'istek_id_cakismasi';
    end if;
    return jsonb_build_object('siparis_id', p_siparis_id, 'surum', v_onceki.sonuc_surumu, 'yenilendi', false);
  end if;
  if v_siparis.surum is distinct from p_beklenen_surum then raise exception 'surum_uyusmuyor'; end if;

  insert into dorse_private.takip_anahtari (atolye_id, siparis_id, takip_ozeti)
  values (v_uye.atolye_id, p_siparis_id, p_takip_ozeti)
  on conflict (siparis_id) do update set takip_ozeti = excluded.takip_ozeti;
  update public.siparis set surum = surum + 1 where id = p_siparis_id returning * into v_siparis;
  insert into public.olay (atolye_id, siparis_id, uye_id, istek_id, istek_ozeti, tur, zaman, sonuc_surumu)
  values (v_uye.atolye_id, p_siparis_id, v_uye.id, p_istek_id, v_ozet, 'takip_kodu_yenile',
    clock_timestamp(), v_siparis.surum);
  return jsonb_build_object('siparis_id', p_siparis_id, 'surum', v_siparis.surum, 'yenilendi', true);
end;
$$;

revoke execute on function dorse_private.takip_kodu_yenile(uuid, uuid, integer, integer, uuid, bytea)
  from public, anon, authenticated, service_role;
grant execute on function dorse_private.takip_kodu_yenile(uuid, uuid, integer, integer, uuid, bytea)
  to dorse_server;
