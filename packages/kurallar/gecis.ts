import { istasyonlar } from "./atolye.config.ts";
import type { Istasyon, Uzmanlik } from "./atolye.config.ts";
import { durumAlanlari, durumIstasyonlari } from "./durum.ts";
import type { Durum, DurumAlanlari } from "./durum.ts";

export type GecisSiparisi = Readonly<Pick<DurumAlanlari,
  "durum" | "montajIsiVar" | "musteriAsama" | "teslimTarihi"> & {
  id: string;
  atolyeId: string;
}>;

export type Uye = Readonly<{ id: string; atolyeId: string; aktif: boolean } & (
  | { rol: "usta"; uzmanlik: Uzmanlik }
  | { rol: "patron" | "kontrolcu"; uzmanlik?: null }
)>;

export type IsKaydi = Readonly<{
  id: string;
  atolyeId: string;
  siparisId: string;
  istasyon: Istasyon;
  uyeId: string;
  bitis: string | null;
}>;

export type HataTuru = "kaynak" | "boya" | "montaj";

export type Olay = Readonly<{ zaman: string } & (
  | { tur: "ise_basla" | "isi_bitir" | "tamiri_bitir" }
  | { tur: "kaynak_hatasi_bildir"; aciklama?: string }
  | { tur: "kontrol_sonucu_gir"; sonuc: "hata_yok" | HataTuru; aciklama?: string }
  | { tur: "teslim_et"; teslimTarihi: string }
)>;

export type IsKaydiYazimi =
  | { islem: "ac"; atolyeId: string; siparisId: string; istasyon: Istasyon; uyeId: string; baslangic: string }
  | { islem: "kapat"; id: string; bitis: string };

export type HataKaydiYazimi = {
  atolyeId: string;
  siparisId: string;
  tur: HataTuru;
  hedefIstasyon: Istasyon;
  aciklama: string;
  bildirenId: string;
  tarih: string;
};

export type RetNedeni =
  | "uye_pasif" | "yetki_yok" | "olay_gecersiz" | "acik_is_var"
  | "acik_is_yok" | "acik_is_uyusmuyor" | "is_baska_uyede" | "aciklama_zorunlu";

export type GecisSonucu =
  | { ok: false; neden: RetNedeni }
  | { ok: true; siparis: DurumAlanlari; isKaydi: IsKaydiYazimi | null; hataKaydi: HataKaydiYazimi | null };

const normalBitisler: Partial<Record<Durum, Durum>> = {
  pres_lazerde: "kaynakta",
  kaynakta: "kumlamada",
  kumlamada: "boyada",
  montajda: "son_kontrolde",
};

const hataHedefleri = {
  kaynak: "kaynak_tamirinde", boya: "boyada", montaj: "montajda",
} as const satisfies Record<HataTuru, Durum>;

export function gecis(
  siparis: GecisSiparisi, acikIs: IsKaydi | null, uye: Uye | null, olay: Olay,
): GecisSonucu {
  if (uye === null || uye.atolyeId !== siparis.atolyeId) return ret("yetki_yok");
  if (!uye.aktif) return ret("uye_pasif");

  const istasyon = durumIstasyonlari[siparis.durum];
  const is = acikIs?.bitis === null ? acikIs : null;
  if (is && (is.atolyeId !== siparis.atolyeId || is.siparisId !== siparis.id || is.istasyon !== istasyon)) {
    return ret("acik_is_uyusmuyor");
  }

  if (olay.tur === "teslim_et") {
    if (uye.rol !== "patron") return ret("yetki_yok");
    if (siparis.durum !== "teslime_hazir") return ret("olay_gecersiz");
    return kabul(siparis, "teslim_edildi", null, null, siparis.montajIsiVar, olay.teslimTarihi);
  }

  if (istasyon === null || !istasyonYetkisi(istasyon, uye)) return ret("yetki_yok");

  if (olay.tur === "ise_basla") {
    if (is) return ret("acik_is_var");
    const hedef = siparis.durum === "siparis_alindi" ? "pres_lazerde" : siparis.durum;
    return kabul(siparis, hedef, {
      islem: "ac", atolyeId: siparis.atolyeId, siparisId: siparis.id,
      istasyon, uyeId: uye.id, baslangic: olay.zaman,
    });
  }

  if (olay.tur === "kaynak_hatasi_bildir") {
    if (siparis.durum !== "boyada") return ret("olay_gecersiz");
    if (is) return ret("acik_is_var");
    const aciklama = olay.aciklama?.trim();
    if (!aciklama) return ret("aciklama_zorunlu");
    return kabul(siparis, "kaynak_tamirinde", null, hataKaydi(siparis, uye, "kaynak", aciklama, olay.zaman));
  }

  let hedef: Durum | undefined;
  let montajIsiVar = siparis.montajIsiVar;
  let hata: HataTuru | undefined;
  switch (olay.tur) {
    case "isi_bitir":
      if (siparis.durum === "boyada") {
        hedef = montajIsiVar ? "montajda" : "son_kontrolde";
      } else {
        hedef = normalBitisler[siparis.durum];
        if (siparis.durum === "montajda") montajIsiVar = false;
      }
      break;
    case "tamiri_bitir":
      if (siparis.durum === "kaynak_tamirinde") hedef = "boyada";
      break;
    case "kontrol_sonucu_gir":
      if (siparis.durum !== "son_kontrolde") break;
      if (olay.sonuc === "hata_yok") {
        hedef = "teslime_hazir";
      } else if (Object.hasOwn(hataHedefleri, olay.sonuc)) {
        hata = olay.sonuc;
        hedef = hataHedefleri[hata];
        if (hata === "montaj") montajIsiVar = true;
      }
      break;
  }

  if (!hedef) return ret("olay_gecersiz");
  if (!is) return ret("acik_is_yok");
  if (is.uyeId !== uye.id) return ret("is_baska_uyede");

  const kapanis = { islem: "kapat", id: is.id, bitis: olay.zaman } as const;
  if (!hata) return kabul(siparis, hedef, kapanis, null, montajIsiVar);

  const aciklama = olay.tur === "kontrol_sonucu_gir" ? olay.aciklama?.trim() : undefined;
  if (!aciklama) return ret("aciklama_zorunlu");
  return kabul(siparis, hedef, kapanis, hataKaydi(siparis, uye, hata, aciklama, olay.zaman), montajIsiVar);
}

function istasyonYetkisi(istasyon: Istasyon, uye: Uye): boolean {
  return istasyon === "son_kontrol" ? uye.rol === "kontrolcu"
    : uye.rol === "usta" && uye.uzmanlik === istasyonlar[istasyon].uzmanlik;
}

function ret(neden: RetNedeni): GecisSonucu {
  return { ok: false, neden };
}

function kabul(
  siparis: GecisSiparisi,
  durum: Durum,
  isKaydi: IsKaydiYazimi | null = null,
  hataKaydi: HataKaydiYazimi | null = null,
  montajIsiVar = siparis.montajIsiVar,
  teslimTarihi = siparis.teslimTarihi,
): GecisSonucu {
  return { ok: true, siparis: durumAlanlari(durum, siparis.musteriAsama, montajIsiVar, teslimTarihi), isKaydi, hataKaydi };
}

function hataKaydi(
  siparis: GecisSiparisi, uye: Uye, tur: HataTuru, aciklama: string, tarih: string,
): HataKaydiYazimi {
  return {
    atolyeId: siparis.atolyeId, siparisId: siparis.id, tur,
    hedefIstasyon: durumIstasyonlari[hataHedefleri[tur]],
    aciklama, bildirenId: uye.id, tarih,
  };
}
