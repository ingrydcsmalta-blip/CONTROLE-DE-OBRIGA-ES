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
      audit_logs: {
        Row: {
          created_at: string
          id: string
          status_anterior: Database["public"]["Enums"]["task_status"] | null
          status_novo: Database["public"]["Enums"]["task_status"]
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          status_anterior?: Database["public"]["Enums"]["task_status"] | null
          status_novo: Database["public"]["Enums"]["task_status"]
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status_anterior?: Database["public"]["Enums"]["task_status"] | null
          status_novo?: Database["public"]["Enums"]["task_status"]
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          atividade: Database["public"]["Enums"]["atividade_economica"]
          cidade: string
          cnpj: string
          created_at: string
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          razao_social: string
          regime: Database["public"]["Enums"]["regime_tributario"]
          tipo_documento: string
          uf: string
          updated_at: string
          user_id: string
        }
        Insert: {
          atividade: Database["public"]["Enums"]["atividade_economica"]
          cidade: string
          cnpj: string
          created_at?: string
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          razao_social: string
          regime: Database["public"]["Enums"]["regime_tributario"]
          tipo_documento?: string
          uf: string
          updated_at?: string
          user_id: string
        }
        Update: {
          atividade?: Database["public"]["Enums"]["atividade_economica"]
          cidade?: string
          cnpj?: string
          created_at?: string
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          razao_social?: string
          regime?: Database["public"]["Enums"]["regime_tributario"]
          tipo_documento?: string
          uf?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      obligations: {
        Row: {
          atividade_required:
            | Database["public"]["Enums"]["atividade_economica"]
            | null
          descricao: string | null
          dia_vencimento: number | null
          id: string
          mes_vencimento: number | null
          municipios: string[] | null
          nome: string
          recorrencia: Database["public"]["Enums"]["recorrencia"]
          regime: Database["public"]["Enums"]["regime_tributario"]
        }
        Insert: {
          atividade_required?:
            | Database["public"]["Enums"]["atividade_economica"]
            | null
          descricao?: string | null
          dia_vencimento?: number | null
          id?: string
          mes_vencimento?: number | null
          municipios?: string[] | null
          nome: string
          recorrencia: Database["public"]["Enums"]["recorrencia"]
          regime: Database["public"]["Enums"]["regime_tributario"]
        }
        Update: {
          atividade_required?:
            | Database["public"]["Enums"]["atividade_economica"]
            | null
          descricao?: string | null
          dia_vencimento?: number | null
          id?: string
          mes_vencimento?: number | null
          municipios?: string[] | null
          nome?: string
          recorrencia?: Database["public"]["Enums"]["recorrencia"]
          regime?: Database["public"]["Enums"]["regime_tributario"]
        }
        Relationships: []
      }
      tasks: {
        Row: {
          client_id: string
          comprovante_url: string | null
          created_at: string
          data_conclusao: string | null
          data_vencimento: string | null
          descricao: string | null
          id: string
          obligation_id: string | null
          observacoes: string | null
          status: Database["public"]["Enums"]["task_status"]
          titulo: string
          updated_at: string
          user_id: string
        }
        Insert: {
          client_id: string
          comprovante_url?: string | null
          created_at?: string
          data_conclusao?: string | null
          data_vencimento?: string | null
          descricao?: string | null
          id?: string
          obligation_id?: string | null
          observacoes?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          titulo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          comprovante_url?: string | null
          created_at?: string
          data_conclusao?: string | null
          data_vencimento?: string | null
          descricao?: string | null
          id?: string
          obligation_id?: string | null
          observacoes?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "obligations"
            referencedColumns: ["id"]
          },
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
      atividade_economica: "comercio" | "servico" | "ambos"
      recorrencia: "mensal" | "anual" | "continuo"
      regime_tributario: "mei" | "simples" | "presumido"
      task_status: "pendente" | "em_andamento" | "revisao" | "concluida"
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
      atividade_economica: ["comercio", "servico", "ambos"],
      recorrencia: ["mensal", "anual", "continuo"],
      regime_tributario: ["mei", "simples", "presumido"],
      task_status: ["pendente", "em_andamento", "revisao", "concluida"],
    },
  },
} as const
