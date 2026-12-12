
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "dorse_private": {
          Tables: {
            "demo_eslesme": {
                  Row: {
                    "atolye_id": string,"bitis": string,"demo_nesli": number,"kod_ozeti": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atolye_id": string,"bitis": string,"demo_nesli": number,"kod_ozeti": string
                  }
                  Update: {
                    "atolye_id"?: string,"bitis"?: string,"demo_nesli"?: number,"kod_ozeti"?: string
                  }
                  Relationships: [

                  ]
                },"istek_sayaci": {
                  Row: {
                    "adet": number,"anahtar": string,"dakika": string,"islem": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adet": number,"anahtar": string,"dakika": string,"islem": string
                  }
                  Update: {
                    "adet"?: number,"anahtar"?: string,"dakika"?: string,"islem"?: string
                  }
                  Relationships: [

                  ]
                },"takip_anahtari": {
                  Row: {
                    "atolye_id": string,"siparis_id": string,"takip_ozeti": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atolye_id": string,"siparis_id": string,"takip_ozeti": string
                  }
                  Update: {
                    "atolye_id"?: string,"siparis_id"?: string,"takip_ozeti"?: string
                  }
                  Relationships: [

                  ]
                }
          }
          Views: {
            "oturum_uyesi": {
                  Row: {
                    "atolye_id": string,"id": string,"rol": Database["public"]['Enums']["uye_rolu"],"uzmanlik": Database["public"]['Enums']["uzmanlik"] | null
                  }
                  ComputedFields: never
                  Relationships: [

                  ]
                }
          }
          Functions: {
            "demo_ac":
{ Args: { "p_kod_ozeti"?: string,"p_user_id": string }; Returns: Json
                           },
"demo_eslestir":
{ Args: { "p_kod_ozeti": string,"p_rol": Database["public"]['Enums']["uye_rolu"],"p_user_id": string,"p_uzmanlik"?: Database["public"]['Enums']["uzmanlik"] }; Returns: Json
                           },
"demo_hazirla":
{ Args: { "p_kod_ozeti"?: string,"p_user_id": string }; Returns: Json
                           },
"demo_ornegi":
{ Args: { "p_nesil": number,"p_user_id": string }; Returns: Json
                           },
"demo_rol_degistir":
{ Args: { "p_demo_nesli": number,"p_rol": Database["public"]['Enums']["uye_rolu"],"p_user_id": string,"p_uzmanlik": Database["public"]['Enums']["uzmanlik"] }; Returns: Json
                           },
"demo_sifirla":
{ Args: { "p_demo_nesli": number,"p_istek_id": string,"p_user_id": string }; Returns: Json
                           },
"demo_verisini_sil":
{ Args: { "p_atolye": string }; Returns: undefined
                           },
"istek_izni":
{ Args: { "p_ip": unknown,"p_islem": string,"p_user_id"?: string }; Returns: boolean
                           },
"kilitli_uye":
{ Args: { "p_user_id": string }; Returns: Database["public"]['Tables']["uye"]['Row']
                          SetofOptions: {
        from: "*"
        to: "uye"
        isOneToOne: true
        isSetofReturn: false
      } },
"komut_uygula":
{ Args: { "p_acik_is_id": string,"p_beklenen_surum": number,"p_demo_nesli": number,"p_gecis": Json,"p_istek_id": string,"p_siparis_id": string,"p_tur": Database["public"]['Enums']["olay_turu"],"p_user_id": string }; Returns: Json
                           },
"musteri_sorgula":
{ Args: { "p_takip_ozeti": string }; Returns: {
              "hedef_teslim": string,"kalite_duzeltmesi": boolean,"musteri_asama": Database["public"]['Enums']["musteri_asama"]
            }[]
                           },
"siparis_ac":
{ Args: { "p_boy": number,"p_demo_nesli": number,"p_dingil": number,"p_eposta"?: string,"p_hedef_teslim"?: string,"p_istek_id": string,"p_musteri_ad"?: string,"p_musteri_id"?: string,"p_opsiyonlar"?: (string)[],"p_renk": string,"p_telefon"?: string,"p_tip": Database["public"]['Enums']["dorse_tipi"],"p_user_id": string }; Returns: Json
                           },
"suresi_dolan_demolari_temizle":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"takip_kodu_yenile":
{ Args: { "p_beklenen_surum": number,"p_demo_nesli": number,"p_istek_id": string,"p_siparis_id": string,"p_takip_ozeti": string,"p_user_id": string }; Returns: Json
                           },
"tekil_opsiyonlar":
{ Args: { "p_opsiyonlar": (string)[] }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "atolye": {
                  Row: {
                    "demo_bitis": string | null,"demo_nesli": number,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "demo_bitis"?: string | null,"demo_nesli"?: number,"id"?: string
                  }
                  Update: {
                    "demo_bitis"?: string | null,"demo_nesli"?: number,"id"?: string
                  }
                  Relationships: [

                  ]
                },"hata_kaydi": {
                  Row: {
                    "aciklama": string,"atolye_id": string,"bildiren_id": string,"hedef_istasyon": Database["public"]['Enums']["istasyon"],"id": string,"siparis_id": string,"tarih": string,"tur": Database["public"]['Enums']["hata_turu"]
                  }
                  ComputedFields: never
                  Insert: {
                    "aciklama": string,"atolye_id": string,"bildiren_id": string,"hedef_istasyon": Database["public"]['Enums']["istasyon"],"id"?: string,"siparis_id": string,"tarih": string,"tur": Database["public"]['Enums']["hata_turu"]
                  }
                  Update: {
                    "aciklama"?: string,"atolye_id"?: string,"bildiren_id"?: string,"hedef_istasyon"?: Database["public"]['Enums']["istasyon"],"id"?: string,"siparis_id"?: string,"tarih"?: string,"tur"?: Database["public"]['Enums']["hata_turu"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "hata_kaydi_atolye_id_bildiren_id_fkey"
      columns: ["atolye_id","bildiren_id"]
isOneToOne: false
      referencedRelation: "uye"
      referencedColumns: ["atolye_id","id"]
    },{
      foreignKeyName: "hata_kaydi_atolye_id_siparis_id_fkey"
      columns: ["atolye_id","siparis_id"]
isOneToOne: false
      referencedRelation: "siparis"
      referencedColumns: ["atolye_id","id"]
    }
                  ]
                },"is_kaydi": {
                  Row: {
                    "atolye_id": string,"baslangic": string,"bitis": string | null,"id": string,"istasyon": Database["public"]['Enums']["istasyon"],"siparis_id": string,"uye_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atolye_id": string,"baslangic": string,"bitis"?: string | null,"id"?: string,"istasyon": Database["public"]['Enums']["istasyon"],"siparis_id": string,"uye_id": string
                  }
                  Update: {
                    "atolye_id"?: string,"baslangic"?: string,"bitis"?: string | null,"id"?: string,"istasyon"?: Database["public"]['Enums']["istasyon"],"siparis_id"?: string,"uye_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "is_kaydi_atolye_id_siparis_id_fkey"
      columns: ["atolye_id","siparis_id"]
isOneToOne: false
      referencedRelation: "siparis"
      referencedColumns: ["atolye_id","id"]
    },{
      foreignKeyName: "is_kaydi_atolye_id_uye_id_fkey"
      columns: ["atolye_id","uye_id"]
isOneToOne: false
      referencedRelation: "uye"
      referencedColumns: ["atolye_id","id"]
    }
                  ]
                },"musteri": {
                  Row: {
                    "ad": string,"atolye_id": string,"eposta": string | null,"id": string,"telefon": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ad": string,"atolye_id": string,"eposta"?: string | null,"id"?: string,"telefon"?: string | null
                  }
                  Update: {
                    "ad"?: string,"atolye_id"?: string,"eposta"?: string | null,"id"?: string,"telefon"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "musteri_atolye_id_fkey"
      columns: ["atolye_id"]
isOneToOne: false
      referencedRelation: "atolye"
      referencedColumns: ["id"]
    }
                  ]
                },"olay": {
                  Row: {
                    "atolye_id": string,"id": string,"istek_id": string,"istek_ozeti": string,"siparis_id": string,"sonuc_surumu": number,"tur": Database["public"]['Enums']["olay_turu"],"uye_id": string,"zaman": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atolye_id": string,"id"?: string,"istek_id": string,"istek_ozeti": string,"siparis_id": string,"sonuc_surumu": number,"tur": Database["public"]['Enums']["olay_turu"],"uye_id": string,"zaman": string
                  }
                  Update: {
                    "atolye_id"?: string,"id"?: string,"istek_id"?: string,"istek_ozeti"?: string,"siparis_id"?: string,"sonuc_surumu"?: number,"tur"?: Database["public"]['Enums']["olay_turu"],"uye_id"?: string,"zaman"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "olay_atolye_id_siparis_id_fkey"
      columns: ["atolye_id","siparis_id"]
isOneToOne: false
      referencedRelation: "siparis"
      referencedColumns: ["atolye_id","id"]
    },{
      foreignKeyName: "olay_atolye_id_uye_id_fkey"
      columns: ["atolye_id","uye_id"]
isOneToOne: false
      referencedRelation: "uye"
      referencedColumns: ["atolye_id","id"]
    }
                  ]
                },"siparis": {
                  Row: {
                    "acilis_tarihi": string,"atolye_id": string,"bekleyen_uzmanlik": Database["public"]['Enums']["uzmanlik"] | null,"boy": number,"dingil": number,"durum": Database["public"]['Enums']["siparis_durumu"],"hedef_teslim": string | null,"id": string,"istasyon": Database["public"]['Enums']["istasyon"] | null,"montaj_isi_var": boolean,"musteri_asama": Database["public"]['Enums']["musteri_asama"],"musteri_id": string,"no": number,"opsiyonlar": (string)[],"renk": string,"surum": number,"teslim_tarihi": string | null,"tip": Database["public"]['Enums']["dorse_tipi"]
                  }
                  ComputedFields: never
                  Insert: {
                    "acilis_tarihi": string,"atolye_id": string,"bekleyen_uzmanlik"?: Database["public"]['Enums']["uzmanlik"] | null,"boy": number,"dingil": number,"durum"?: Database["public"]['Enums']["siparis_durumu"],"hedef_teslim"?: string | null,"id"?: string,"istasyon"?: Database["public"]['Enums']["istasyon"] | null,"montaj_isi_var"?: boolean,"musteri_asama"?: Database["public"]['Enums']["musteri_asama"],"musteri_id": string,"no"?: never,"opsiyonlar"?: (string)[],"renk": string,"surum"?: number,"teslim_tarihi"?: string | null,"tip": Database["public"]['Enums']["dorse_tipi"]
                  }
                  Update: {
                    "acilis_tarihi"?: string,"atolye_id"?: string,"bekleyen_uzmanlik"?: Database["public"]['Enums']["uzmanlik"] | null,"boy"?: number,"dingil"?: number,"durum"?: Database["public"]['Enums']["siparis_durumu"],"hedef_teslim"?: string | null,"id"?: string,"istasyon"?: Database["public"]['Enums']["istasyon"] | null,"montaj_isi_var"?: boolean,"musteri_asama"?: Database["public"]['Enums']["musteri_asama"],"musteri_id"?: string,"no"?: never,"opsiyonlar"?: (string)[],"renk"?: string,"surum"?: number,"teslim_tarihi"?: string | null,"tip"?: Database["public"]['Enums']["dorse_tipi"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "siparis_atolye_id_fkey"
      columns: ["atolye_id"]
isOneToOne: false
      referencedRelation: "atolye"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "siparis_atolye_id_musteri_id_fkey"
      columns: ["atolye_id","musteri_id"]
isOneToOne: false
      referencedRelation: "musteri"
      referencedColumns: ["atolye_id","id"]
    }
                  ]
                },"uye": {
                  Row: {
                    "ad": string,"aktif": boolean,"atolye_id": string,"id": string,"rol": Database["public"]['Enums']["uye_rolu"],"sicil_no": string | null,"user_id": string,"uzmanlik": Database["public"]['Enums']["uzmanlik"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ad": string,"aktif"?: boolean,"atolye_id": string,"id"?: string,"rol": Database["public"]['Enums']["uye_rolu"],"sicil_no"?: string | null,"user_id": string,"uzmanlik"?: Database["public"]['Enums']["uzmanlik"] | null
                  }
                  Update: {
                    "ad"?: string,"aktif"?: boolean,"atolye_id"?: string,"id"?: string,"rol"?: Database["public"]['Enums']["uye_rolu"],"sicil_no"?: string | null,"user_id"?: string,"uzmanlik"?: Database["public"]['Enums']["uzmanlik"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "uye_atolye_id_fkey"
      columns: ["atolye_id"]
isOneToOne: false
      referencedRelation: "atolye"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            "dorse_tipi": "damperli"|"lowbed"|"tenteli","hata_turu": "kaynak"|"boya"|"montaj","istasyon": "pres_lazer"|"kaynak"|"kumlama"|"boya"|"kaynak_tamiri"|"montaj"|"son_kontrol","musteri_asama": "siparis_alindi"|"pres_lazerde"|"kaynakta"|"kumlamada"|"boyada"|"montajda"|"son_kontrolde"|"teslime_hazir"|"teslim_edildi","olay_turu": "siparis_ac"|"ise_basla"|"isi_bitir"|"tamiri_bitir"|"kaynak_hatasi_bildir"|"kontrol_sonucu_gir"|"teslim_et"|"takip_kodu_yenile"|"demo_sifirla","siparis_durumu": "siparis_alindi"|"pres_lazerde"|"kaynakta"|"kumlamada"|"boyada"|"montajda"|"son_kontrolde"|"teslime_hazir"|"teslim_edildi"|"kaynak_tamirinde","uye_rolu": "patron"|"usta"|"kontrolcu","uzmanlik": "pres_lazer"|"kaynak"|"kumlama"|"boya"|"montaj"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "dorse_private": {
          Enums: {

          }
        },"public": {
          Enums: {
            "dorse_tipi": ["damperli", "lowbed", "tenteli"],"hata_turu": ["kaynak", "boya", "montaj"],"istasyon": ["pres_lazer", "kaynak", "kumlama", "boya", "kaynak_tamiri", "montaj", "son_kontrol"],"musteri_asama": ["siparis_alindi", "pres_lazerde", "kaynakta", "kumlamada", "boyada", "montajda", "son_kontrolde", "teslime_hazir", "teslim_edildi"],"olay_turu": ["siparis_ac", "ise_basla", "isi_bitir", "tamiri_bitir", "kaynak_hatasi_bildir", "kontrol_sonucu_gir", "teslim_et", "takip_kodu_yenile", "demo_sifirla"],"siparis_durumu": ["siparis_alindi", "pres_lazerde", "kaynakta", "kumlamada", "boyada", "montajda", "son_kontrolde", "teslime_hazir", "teslim_edildi", "kaynak_tamirinde"],"uye_rolu": ["patron", "usta", "kontrolcu"],"uzmanlik": ["pres_lazer", "kaynak", "kumlama", "boya", "montaj"]
          }
        }
} as const
