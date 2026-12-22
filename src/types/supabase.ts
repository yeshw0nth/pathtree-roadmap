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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      roadmap_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          max_uses: number
          roadmap_id: string
          role: string
          token: string
          uses_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          max_uses?: number
          roadmap_id: string
          role: string
          token: string
          uses_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          max_uses?: number
          roadmap_id?: string
          role?: string
          token?: string
          uses_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_invites_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_members: {
        Row: {
          created_at: string
          id: string
          roadmap_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          roadmap_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          roadmap_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_members_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_node_links: {
        Row: {
          created_at: string
          id: string
          node_id: string
          roadmap_id: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          node_id: string
          roadmap_id: string
          title: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          node_id?: string
          roadmap_id?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_node_links_node_roadmap_fk"
            columns: ["node_id", "roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmap_nodes"
            referencedColumns: ["id", "roadmap_id"]
          },
          {
            foreignKeyName: "roadmap_node_links_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_node_tasks: {
        Row: {
          created_at: string
          id: string
          is_completed: boolean
          node_id: string
          roadmap_id: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_completed?: boolean
          node_id: string
          roadmap_id: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_completed?: boolean
          node_id?: string
          roadmap_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_node_tasks_node_roadmap_fk"
            columns: ["node_id", "roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmap_nodes"
            referencedColumns: ["id", "roadmap_id"]
          },
          {
            foreignKeyName: "roadmap_node_tasks_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_nodes: {
        Row: {
          branch_side: string
          connector_style: string
          created_at: string
          due_date: string | null
          id: string
          node_kind: string
          notes_md: string
          parent_id: string | null
          priority: string
          roadmap_id: string
          sort_order: number
          status: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          branch_side?: string
          connector_style?: string
          created_at?: string
          due_date?: string | null
          id?: string
          node_kind?: string
          notes_md?: string
          parent_id?: string | null
          priority?: string
          roadmap_id: string
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          branch_side?: string
          connector_style?: string
          created_at?: string
          due_date?: string | null
          id?: string
          node_kind?: string
          notes_md?: string
          parent_id?: string | null
          priority?: string
          roadmap_id?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_nodes_parent_roadmap_fk"
            columns: ["parent_id", "roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmap_nodes"
            referencedColumns: ["id", "roadmap_id"]
          },
          {
            foreignKeyName: "roadmap_nodes_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmaps: {
        Row: {
          canvas_data: NonNullable<Json>
          created_at: string
          deleted_at: string | null
          description: string
          id: string
          is_public: boolean
          last_edited_by: string | null
          owner_id: string
          share_slug: string
          target_date: string | null
          timeframe_type: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          canvas_data?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          description?: string
          id?: string
          is_public?: boolean
          last_edited_by?: string | null
          owner_id: string
          share_slug: string
          target_date?: string | null
          timeframe_type?: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          canvas_data?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          description?: string
          id?: string
          is_public?: boolean
          last_edited_by?: string | null
          owner_id?: string
          share_slug?: string
          target_date?: string | null
          timeframe_type?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_roadmap_invite: { Args: { p_token: string }; Returns: string }
      can_edit_roadmap: { Args: { p_roadmap_id: string }; Returns: boolean }
      can_read_roadmap: { Args: { p_roadmap_id: string }; Returns: boolean }
      clone_public_roadmap: { Args: { p_share_slug: string }; Returns: string }
      is_roadmap_member: { Args: { p_roadmap_id: string }; Returns: boolean }
      is_roadmap_owner: { Args: { p_roadmap_id: string }; Returns: boolean }
      save_roadmap_canvas: {
        Args: {
          p_canvas_data: Json
          p_expected_updated_at?: string
          p_roadmap_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
