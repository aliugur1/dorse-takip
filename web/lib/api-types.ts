import type { MusteriAsama } from "@dorse-takip/kurallar";

export type OrderResult = {
  siparis_id: string;
  no: number;
  surum: number;
  takip_kodu?: string;
};

export type TrackingResult = {
  musteri_asama: MusteriAsama;
  kalite_duzeltmesi: boolean;
  hedef_teslim: string | null;
};

export type PairingCode = { kod: string; kod_bitis: string };
