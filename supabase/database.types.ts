export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      atolye: {
        Row: {
          demo_bitis: string | null
          demo_nesli: number
          id: string
        }
        Insert: {
          demo_bitis?: string | null
          demo_nesli?: number
          id?: string
        }
        Update: {
          demo_bitis?: string | null
          demo_nesli?: number
          id?: string
        }
        Relationships: []
      }
      hata_kaydi: {
        Row: {
          aciklama: string
          atolye_id: string
          bildiren_id: string
          hedef_istasyon: Database["public"]["Enums"]["istasyon"]
          id: string
          siparis_id: string
          tarih: string
          tur: Database["public"]["Enums"]["hata_turu"]
        }
        Insert: {
          aciklama: string
          atolye_id: string
          bildiren_id: string
          hedef_istasyon: Database["public"]["Enums"]["istasyon"]
          id?: string
          siparis_id: string
          tarih: string
          tur: Database["public"]["Enums"]["hata_turu"]
        }
        Update: {
          aciklama?: string
          atolye_id?: string
          bildiren_id?: string
          hedef_istasyon?: Database["public"]["Enums"]["istasyon"]
          id?: string
          siparis_id?: string
          tarih?: string
          tur?: Database["public"]["Enums"]["hata_turu"]
        }
        Relationships: [
          {
            foreignKeyName: "hata_kaydi_atolye_id_bildiren_id_fkey"
            columns: ["atolye_id", "bildiren_id"]
            isOneToOne: false
            referencedRelation: "uye"
            referencedColumns: ["atolye_id", "id"]
          },
          {
            foreignKeyName: "hata_kaydi_atolye_id_siparis_id_fkey"
            columns: ["atolye_id", "siparis_id"]
            isOneToOne: false
            referencedRelation: "siparis"
            referencedColumns: ["atolye_id", "id"]
          },
        ]
      }
      is_kaydi: {
        Row: {
          atolye_id: string
          baslangic: string
          bitis: string | null
          id: string
          istasyon: Database["public"]["Enums"]["istasyon"]
          siparis_id: string
          uye_id: string
        }
        Insert: {
          atolye_id: string
          baslangic: string
          bitis?: string | null
          id?: string
          istasyon: Database["public"]["Enums"]["istasyon"]
          siparis_id: string
          uye_id: string
        }
        Update: {
          atolye_id?: string
          baslangic?: string
          bitis?: string | null
          id?: string
          istasyon?: Database["public"]["Enums"]["istasyon"]
          siparis_id?: string
          uye_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "is_kaydi_atolye_id_siparis_id_fkey"
            columns: ["atolye_id", "siparis_id"]
            isOneToOne: false
            referencedRelation: "siparis"
            referencedColumns: ["atolye_id", "id"]
          },
          {
            foreignKeyName: "is_kaydi_atolye_id_uye_id_fkey"
            columns: ["atolye_id", "uye_id"]
            isOneToOne: false
            referencedRelation: "uye"
            referencedColumns: ["atolye_id", "id"]
          },
        ]
      }
      musteri: {
        Row: {
          ad: string
          atolye_id: string
          eposta: string | null
          id: string
          telefon: string | null
        }
        Insert: {
          ad: string
          atolye_id: string
          eposta?: string | null
          id?: string
          telefon?: string | null
        }
        Update: {
          ad?: string
          atolye_id?: string
          eposta?: string | null
          id?: string
          telefon?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "musteri_atolye_id_fkey"
            columns: ["atolye_id"]
            isOneToOne: false
            referencedRelation: "atolye"
            referencedColumns: ["id"]
          },
        ]
      }
      olay: {
        Row: {
          atolye_id: string
          id: string
          istek_id: string
          istek_ozeti: string
          siparis_id: string
          sonuc_surumu: number
          tur: Database["public"]["Enums"]["olay_turu"]
          uye_id: string
          zaman: string
        }
        Insert: {
          atolye_id: string
          id?: string
          istek_id: string
          istek_ozeti: string
          siparis_id: string
          sonuc_surumu: number
          tur: Database["public"]["Enums"]["olay_turu"]
          uye_id: string
          zaman: string
        }
        Update: {
          atolye_id?: string
          id?: string
          istek_id?: string
          istek_ozeti?: string
          siparis_id?: string
          sonuc_surumu?: number
          tur?: Database["public"]["Enums"]["olay_turu"]
          uye_id?: string
          zaman?: string
        }
        Relationships: [
          {
            foreignKeyName: "olay_atolye_id_siparis_id_fkey"
            columns: ["atolye_id", "siparis_id"]
            isOneToOne: false
            referencedRelation: "siparis"
            referencedColumns: ["atolye_id", "id"]
          },
          {
            foreignKeyName: "olay_atolye_id_uye_id_fkey"
            columns: ["atolye_id", "uye_id"]
            isOneToOne: false
            referencedRelation: "uye"
            referencedColumns: ["atolye_id", "id"]
          },
        ]
      }
      siparis: {
        Row: {
          acilis_tarihi: string
          atolye_id: string
          bekleyen_uzmanlik: Database["public"]["Enums"]["uzmanlik"] | null
          boy: number
          dingil: number
          durum: Database["public"]["Enums"]["siparis_durumu"]
          hedef_teslim: string | null
          id: string
          istasyon: Database["public"]["Enums"]["istasyon"] | null
          montaj_isi_var: boolean
          musteri_asama: Database["public"]["Enums"]["musteri_asama"]
          musteri_id: string
          no: number
          opsiyonlar: string[]
          renk: string
          surum: number
          teslim_tarihi: string | null
          tip: Database["public"]["Enums"]["dorse_tipi"]
        }
        Insert: {
          acilis_tarihi: string
          atolye_id: string
          bekleyen_uzmanlik?: Database["public"]["Enums"]["uzmanlik"] | null
          boy: number
          dingil: number
          durum?: Database["public"]["Enums"]["siparis_durumu"]
          hedef_teslim?: string | null
          id?: string
          istasyon?: Database["public"]["Enums"]["istasyon"] | null
          montaj_isi_var?: boolean
          musteri_asama?: Database["public"]["Enums"]["musteri_asama"]
          musteri_id: string
          no?: never
          opsiyonlar?: string[]
          renk: string
          surum?: number
          teslim_tarihi?: string | null
          tip: Database["public"]["Enums"]["dorse_tipi"]
        }
        Update: {
          acilis_tarihi?: string
          atolye_id?: string
          bekleyen_uzmanlik?: Database["public"]["Enums"]["uzmanlik"] | null
          boy?: number
          dingil?: number
          durum?: Database["public"]["Enums"]["siparis_durumu"]
          hedef_teslim?: string | null
          id?: string
          istasyon?: Database["public"]["Enums"]["istasyon"] | null
          montaj_isi_var?: boolean
          musteri_asama?: Database["public"]["Enums"]["musteri_asama"]
          musteri_id?: string
          no?: never
          opsiyonlar?: string[]
          renk?: string
          surum?: number
          teslim_tarihi?: string | null
          tip?: Database["public"]["Enums"]["dorse_tipi"]
        }
        Relationships: [
          {
            foreignKeyName: "siparis_atolye_id_fkey"
            columns: ["atolye_id"]
            isOneToOne: false
            referencedRelation: "atolye"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "siparis_atolye_id_musteri_id_fkey"
            columns: ["atolye_id", "musteri_id"]
            isOneToOne: false
            referencedRelation: "musteri"
            referencedColumns: ["atolye_id", "id"]
          },
        ]
      }
      uye: {
        Row: {
          ad: string
          aktif: boolean
          atolye_id: string
          id: string
          rol: Database["public"]["Enums"]["uye_rolu"]
          sicil_no: string | null
          user_id: string
          uzmanlik: Database["public"]["Enums"]["uzmanlik"] | null
        }
        Insert: {
          ad: string
          aktif?: boolean
          atolye_id: string
          id?: string
          rol: Database["public"]["Enums"]["uye_rolu"]
          sicil_no?: string | null
          user_id: string
          uzmanlik?: Database["public"]["Enums"]["uzmanlik"] | null
        }
        Update: {
          ad?: string
          aktif?: boolean
          atolye_id?: string
          id?: string
          rol?: Database["public"]["Enums"]["uye_rolu"]
          sicil_no?: string | null
          user_id?: string
          uzmanlik?: Database["public"]["Enums"]["uzmanlik"] | null
        }
        Relationships: [
          {
            foreignKeyName: "uye_atolye_id_fkey"
            columns: ["atolye_id"]
            isOneToOne: false
            referencedRelation: "atolye"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: {
      dorse_tipi:
        | "damperli"
        | "lowbed"
        | "tenteli"
      hata_turu:
        | "kaynak"
        | "boya"
        | "montaj"
      istasyon:
        | "pres_lazer"
        | "kaynak"
        | "kumlama"
        | "boya"
        | "kaynak_tamiri"
        | "montaj"
        | "son_kontrol"
      musteri_asama:
        | "siparis_alindi"
        | "pres_lazerde"
        | "kaynakta"
        | "kumlamada"
        | "boyada"
        | "montajda"
        | "son_kontrolde"
        | "teslime_hazir"
        | "teslim_edildi"
      olay_turu:
        | "siparis_ac"
        | "ise_basla"
        | "isi_bitir"
        | "tamiri_bitir"
        | "kaynak_hatasi_bildir"
        | "kontrol_sonucu_gir"
        | "teslim_et"
      siparis_durumu:
        | "siparis_alindi"
        | "pres_lazerde"
        | "kaynakta"
        | "kumlamada"
        | "boyada"
        | "montajda"
        | "son_kontrolde"
        | "teslime_hazir"
        | "teslim_edildi"
        | "kaynak_tamirinde"
      uye_rolu:
        | "patron"
        | "usta"
        | "kontrolcu"
      uzmanlik:
        | "pres_lazer"
        | "kaynak"
        | "kumlama"
        | "boya"
        | "montaj"
    }
    CompositeTypes: { [_ in never]: never }
  }
  dorse_private: {
    Tables: {
      demo_eslesme: {
        Row: {
          atolye_id: string
          bitis: string
          demo_nesli: number
          kod_ozeti: string
        }
        Insert: {
          atolye_id: string
          bitis: string
          demo_nesli: number
          kod_ozeti: string
        }
        Update: {
          atolye_id?: string
          bitis?: string
          demo_nesli?: number
          kod_ozeti?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_eslesme_atolye_id_fkey"
            columns: ["atolye_id"]
            isOneToOne: true
            referencedRelation: "atolye"
            referencedColumns: ["id"]
          },
        ]
      }
      takip_anahtari: {
        Row: {
          atolye_id: string
          siparis_id: string
          takip_ozeti: string
        }
        Insert: {
          atolye_id: string
          siparis_id: string
          takip_ozeti: string
        }
        Update: {
          atolye_id?: string
          siparis_id?: string
          takip_ozeti?: string
        }
        Relationships: [
          {
            foreignKeyName: "takip_anahtari_atolye_id_siparis_id_fkey"
            columns: ["atolye_id", "siparis_id"]
            isOneToOne: false
            referencedRelation: "siparis"
            referencedColumns: ["atolye_id", "id"]
          },
        ]
      }
    }
    Views: {
      oturum_uyesi: {
        Row: {
          atolye_id: string | null
          id: string | null
          rol: Database["public"]["Enums"]["uye_rolu"] | null
          uzmanlik: Database["public"]["Enums"]["uzmanlik"] | null
        }
        Relationships: []
      }
    }
    Functions: {
      demo_ac: {
        Args: {
          p_user_id: string
          p_kod_ozeti?: string | null
        }
        Returns: Json
      }
      demo_eslestir: {
        Args: {
          p_user_id: string
          p_kod_ozeti: string
          p_rol: Database["public"]["Enums"]["uye_rolu"]
          p_uzmanlik?: Database["public"]["Enums"]["uzmanlik"] | null
        }
        Returns: Json
      }
      kilitli_uye: {
        Args: {
          p_user_id: string
        }
        Returns: Database["public"]["Tables"]["uye"]["Row"]
      }
      komut_uygula: {
        Args: {
          p_user_id: string
          p_siparis_id: string
          p_demo_nesli: number | null
          p_beklenen_surum: number
          p_acik_is_id: string | null
          p_istek_id: string
          p_tur: Database["public"]["Enums"]["olay_turu"]
          p_gecis: Json
        }
        Returns: Json
      }
      musteri_sorgula: {
        Args: {
          p_takip_ozeti: string
        }
        Returns: {
          musteri_asama: Database["public"]["Enums"]["musteri_asama"]
          kalite_duzeltmesi: boolean
          hedef_teslim: string | null
        }[]
      }
      siparis_ac: {
        Args: {
          p_user_id: string
          p_demo_nesli: number | null
          p_istek_id: string
          p_tip: Database["public"]["Enums"]["dorse_tipi"]
          p_dingil: number
          p_boy: number
          p_renk: string
          p_opsiyonlar?: string[]
          p_hedef_teslim?: string | null
          p_musteri_id?: string | null
          p_musteri_ad?: string | null
          p_telefon?: string | null
          p_eposta?: string | null
        }
        Returns: Json
      }
      tekil_opsiyonlar: {
        Args: {
          p_opsiyonlar: string[]
        }
        Returns: boolean
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
