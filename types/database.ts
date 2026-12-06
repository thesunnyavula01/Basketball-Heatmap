
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  "public": {
          Tables: {
            "free_throws": {
                  Row: {
                    "created_at": string,"created_by": string | null,"game_id": string,"id": string,"made": boolean,"period": number,"player_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"game_id": string,"id"?: string,"made": boolean,"period"?: number,"player_id": string,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"game_id"?: string,"id"?: string,"made"?: boolean,"period"?: number,"player_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "free_throws_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "free_throws_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "free_throws_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"games": {
                  Row: {
                    "created_at": string,"game_date": string,"home_away": Database["public"]['Enums']["home_away"],"id": string,"location": string | null,"opp_score": number | null,"opponent": string,"season_id": string,"status": Database["public"]['Enums']["game_status"],"team_id": string,"team_score": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"game_date": string,"home_away"?: Database["public"]['Enums']["home_away"],"id"?: string,"location"?: string | null,"opp_score"?: number | null,"opponent": string,"season_id": string,"status"?: Database["public"]['Enums']["game_status"],"team_id": string,"team_score"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"game_date"?: string,"home_away"?: Database["public"]['Enums']["home_away"],"id"?: string,"location"?: string | null,"opp_score"?: number | null,"opponent"?: string,"season_id"?: string,"status"?: Database["public"]['Enums']["game_status"],"team_id"?: string,"team_score"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "games_season_id_fkey"
      columns: ["season_id"]
isOneToOne: false
      referencedRelation: "seasons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"players": {
                  Row: {
                    "active": boolean,"created_at": string,"first_name": string,"grade": number | null,"height_inches": number | null,"id": string,"jersey_number": number | null,"last_name": string,"position": string | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"first_name": string,"grade"?: number | null,"height_inches"?: number | null,"id"?: string,"jersey_number"?: number | null,"last_name": string,"position"?: string | null,"team_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"first_name"?: string,"grade"?: number | null,"height_inches"?: number | null,"id"?: string,"jersey_number"?: number | null,"last_name"?: string,"position"?: string | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "players_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"seasons": {
                  Row: {
                    "created_at": string,"id": string,"is_current": boolean,"label": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_current"?: boolean,"label": string,"team_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_current"?: boolean,"label"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seasons_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"shots": {
                  Row: {
                    "created_at": string,"created_by": string | null,"game_id": string,"id": string,"is_three": boolean,"made": boolean,"period": number,"player_id": string,"team_id": string,"x_ft": number,"y_ft": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"game_id": string,"id"?: string,"is_three"?: boolean,"made": boolean,"period"?: number,"player_id": string,"team_id": string,"x_ft": number,"y_ft": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"game_id"?: string,"id"?: string,"is_three"?: boolean,"made"?: boolean,"period"?: number,"player_id"?: string,"team_id"?: string,"x_ft"?: number,"y_ft"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "shots_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shots_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shots_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_invites": {
                  Row: {
                    "code": string | null,"team_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string | null,"team_id": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string | null,"team_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_invites_team_id_fkey"
      columns: ["team_id"]
isOneToOne: true
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_members": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["member_role"],"team_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"team_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"team_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_members_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "created_at": string,"id": string,"logo_url": string | null,"mascot": string | null,"name": string,"primary_color": string,"school": string | null,"secondary_color": string,"share_code": string,"three_point_rule": Database["public"]['Enums']["three_point_rule"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"logo_url"?: string | null,"mascot"?: string | null,"name": string,"primary_color"?: string,"school"?: string | null,"secondary_color"?: string,"share_code"?: string,"three_point_rule"?: Database["public"]['Enums']["three_point_rule"]
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"logo_url"?: string | null,"mascot"?: string | null,"name"?: string,"primary_color"?: string,"school"?: string | null,"secondary_color"?: string,"share_code"?: string,"three_point_rule"?: Database["public"]['Enums']["three_point_rule"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "player_game_stats": {
                  Row: {
                    "fg3a": number | null,"fg3m": number | null,"fga": number | null,"fgm": number | null,"fta": number | null,"ftm": number | null,"game_id": string | null,"player_id": string | null,"points": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "create_team":
{ Args: { "p_mascot"?: string,"p_name": string,"p_primary_color"?: string,"p_school"?: string,"p_season_label"?: string,"p_secondary_color"?: string,"p_three_point_rule"?: Database["public"]['Enums']["three_point_rule"] }; Returns: {
              "created_at": string,
"id": string,
"logo_url": string | null,
"mascot": string | null,
"name": string,
"primary_color": string,
"school": string | null,
"secondary_color": string,
"share_code": string,
"three_point_rule": Database["public"]['Enums']["three_point_rule"]
            }
                          SetofOptions: {
        from: "*"
        to: "teams"
        isOneToOne: true
        isSetofReturn: false
      } },
"is_three_pointer":
{ Args: { "rule"?: Database["public"]['Enums']["three_point_rule"],"x": number,"y": number }; Returns: boolean
                           },
"join_team":
{ Args: { "p_code": string }; Returns: string
                           },
"my_owned_team_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_team_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_teammate_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"new_code":
{ Args: { "len"?: number }; Returns: string
                           },
"rotate_share_code":
{ Args: { "p_team": string }; Returns: string
                           },
"set_invite_code":
{ Args: { "p_enabled"?: boolean,"p_team": string }; Returns: string
                           },
"shared_team_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"team_for_invite":
{ Args: { "p_code": string }; Returns: {
              "logo_url": string,"mascot": string,"name": string,"primary_color": string,"school": string,"secondary_color": string,"team_id": string
            }[]
                           },
"team_member_list":
{ Args: { "p_team": string }; Returns: {
              "display_name": string,"email": string,"joined_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
            }[]
                           },
"transfer_ownership":
{ Args: { "p_new_owner": string,"p_team": string }; Returns: undefined
                           }
          }
          Enums: {
            "game_status": "scheduled"|"live"|"final","home_away": "home"|"away"|"neutral","member_role": "owner"|"admin","three_point_rule": "hs"|"college"|"nba"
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
  "public": {
          Enums: {
            "game_status": ["scheduled", "live", "final"],"home_away": ["home", "away", "neutral"],"member_role": ["owner", "admin"],"three_point_rule": ["hs", "college", "nba"]
          }
        }
} as const
