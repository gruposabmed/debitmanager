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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      clients: {
        Row: {
          created_at: string
          document: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          document?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          document?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      interactions: {
        Row: {
          attachment_url: string | null
          channel: string
          created_at: string
          created_by_user_id: string
          id: string
          next_action_at: string | null
          next_action_type: string | null
          notes: string | null
          outcome: string
          promise_amount: number | null
          promise_date: string | null
          receivable_id: string
        }
        Insert: {
          attachment_url?: string | null
          channel: string
          created_at?: string
          created_by_user_id: string
          id?: string
          next_action_at?: string | null
          next_action_type?: string | null
          notes?: string | null
          outcome: string
          promise_amount?: number | null
          promise_date?: string | null
          receivable_id: string
        }
        Update: {
          attachment_url?: string | null
          channel?: string
          created_at?: string
          created_by_user_id?: string
          id?: string
          next_action_at?: string | null
          next_action_type?: string | null
          notes?: string | null
          outcome?: string
          promise_amount?: number | null
          promise_date?: string | null
          receivable_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interactions_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "receivables"
            referencedColumns: ["id"]
          },
        ]
      }
      negotiation_installments: {
        Row: {
          amount: number
          created_at: string
          due_date: string
          id: string
          installment_number: number
          negotiation_id: string
          notes: string | null
          paid: boolean
          paid_at: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          due_date: string
          id?: string
          installment_number: number
          negotiation_id: string
          notes?: string | null
          paid?: boolean
          paid_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string
          id?: string
          installment_number?: number
          negotiation_id?: string
          notes?: string | null
          paid?: boolean
          paid_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "negotiation_installments_negotiation_id_fkey"
            columns: ["negotiation_id"]
            isOneToOne: false
            referencedRelation: "negotiations"
            referencedColumns: ["id"]
          },
        ]
      }
      negotiation_receivables: {
        Row: {
          id: string
          negotiation_id: string
          receivable_id: string
        }
        Insert: {
          id?: string
          negotiation_id: string
          receivable_id: string
        }
        Update: {
          id?: string
          negotiation_id?: string
          receivable_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "negotiation_receivables_negotiation_id_fkey"
            columns: ["negotiation_id"]
            isOneToOne: false
            referencedRelation: "negotiations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negotiation_receivables_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "receivables"
            referencedColumns: ["id"]
          },
        ]
      }
      negotiations: {
        Row: {
          client_id: string
          created_at: string
          created_by_user_id: string
          id: string
          notes: string | null
          status: string
          total_amount: number | null
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          created_by_user_id: string
          id?: string
          notes?: string | null
          status?: string
          total_amount?: number | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by_user_id?: string
          id?: string
          notes?: string | null
          status?: string
          total_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "negotiations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      receivables: {
        Row: {
          amount: number | null
          assigned_to_user_id: string | null
          client_id: string | null
          collection_status: string
          created_at: string
          days_overdue: number
          due_date: string | null
          financial_situacao: string | null
          financial_status: string
          id: string
          installment: string | null
          issue_date: string | null
          last_contact_at: string | null
          next_action_at: string | null
          next_action_type: string | null
          notes: string | null
          payment_date: string | null
          priority: string
          promise_amount: number | null
          promise_date: string | null
          sgg_id_conta: string
          sgg_id_empresa: string | null
          sgg_raw: Json
          total_installments: string | null
          updated_at: string
        }
        Insert: {
          amount?: number | null
          assigned_to_user_id?: string | null
          client_id?: string | null
          collection_status?: string
          created_at?: string
          days_overdue?: number
          due_date?: string | null
          financial_situacao?: string | null
          financial_status?: string
          id?: string
          installment?: string | null
          issue_date?: string | null
          last_contact_at?: string | null
          next_action_at?: string | null
          next_action_type?: string | null
          notes?: string | null
          payment_date?: string | null
          priority?: string
          promise_amount?: number | null
          promise_date?: string | null
          sgg_id_conta: string
          sgg_id_empresa?: string | null
          sgg_raw?: Json
          total_installments?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          assigned_to_user_id?: string | null
          client_id?: string | null
          collection_status?: string
          created_at?: string
          days_overdue?: number
          due_date?: string | null
          financial_situacao?: string | null
          financial_status?: string
          id?: string
          installment?: string | null
          issue_date?: string | null
          last_contact_at?: string | null
          next_action_at?: string | null
          next_action_type?: string | null
          notes?: string | null
          payment_date?: string | null
          priority?: string
          promise_amount?: number | null
          promise_date?: string | null
          sgg_id_conta?: string
          sgg_id_empresa?: string | null
          sgg_raw?: Json
          total_installments?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "receivables_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      sgg_settings: {
        Row: {
          api_key: string
          base_url: string
          created_at: string
          days_window: number
          enabled: boolean
          id: string
          id_empresa_padrao: string | null
          last_sync_at: string | null
          sync_frequency_minutes: number
          updated_at: string
        }
        Insert: {
          api_key: string
          base_url?: string
          created_at?: string
          days_window?: number
          enabled?: boolean
          id?: string
          id_empresa_padrao?: string | null
          last_sync_at?: string | null
          sync_frequency_minutes?: number
          updated_at?: string
        }
        Update: {
          api_key?: string
          base_url?: string
          created_at?: string
          days_window?: number
          enabled?: boolean
          id?: string
          id_empresa_padrao?: string | null
          last_sync_at?: string | null
          sync_frequency_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      sgg_sync_runs: {
        Row: {
          error_message: string | null
          finished_at: string | null
          http_429_count: number | null
          id: string
          records_updated: number | null
          records_upserted: number | null
          started_at: string
          status: string
          triggered_by: string | null
        }
        Insert: {
          error_message?: string | null
          finished_at?: string | null
          http_429_count?: number | null
          id?: string
          records_updated?: number | null
          records_upserted?: number | null
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          error_message?: string | null
          finished_at?: string | null
          http_429_count?: number | null
          id?: string
          records_updated?: number | null
          records_upserted?: number | null
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      get_my_role: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_supervisor: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "supervisor" | "agent"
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
      app_role: ["admin", "supervisor", "agent"],
    },
  },
} as const
