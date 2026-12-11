-- Derive all writes from locked database state and the event's user-entered fields.
-- The API supplies only its acceptance flag and the intent in p_gecis.
create or replace function dorse_private.komut_uygula(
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
  v_hedef public.siparis_durumu;
  v_istasyon public.istasyon;
  v_montaj boolean;
  v_hata public.hata_turu;
  v_sonuc text := case when p_tur = 'kontrol_sonucu_gir' then p_gecis->>'sonuc' end;
  v_aciklama text := nullif(regexp_replace(p_gecis->>'aciklama', '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
begin
  v_uye := dorse_private.kilitli_uye(p_user_id);
  if p_demo_nesli is distinct from (select case when demo_bitis is not null then demo_nesli end
    from public.atolye where id = v_uye.atolye_id) then
    raise exception 'demo_nesli_uyusmuyor';
  end if;
  if p_tur is null or p_tur = 'siparis_ac' or p_istek_id is null then
    raise exception 'olay_gecersiz';
  end if;

  select * into v_siparis from public.siparis where atolye_id = v_uye.atolye_id and id = p_siparis_id for update;
  if not found then raise exception 'siparis_bulunamadi'; end if;

  if p_tur not in ('kaynak_hatasi_bildir', 'kontrol_sonucu_gir') or v_sonuc = 'hata_yok' then
    v_aciklama := null;
  end if;
  -- Stable intent excludes the API's snapshot and calculated writes.
  v_ozet := sha256(convert_to(jsonb_build_array(p_tur, p_siparis_id)::text, 'UTF8'));
  if p_tur in ('kaynak_hatasi_bildir', 'kontrol_sonucu_gir') then
    v_ozet := sha256(convert_to(jsonb_build_array(p_tur, p_siparis_id, v_sonuc, v_aciklama)::text, 'UTF8'));
  end if;
  select * into v_onceki from public.olay where atolye_id = v_uye.atolye_id and istek_id = p_istek_id;
  if found then
    if v_onceki.uye_id <> v_uye.id or v_onceki.istek_ozeti <> v_ozet then
      raise exception 'istek_id_cakismasi';
    end if;
    return jsonb_build_object('siparis_id', p_siparis_id, 'surum', v_onceki.sonuc_surumu);
  end if;

  if v_siparis.surum is distinct from p_beklenen_surum then raise exception 'surum_uyusmuyor'; end if;
  if p_tur = 'teslim_et' then
    if v_uye.rol <> 'patron' then raise exception 'yetki_yok'; end if;
  elsif v_siparis.istasyon = 'son_kontrol' then
    if v_uye.rol <> 'kontrolcu' then raise exception 'yetki_yok'; end if;
  elsif v_siparis.istasyon is null or v_uye.rol <> 'usta'
    or v_uye.uzmanlik is distinct from v_siparis.bekleyen_uzmanlik then
    raise exception 'yetki_yok';
  end if;

  select * into v_is from public.is_kaydi
  where atolye_id = v_uye.atolye_id and siparis_id = p_siparis_id and bitis is null for update;
  if v_is.id is distinct from p_acik_is_id
    or (v_is.id is not null and v_is.istasyon is distinct from v_siparis.istasyon) then
    raise exception 'acik_is_uyusmuyor';
  end if;

  v_montaj := v_siparis.montaj_isi_var;
  case p_tur
    when 'ise_basla' then
      v_hedef := case v_siparis.durum when 'siparis_alindi' then 'pres_lazerde' else v_siparis.durum end;
    when 'isi_bitir' then
      v_hedef := case v_siparis.durum
        when 'pres_lazerde' then 'kaynakta'::public.siparis_durumu
        when 'kaynakta' then 'kumlamada'
        when 'kumlamada' then 'boyada'
        when 'boyada' then case when v_montaj then 'montajda'::public.siparis_durumu else 'son_kontrolde' end
        when 'montajda' then 'son_kontrolde'
      end;
      if v_siparis.durum = 'montajda' then v_montaj := false; end if;
    when 'tamiri_bitir' then
      if v_siparis.durum = 'kaynak_tamirinde' then v_hedef := 'boyada'; end if;
    when 'kaynak_hatasi_bildir' then
      if v_siparis.durum = 'boyada' then
        v_hedef := 'kaynak_tamirinde';
        v_hata := 'kaynak';
      end if;
    when 'kontrol_sonucu_gir' then
      if v_siparis.durum = 'son_kontrolde' then
        v_hedef := case v_sonuc
          when 'hata_yok' then 'teslime_hazir'::public.siparis_durumu
          when 'kaynak' then 'kaynak_tamirinde'
          when 'boya' then 'boyada'
          when 'montaj' then 'montajda'
        end;
        if v_hedef is not null and v_sonuc <> 'hata_yok' then v_hata := v_sonuc::public.hata_turu; end if;
        if v_hata = 'montaj' then v_montaj := true; end if;
      end if;
    when 'teslim_et' then
      if v_siparis.durum = 'teslime_hazir' then v_hedef := 'teslim_edildi'; end if;
  end case;

  if v_hedef is null then raise exception 'olay_gecersiz'; end if;
  if p_tur in ('isi_bitir', 'tamiri_bitir', 'kontrol_sonucu_gir') then
    if v_is.id is null then raise exception 'acik_is_yok'; end if;
    if v_is.uye_id <> v_uye.id then raise exception 'is_baska_uyede'; end if;
  elsif v_is.id is not null then
    raise exception 'acik_is_var';
  end if;
  if v_hata is not null and (jsonb_typeof(p_gecis->'aciklama') is distinct from 'string'
    or v_aciklama is null or length(v_aciklama) > 1000) then
    raise exception 'aciklama_zorunlu';
  end if;
  if p_gecis->'ok' is distinct from 'true'::jsonb then raise exception 'olay_gecersiz'; end if;

  v_zaman := clock_timestamp();
  if p_tur = 'ise_basla' then
    insert into public.is_kaydi (atolye_id, siparis_id, istasyon, uye_id, baslangic)
    values (v_uye.atolye_id, p_siparis_id, v_siparis.istasyon, v_uye.id, v_zaman);
  elsif v_is.id is not null then
    update public.is_kaydi set bitis = greatest(v_zaman, v_is.baslangic) where id = v_is.id;
  end if;

  v_istasyon := case v_hedef
    when 'pres_lazerde' then 'pres_lazer'::public.istasyon
    when 'kaynakta' then 'kaynak'
    when 'kumlamada' then 'kumlama'
    when 'boyada' then 'boya'
    when 'kaynak_tamirinde' then 'kaynak_tamiri'
    when 'montajda' then 'montaj'
    when 'son_kontrolde' then 'son_kontrol'
  end;
  if v_hata is not null then
    insert into public.hata_kaydi (atolye_id, siparis_id, tur, hedef_istasyon, aciklama, bildiren_id, tarih)
    values (v_uye.atolye_id, p_siparis_id, v_hata, v_istasyon, v_aciklama, v_uye.id, v_zaman);
  end if;

  update public.siparis set durum = v_hedef, istasyon = v_istasyon,
    bekleyen_uzmanlik = case v_istasyon when 'kaynak_tamiri' then 'kaynak'::public.uzmanlik
      when 'son_kontrol' then null else v_istasyon::text::public.uzmanlik end,
    musteri_asama = case when v_hedef = 'kaynak_tamirinde' then musteri_asama
      else greatest(musteri_asama, v_hedef::text::public.musteri_asama) end,
    montaj_isi_var = v_montaj,
    teslim_tarihi = case when p_tur = 'teslim_et' then (v_zaman at time zone 'Europe/Istanbul')::date end,
    surum = surum + 1 where id = p_siparis_id returning * into v_siparis;
  insert into public.olay (atolye_id, siparis_id, uye_id, istek_id, istek_ozeti, tur, zaman, sonuc_surumu)
  values (v_uye.atolye_id, p_siparis_id, v_uye.id, p_istek_id, v_ozet, p_tur, v_zaman, v_siparis.surum);
  return jsonb_build_object('siparis_id', p_siparis_id, 'surum', v_siparis.surum);
end;
$$;
