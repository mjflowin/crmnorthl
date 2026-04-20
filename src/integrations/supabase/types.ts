export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      clients: {
        Row: {
          id: string
          nome: string
          whatsapp: string | null
          documento: string | null
          endereco: string | null
          faturamento_total: number | null
          fidelity_level: string | null
          historico_notas: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nome: string
          whatsapp?: string | null
          documento?: string | null
          endereco?: string | null
          faturamento_total?: number | null
          fidelity_level?: string | null
          historico_notas?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nome?: string
          whatsapp?: string | null
          documento?: string | null
          endereco?: string | null
          faturamento_total?: number | null
          fidelity_level?: string | null
          historico_notas?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          bairro: string | null
          client_name: string
          client_id: string | null
          created_at: string
          event_date: string
          id: string
          items: Json | null
          lead_id: string | null
          notes: string | null
          time_delivery: string | null
          time_collection: string | null
          logistica_status: string | null
          status: Database["public"]["Enums"]["event_status"]
          updated_at: string
        }
        Insert: {
          bairro?: string | null
          client_name: string
          client_id?: string | null
          created_at?: string
          event_date: string
          id?: string
          items?: Json | null
          lead_id?: string | null
          notes?: string | null
          time_delivery?: string | null
          time_collection?: string | null
          logistica_status?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
        }
        Update: {
          bairro?: string | null
          client_name?: string
          client_id?: string | null
          created_at?: string
          event_date?: string
          id?: string
          items?: Json | null
          lead_id?: string | null
          notes?: string | null
          time_delivery?: string | null
          time_collection?: string | null
          logistica_status?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          }
        ]
      }
      finances: {
        Row: {
          client_name: string
          created_at: string
          event_date: string
          event_id: string | null
          id: string
          status_pagamento: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          valor_orcado: number
          valor_recebido: number
        }
        Insert: {
          client_name: string
          created_at?: string
          event_date: string
          event_id?: string | null
          id?: string
          status_pagamento?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          valor_orcado?: number
          valor_recebido?: number
        }
        Update: {
          client_name?: string
          created_at?: string
          event_date?: string
          event_id?: string | null
          id?: string
          status_pagamento?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          valor_orcado?: number
          valor_recebido?: number
        }
        Relationships: [
          {
            foreignKeyName: "finances_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          categoria: string | null
          created_at: string
          id: string
          item_name: string
          qty_total: number
          image_url: string | null
          valor_reposicao: number | null
          valor_locacao: number | null
          updated_at: string
        }
        Insert: {
          categoria?: string | null
          created_at?: string
          id?: string
          item_name: string
          qty_total?: number
          image_url?: string | null
          valor_reposicao?: number | null
          valor_locacao?: number | null
          updated_at?: string
        }
        Update: {
          categoria?: string | null
          created_at?: string
          id?: string
          item_name?: string
          qty_total?: number
          image_url?: string | null
          valor_reposicao?: number | null
          valor_locacao?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          ad_campaign: string | null
          created_at: string
          data_contato: string
          id: string
          nome: string
          observacoes: string | null
          origem: Database["public"]["Enums"]["lead_origin"]
          status: Database["public"]["Enums"]["lead_status"]
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          ad_campaign?: string | null
          created_at?: string
          data_contato?: string
          id?: string
          nome: string
          observacoes?: string | null
          origem?: Database["public"]["Enums"]["lead_origin"]
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          ad_campaign?: string | null
          created_at?: string
          data_contato?: string
          id?: string
          nome?: string
          observacoes?: string | null
          origem?: Database["public"]["Enums"]["lead_origin"]
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "gestor" | "proprietario"
      event_status: "agendado" | "entregue" | "devolvido" | "concluido"
      lead_origin:
        | "anuncio_meta"
        | "instagram_organico"
        | "indicacao"
        | "site"
        | "whatsapp_direto"
      lead_status:
        | "novo"
        | "em_contato"
        | "orcamento_enviado"
        | "fechado"
        | "perdido"
      payment_status: "pendente" | "parcial" | "pago"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "gestor", "proprietario"],
      event_status: ["agendado", "entregue", "devolvido", "concluido"],
      lead_origin: [
        "anuncio_meta",
        "instagram_organico",
        "indicacao",
        "site",
        "whatsapp_direto",
      ],
      lead_status: [
        "novo",
        "em_contato",
        "orcamento_enviado",
        "fechado",
        "perdido",
      ],
      payment_status: ["pendente", "parcial", "pago"],
    },
  },
} as const
