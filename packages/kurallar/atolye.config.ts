export const istasyonlar = {
  pres_lazer: { etiket: "Pres-Lazer", hedefSureGun: 2, uzmanlik: "pres_lazer" },
  kaynak: { etiket: "Kaynak", hedefSureGun: 7, uzmanlik: "kaynak" },
  kumlama: { etiket: "Kumlama", hedefSureGun: 1, uzmanlik: "kumlama" },
  boya: { etiket: "Boya", hedefSureGun: 1, uzmanlik: "boya" },
  kaynak_tamiri: { etiket: "Kaynak Tamiri", hedefSureGun: 1, uzmanlik: "kaynak" },
  montaj: { etiket: "Montaj", hedefSureGun: 2, uzmanlik: "montaj" },
  son_kontrol: { etiket: "Son Kontrol", hedefSureGun: 1, uzmanlik: null },
} as const;

export type Istasyon = keyof typeof istasyonlar;
export type Uzmanlik = NonNullable<(typeof istasyonlar)[Istasyon]["uzmanlik"]>;

export const opsiyonlar = {
  hidrolik_silindir: "Hidrolik silindir",
  hardox_kasa: "Hardox kasa",
  arac_rampasi: "Araç rampası",
  genisletilebilir_tabla: "Genişletilebilir tabla",
  yan_branda: "Yan branda",
  stepne: "Stepne",
  takim_dolabi: "Takım dolabı",
} as const;

export type Opsiyon = keyof typeof opsiyonlar;

const ortakOpsiyonlar = ["stepne", "takim_dolabi"] as const;

export const tipler = {
  damperli: {
    etiket: "Damperli", dingil: [2, 3], boy: [7, 10],
    opsiyonlar: ["hidrolik_silindir", "hardox_kasa", ...ortakOpsiyonlar],
    zorunluOpsiyonlar: ["hidrolik_silindir"],
  },
  lowbed: {
    etiket: "Lowbed", dingil: [3, 4], boy: [10, 14],
    opsiyonlar: ["arac_rampasi", "genisletilebilir_tabla", ...ortakOpsiyonlar],
    zorunluOpsiyonlar: [],
  },
  tenteli: {
    etiket: "Tenteli", dingil: [2, 3], boy: [12, 13.6],
    opsiyonlar: ["yan_branda", ...ortakOpsiyonlar], zorunluOpsiyonlar: [],
  },
} as const;

export type DorseTipi = keyof typeof tipler;

export const sablonlar = {
  standart_damperli: {
    tip: "damperli", dingil: 3, boy: 9.5, renk: "Kırmızı",
    opsiyonlar: ["hidrolik_silindir", "hardox_kasa"],
  },
  standart_lowbed: {
    tip: "lowbed", dingil: 4, boy: 12, renk: "Sarı", opsiyonlar: ["arac_rampasi"],
  },
  standart_tenteli: {
    tip: "tenteli", dingil: 3, boy: 13.6, renk: "Mavi", opsiyonlar: ["yan_branda"],
  },
} as const satisfies Record<string, {
  tip: DorseTipi; dingil: number; boy: number; renk: string; opsiyonlar: readonly Opsiyon[];
}>;

const panoSirasi = ["pres_lazer", "kaynak", "kumlama", "boya", "montaj", "son_kontrol", "teslime_hazir"] as const satisfies readonly (Istasyon | "teslime_hazir")[];

export const atolye = {
  marka: "Nova Treyler",
  saatDilimi: "Europe/Istanbul",
  renkler: { zemin: "#f2f3f0", murekkep: "#13161b", vurgu: "#ffc400" },
  istasyonlar,
  panoSirasi,
  istasyonPanoSutunu: { kaynak_tamiri: "kaynak" },
  tipler,
  opsiyonlar,
  sablonlar,
} as const;
