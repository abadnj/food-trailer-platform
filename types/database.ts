export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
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
  public: {
    Tables: {
      activity_logs: {
        Row: {
          activity_type: string
          created_at: string
          description: string
          entity_id: string
          entity_type: string
          id: string
          metadata: Json
          user_id: string | null
        }
        Insert: {
          activity_type: string
          created_at?: string
          description: string
          entity_id: string
          entity_type: string
          id?: string
          metadata?: Json
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          description?: string
          entity_id?: string
          entity_type?: string
          id?: string
          metadata?: Json
          user_id?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          new_values: Json | null
          previous_values: Json | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          previous_values?: Json | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          previous_values?: Json | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      customer_addresses: {
        Row: {
          address_line_1: string
          address_line_2: string | null
          address_type: string
          city: string | null
          country: string | null
          created_at: string
          customer_id: string
          id: string
          is_primary: boolean
          label: string | null
          latitude: number | null
          longitude: number | null
          postal_code: string | null
          state: string | null
          updated_at: string
        }
        Insert: {
          address_line_1: string
          address_line_2?: string | null
          address_type?: string
          city?: string | null
          country?: string | null
          created_at?: string
          customer_id: string
          id?: string
          is_primary?: boolean
          label?: string | null
          latitude?: number | null
          longitude?: number | null
          postal_code?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          address_line_1?: string
          address_line_2?: string | null
          address_type?: string
          city?: string | null
          country?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          is_primary?: boolean
          label?: string | null
          latitude?: number | null
          longitude?: number | null
          postal_code?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_addresses_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_contacts: {
        Row: {
          created_at: string
          customer_id: string
          email: string | null
          first_name: string
          id: string
          is_primary: boolean
          last_name: string | null
          notes: string | null
          phone: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          email?: string | null
          first_name: string
          id?: string
          is_primary?: boolean
          last_name?: string | null
          notes?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          email?: string | null
          first_name?: string
          id?: string
          is_primary?: boolean
          last_name?: string | null
          notes?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_contacts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          auth_user_id: string | null
          company_name: string | null
          created_at: string
          created_by: string | null
          customer_type: Database["public"]["Enums"]["customer_type"]
          deleted_at: string | null
          email: string | null
          first_name: string | null
          id: string
          internal_notes: string | null
          last_name: string | null
          last_sync_error: string | null
          last_synced_at: string | null
          lead_source: Database["public"]["Enums"]["lead_source"] | null
          meta_lead_id: string | null
          metadata: Json
          normalized_email: string | null
          normalized_phone: string | null
          phone: string | null
          preferred_contact_method: string | null
          preferred_language: string | null
          quo_contact_id: string | null
          secondary_phone: string | null
          source: string | null
          status: Database["public"]["Enums"]["customer_status"]
          stripe_customer_id: string | null
          sync_status: Database["public"]["Enums"]["sync_status"]
          updated_at: string
          updated_by: string | null
          zoho_account_id: string | null
          zoho_books_customer_id: string | null
          zoho_contact_id: string | null
        }
        Insert: {
          auth_user_id?: string | null
          company_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: Database["public"]["Enums"]["customer_type"]
          deleted_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          internal_notes?: string | null
          last_name?: string | null
          last_sync_error?: string | null
          last_synced_at?: string | null
          lead_source?: Database["public"]["Enums"]["lead_source"] | null
          meta_lead_id?: string | null
          metadata?: Json
          normalized_email?: string | null
          normalized_phone?: string | null
          phone?: string | null
          preferred_contact_method?: string | null
          preferred_language?: string | null
          quo_contact_id?: string | null
          secondary_phone?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["customer_status"]
          stripe_customer_id?: string | null
          sync_status?: Database["public"]["Enums"]["sync_status"]
          updated_at?: string
          updated_by?: string | null
          zoho_account_id?: string | null
          zoho_books_customer_id?: string | null
          zoho_contact_id?: string | null
        }
        Update: {
          auth_user_id?: string | null
          company_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: Database["public"]["Enums"]["customer_type"]
          deleted_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          internal_notes?: string | null
          last_name?: string | null
          last_sync_error?: string | null
          last_synced_at?: string | null
          lead_source?: Database["public"]["Enums"]["lead_source"] | null
          meta_lead_id?: string | null
          metadata?: Json
          normalized_email?: string | null
          normalized_phone?: string | null
          phone?: string | null
          preferred_contact_method?: string | null
          preferred_language?: string | null
          quo_contact_id?: string | null
          secondary_phone?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["customer_status"]
          stripe_customer_id?: string | null
          sync_status?: Database["public"]["Enums"]["sync_status"]
          updated_at?: string
          updated_by?: string | null
          zoho_account_id?: string | null
          zoho_books_customer_id?: string | null
          zoho_contact_id?: string | null
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          created_at: string
          flat_fee: number
          id: string
          is_active: boolean
          location_id: string
          minimum_fee: number
          name: string
          per_mile_fee: number
          radius_from: number
          radius_to: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          flat_fee?: number
          id?: string
          is_active?: boolean
          location_id: string
          minimum_fee?: number
          name: string
          per_mile_fee?: number
          radius_from?: number
          radius_to: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          flat_fee?: number
          id?: string
          is_active?: boolean
          location_id?: string
          minimum_fee?: number
          name?: string
          per_mile_fee?: number
          radius_from?: number
          radius_to?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_zones_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_types: {
        Row: {
          calculation_type: string
          code: string
          created_at: string
          default_amount: number
          description: string | null
          id: string
          is_active: boolean
          is_taxable: boolean
          name: string
          updated_at: string
        }
        Insert: {
          calculation_type?: string
          code: string
          created_at?: string
          default_amount?: number
          description?: string | null
          id?: string
          is_active?: boolean
          is_taxable?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          calculation_type?: string
          code?: string
          created_at?: string
          default_amount?: number
          description?: string | null
          id?: string
          is_active?: boolean
          is_taxable?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      integration_connections: {
        Row: {
          account_reference: string | null
          configuration: Json
          connected_at: string | null
          created_at: string
          disconnected_at: string | null
          id: string
          last_health_check_at: string | null
          provider: Database["public"]["Enums"]["integration_provider"]
          status: Database["public"]["Enums"]["integration_status"]
          updated_at: string
        }
        Insert: {
          account_reference?: string | null
          configuration?: Json
          connected_at?: string | null
          created_at?: string
          disconnected_at?: string | null
          id?: string
          last_health_check_at?: string | null
          provider: Database["public"]["Enums"]["integration_provider"]
          status?: Database["public"]["Enums"]["integration_status"]
          updated_at?: string
        }
        Update: {
          account_reference?: string | null
          configuration?: Json
          connected_at?: string | null
          created_at?: string
          disconnected_at?: string | null
          id?: string
          last_health_check_at?: string | null
          provider?: Database["public"]["Enums"]["integration_provider"]
          status?: Database["public"]["Enums"]["integration_status"]
          updated_at?: string
        }
        Relationships: []
      }
      integration_events: {
        Row: {
          attempt_count: number
          created_at: string
          destination: Database["public"]["Enums"]["integration_provider"]
          entity_id: string
          entity_type: string
          error_message: string | null
          event_type: string
          external_id: string | null
          id: string
          last_attempt_at: string | null
          next_attempt_at: string | null
          payload: Json
          status: Database["public"]["Enums"]["integration_event_status"]
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          created_at?: string
          destination: Database["public"]["Enums"]["integration_provider"]
          entity_id: string
          entity_type: string
          error_message?: string | null
          event_type: string
          external_id?: string | null
          id?: string
          last_attempt_at?: string | null
          next_attempt_at?: string | null
          payload?: Json
          status?: Database["public"]["Enums"]["integration_event_status"]
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          destination?: Database["public"]["Enums"]["integration_provider"]
          entity_id?: string
          entity_type?: string
          error_message?: string | null
          event_type?: string
          external_id?: string | null
          id?: string
          last_attempt_at?: string | null
          next_attempt_at?: string | null
          payload?: Json
          status?: Database["public"]["Enums"]["integration_event_status"]
          updated_at?: string
        }
        Relationships: []
      }
      lead_activities: {
        Row: {
          activity_type: Database["public"]["Enums"]["lead_activity_type"]
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          notes: string | null
        }
        Insert: {
          activity_type: Database["public"]["Enums"]["lead_activity_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          notes?: string | null
        }
        Update: {
          activity_type?: Database["public"]["Enums"]["lead_activity_type"]
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          campaign: string | null
          company_name: string | null
          content: string | null
          created_at: string
          customer_id: string | null
          email: string | null
          first_name: string | null
          id: string
          landing_page: string | null
          last_name: string | null
          last_sync_error: string | null
          last_synced_at: string | null
          lead_source: Database["public"]["Enums"]["lead_source"]
          lead_type: Database["public"]["Enums"]["lead_type"]
          medium: string | null
          message: string | null
          meta_lead_id: string | null
          metadata: Json
          normalized_email: string | null
          normalized_phone: string | null
          phone: string | null
          referral_url: string | null
          status: Database["public"]["Enums"]["lead_status"]
          sync_status: Database["public"]["Enums"]["sync_status"]
          term: string | null
          updated_at: string
          zoho_lead_id: string | null
        }
        Insert: {
          assigned_to?: string | null
          campaign?: string | null
          company_name?: string | null
          content?: string | null
          created_at?: string
          customer_id?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          landing_page?: string | null
          last_name?: string | null
          last_sync_error?: string | null
          last_synced_at?: string | null
          lead_source?: Database["public"]["Enums"]["lead_source"]
          lead_type?: Database["public"]["Enums"]["lead_type"]
          medium?: string | null
          message?: string | null
          meta_lead_id?: string | null
          metadata?: Json
          normalized_email?: string | null
          normalized_phone?: string | null
          phone?: string | null
          referral_url?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          sync_status?: Database["public"]["Enums"]["sync_status"]
          term?: string | null
          updated_at?: string
          zoho_lead_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          campaign?: string | null
          company_name?: string | null
          content?: string | null
          created_at?: string
          customer_id?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          landing_page?: string | null
          last_name?: string | null
          last_sync_error?: string | null
          last_synced_at?: string | null
          lead_source?: Database["public"]["Enums"]["lead_source"]
          lead_type?: Database["public"]["Enums"]["lead_type"]
          medium?: string | null
          message?: string | null
          meta_lead_id?: string | null
          metadata?: Json
          normalized_email?: string | null
          normalized_phone?: string | null
          phone?: string | null
          referral_url?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          sync_status?: Database["public"]["Enums"]["sync_status"]
          term?: string | null
          updated_at?: string
          zoho_lead_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          code: string
          country: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          latitude: number | null
          longitude: number | null
          name: string
          phone: string | null
          postal_code: string | null
          state: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          code: string
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          code?: string
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      mileage_rates: {
        Row: {
          created_at: string
          effective_from: string
          effective_to: string | null
          id: string
          is_active: boolean
          location_id: string | null
          minimum_charge: number
          rate_per_mile: number
          trailer_category_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          effective_from: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          location_id?: string | null
          minimum_charge?: number
          rate_per_mile: number
          trailer_category_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          location_id?: string | null
          minimum_charge?: number
          rate_per_mile?: number
          trailer_category_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mileage_rates_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mileage_rates_trailer_category_id_fkey"
            columns: ["trailer_category_id"]
            isOneToOne: false
            referencedRelation: "trailer_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      pricing_rules: {
        Row: {
          adjustment_type: Database["public"]["Enums"]["pricing_adjustment_type"]
          adjustment_value: number
          created_at: string
          day_of_week: number[] | null
          end_date: string | null
          id: string
          is_active: boolean
          location_id: string | null
          maximum_days: number | null
          minimum_days: number | null
          name: string
          priority: number
          rule_type: Database["public"]["Enums"]["pricing_rule_type"]
          stackable: boolean
          start_date: string | null
          trailer_category_id: string | null
          trailer_id: string | null
          updated_at: string
        }
        Insert: {
          adjustment_type: Database["public"]["Enums"]["pricing_adjustment_type"]
          adjustment_value: number
          created_at?: string
          day_of_week?: number[] | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          location_id?: string | null
          maximum_days?: number | null
          minimum_days?: number | null
          name: string
          priority?: number
          rule_type: Database["public"]["Enums"]["pricing_rule_type"]
          stackable?: boolean
          start_date?: string | null
          trailer_category_id?: string | null
          trailer_id?: string | null
          updated_at?: string
        }
        Update: {
          adjustment_type?: Database["public"]["Enums"]["pricing_adjustment_type"]
          adjustment_value?: number
          created_at?: string
          day_of_week?: number[] | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          location_id?: string | null
          maximum_days?: number | null
          minimum_days?: number | null
          name?: string
          priority?: number
          rule_type?: Database["public"]["Enums"]["pricing_rule_type"]
          stackable?: boolean
          start_date?: string | null
          trailer_category_id?: string | null
          trailer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rules_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_trailer_category_id_fkey"
            columns: ["trailer_category_id"]
            isOneToOne: false
            referencedRelation: "trailer_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          last_login_at: string | null
          last_name: string | null
          phone: string | null
          status: string
          timezone: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id: string
          last_login_at?: string | null
          last_name?: string | null
          phone?: string | null
          status?: string
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_login_at?: string | null
          last_name?: string | null
          phone?: string | null
          status?: string
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      quote_items: {
        Row: {
          created_at: string
          description: string
          discount: number
          id: string
          item_type: string
          quantity: number
          quote_id: string
          sort_order: number
          tax: number
          total: number
          trailer_id: string | null
          unit_price: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description: string
          discount?: number
          id?: string
          item_type?: string
          quantity?: number
          quote_id: string
          sort_order?: number
          tax?: number
          total?: number
          trailer_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          discount?: number
          id?: string
          item_type?: string
          quantity?: number
          quote_id?: string
          sort_order?: number
          tax?: number
          total?: number
          trailer_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_message: string | null
          deposit_amount: number
          discount_total: number
          expires_at: string | null
          fees_total: number
          id: string
          internal_notes: string | null
          lead_id: string | null
          location_id: string
          metadata: Json
          quote_number: string
          quote_type: Database["public"]["Enums"]["quote_type"]
          rejected_at: string | null
          requested_end_date: string | null
          requested_start_date: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["quote_status"]
          subtotal: number
          tax_total: number
          total: number
          trailer_id: string | null
          updated_at: string
          viewed_at: string | null
          zoho_deal_id: string | null
          zoho_estimate_id: string | null
          zoho_quote_id: string | null
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_message?: string | null
          deposit_amount?: number
          discount_total?: number
          expires_at?: string | null
          fees_total?: number
          id?: string
          internal_notes?: string | null
          lead_id?: string | null
          location_id: string
          metadata?: Json
          quote_number?: string
          quote_type?: Database["public"]["Enums"]["quote_type"]
          rejected_at?: string | null
          requested_end_date?: string | null
          requested_start_date?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          subtotal?: number
          tax_total?: number
          total?: number
          trailer_id?: string | null
          updated_at?: string
          viewed_at?: string | null
          zoho_deal_id?: string | null
          zoho_estimate_id?: string | null
          zoho_quote_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_message?: string | null
          deposit_amount?: number
          discount_total?: number
          expires_at?: string | null
          fees_total?: number
          id?: string
          internal_notes?: string | null
          lead_id?: string | null
          location_id?: string
          metadata?: Json
          quote_number?: string
          quote_type?: Database["public"]["Enums"]["quote_type"]
          rejected_at?: string | null
          requested_end_date?: string | null
          requested_start_date?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          subtotal?: number
          tax_total?: number
          total?: number
          trailer_id?: string | null
          updated_at?: string
          viewed_at?: string | null
          zoho_deal_id?: string | null
          zoho_estimate_id?: string | null
          zoho_quote_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          permission_id: string
          role_id: string
        }
        Insert: {
          created_at?: string
          permission_id: string
          role_id: string
        }
        Update: {
          created_at?: string
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      trailer_availability_blocks: {
        Row: {
          block_type: Database["public"]["Enums"]["availability_block_type"]
          created_at: string
          created_by: string | null
          end_at: string
          id: string
          reason: string | null
          related_entity_id: string | null
          related_entity_type: string | null
          start_at: string
          status: Database["public"]["Enums"]["availability_block_status"]
          trailer_id: string
          updated_at: string
        }
        Insert: {
          block_type: Database["public"]["Enums"]["availability_block_type"]
          created_at?: string
          created_by?: string | null
          end_at: string
          id?: string
          reason?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          start_at: string
          status?: Database["public"]["Enums"]["availability_block_status"]
          trailer_id: string
          updated_at?: string
        }
        Update: {
          block_type?: Database["public"]["Enums"]["availability_block_type"]
          created_at?: string
          created_by?: string | null
          end_at?: string
          id?: string
          reason?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          start_at?: string
          status?: Database["public"]["Enums"]["availability_block_status"]
          trailer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trailer_availability_blocks_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      trailer_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      trailer_equipment: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          manufacturer: string | null
          model: string | null
          name: string
          notes: string | null
          quantity: number
          serial_number: string | null
          trailer_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          manufacturer?: string | null
          model?: string | null
          name: string
          notes?: string | null
          quantity?: number
          serial_number?: string | null
          trailer_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          manufacturer?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          quantity?: number
          serial_number?: string | null
          trailer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trailer_equipment_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      trailer_feature_assignments: {
        Row: {
          created_at: string
          feature_id: string
          notes: string | null
          trailer_id: string
          value: string | null
        }
        Insert: {
          created_at?: string
          feature_id: string
          notes?: string | null
          trailer_id: string
          value?: string | null
        }
        Update: {
          created_at?: string
          feature_id?: string
          notes?: string | null
          trailer_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trailer_feature_assignments_feature_id_fkey"
            columns: ["feature_id"]
            isOneToOne: false
            referencedRelation: "trailer_features"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trailer_feature_assignments_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      trailer_features: {
        Row: {
          category: string
          created_at: string
          description: string | null
          icon_name: string | null
          id: string
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          icon_name?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          icon_name?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      trailer_photos: {
        Row: {
          alt_text: string | null
          caption: string | null
          created_at: string
          id: string
          is_primary: boolean
          photo_type: string
          sort_order: number
          storage_path: string
          trailer_id: string
          updated_at: string
          website_visible: boolean
        }
        Insert: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          photo_type?: string
          sort_order?: number
          storage_path: string
          trailer_id: string
          updated_at?: string
          website_visible?: boolean
        }
        Update: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          photo_type?: string
          sort_order?: number
          storage_path?: string
          trailer_id?: string
          updated_at?: string
          website_visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "trailer_photos_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      trailers: {
        Row: {
          axle_count: number | null
          cleaning_fee: number | null
          cost_basis: number | null
          created_at: string
          created_by: string | null
          current_location_id: string | null
          daily_rate: number | null
          deleted_at: string | null
          description: string | null
          electrical_requirements: string | null
          electrical_service: string | null
          empty_weight: number | null
          featured: boolean
          generator_required: boolean
          gvwr: number | null
          height: number | null
          hitch_type: string | null
          id: string
          last_sync_error: string | null
          last_synced_at: string | null
          length: number | null
          location_id: string
          manufacturer: string | null
          metadata: Json
          mileage_rate: number | null
          minimum_rental_days: number
          model: string | null
          model_year: number | null
          monthly_rate: number | null
          name: string
          next_inspection_date: string | null
          next_service_date: string | null
          propane_configuration: string | null
          rental_enabled: boolean
          replacement_value: number | null
          sale_enabled: boolean
          sale_price: number | null
          security_deposit: number | null
          serial_number: string | null
          short_description: string | null
          slug: string
          status: Database["public"]["Enums"]["trailer_status"]
          sync_status: Database["public"]["Enums"]["sync_status"]
          trailer_category_id: string | null
          unit_number: string
          updated_at: string
          updated_by: string | null
          vin: string | null
          wastewater_capacity: number | null
          water_capacity: number | null
          website_visible: boolean
          weekly_rate: number | null
          width: number | null
          zoho_creator_id: string | null
          zoho_product_id: string | null
        }
        Insert: {
          axle_count?: number | null
          cleaning_fee?: number | null
          cost_basis?: number | null
          created_at?: string
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          deleted_at?: string | null
          description?: string | null
          electrical_requirements?: string | null
          electrical_service?: string | null
          empty_weight?: number | null
          featured?: boolean
          generator_required?: boolean
          gvwr?: number | null
          height?: number | null
          hitch_type?: string | null
          id?: string
          last_sync_error?: string | null
          last_synced_at?: string | null
          length?: number | null
          location_id: string
          manufacturer?: string | null
          metadata?: Json
          mileage_rate?: number | null
          minimum_rental_days?: number
          model?: string | null
          model_year?: number | null
          monthly_rate?: number | null
          name: string
          next_inspection_date?: string | null
          next_service_date?: string | null
          propane_configuration?: string | null
          rental_enabled?: boolean
          replacement_value?: number | null
          sale_enabled?: boolean
          sale_price?: number | null
          security_deposit?: number | null
          serial_number?: string | null
          short_description?: string | null
          slug: string
          status?: Database["public"]["Enums"]["trailer_status"]
          sync_status?: Database["public"]["Enums"]["sync_status"]
          trailer_category_id?: string | null
          unit_number: string
          updated_at?: string
          updated_by?: string | null
          vin?: string | null
          wastewater_capacity?: number | null
          water_capacity?: number | null
          website_visible?: boolean
          weekly_rate?: number | null
          width?: number | null
          zoho_creator_id?: string | null
          zoho_product_id?: string | null
        }
        Update: {
          axle_count?: number | null
          cleaning_fee?: number | null
          cost_basis?: number | null
          created_at?: string
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          deleted_at?: string | null
          description?: string | null
          electrical_requirements?: string | null
          electrical_service?: string | null
          empty_weight?: number | null
          featured?: boolean
          generator_required?: boolean
          gvwr?: number | null
          height?: number | null
          hitch_type?: string | null
          id?: string
          last_sync_error?: string | null
          last_synced_at?: string | null
          length?: number | null
          location_id?: string
          manufacturer?: string | null
          metadata?: Json
          mileage_rate?: number | null
          minimum_rental_days?: number
          model?: string | null
          model_year?: number | null
          monthly_rate?: number | null
          name?: string
          next_inspection_date?: string | null
          next_service_date?: string | null
          propane_configuration?: string | null
          rental_enabled?: boolean
          replacement_value?: number | null
          sale_enabled?: boolean
          sale_price?: number | null
          security_deposit?: number | null
          serial_number?: string | null
          short_description?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["trailer_status"]
          sync_status?: Database["public"]["Enums"]["sync_status"]
          trailer_category_id?: string | null
          unit_number?: string
          updated_at?: string
          updated_by?: string | null
          vin?: string | null
          wastewater_capacity?: number | null
          water_capacity?: number | null
          website_visible?: boolean
          weekly_rate?: number | null
          width?: number | null
          zoho_creator_id?: string | null
          zoho_product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trailers_current_location_id_fkey"
            columns: ["current_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trailers_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trailers_trailer_category_id_fkey"
            columns: ["trailer_category_id"]
            isOneToOne: false
            referencedRelation: "trailer_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          location_id: string | null
          role_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          location_id?: string | null
          role_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string | null
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          error_message: string | null
          event_type: string
          external_event_id: string | null
          id: string
          payload: Json
          processed_at: string | null
          processing_status: Database["public"]["Enums"]["integration_event_status"]
          provider: Database["public"]["Enums"]["integration_provider"]
          received_at: string
          retry_count: number
          signature_valid: boolean | null
        }
        Insert: {
          error_message?: string | null
          event_type: string
          external_event_id?: string | null
          id?: string
          payload?: Json
          processed_at?: string | null
          processing_status?: Database["public"]["Enums"]["integration_event_status"]
          provider: Database["public"]["Enums"]["integration_provider"]
          received_at?: string
          retry_count?: number
          signature_valid?: boolean | null
        }
        Update: {
          error_message?: string | null
          event_type?: string
          external_event_id?: string | null
          id?: string
          payload?: Json
          processed_at?: string | null
          processing_status?: Database["public"]["Enums"]["integration_event_status"]
          provider?: Database["public"]["Enums"]["integration_provider"]
          received_at?: string
          retry_count?: number
          signature_valid?: boolean | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      convert_lead_to_customer: {
        Args: {
          p_actor?: string
          p_lead_id: string
          p_target_customer_id?: string
        }
        Returns: {
          customer_id: string
          reused_existing: boolean
        }[]
      }
      filter_available_trailers: {
        Args: {
          p_requested_end: string
          p_requested_start: string
          p_trailer_ids: string[]
        }
        Returns: string[]
      }
      generate_quote_number: { Args: never; Returns: string }
      get_my_permissions: { Args: never; Returns: string[] }
      has_permission: { Args: { permission_code: string }; Returns: boolean }
      is_admin_user: { Args: never; Returns: boolean }
      is_trailer_available: {
        Args: {
          p_requested_end: string
          p_requested_start: string
          p_trailer_id: string
        }
        Returns: boolean
      }
      normalize_email: { Args: { email: string }; Returns: string }
      normalize_phone: { Args: { phone: string }; Returns: string }
      user_role_names: { Args: never; Returns: string[] }
    }
    Enums: {
      availability_block_status: "active" | "cancelled" | "expired"
      availability_block_type:
        | "reservation"
        | "confirmed_rental"
        | "maintenance"
        | "inspection"
        | "cleaning"
        | "transportation"
        | "internal_hold"
        | "owner_hold"
        | "unavailable"
      customer_status: "lead" | "active" | "inactive" | "blocked" | "archived"
      customer_type: "individual" | "business"
      integration_event_status:
        | "pending"
        | "processing"
        | "successful"
        | "failed"
        | "retrying"
        | "dead_letter"
      integration_provider:
        | "zoho_crm"
        | "zoho_books"
        | "zoho_creator"
        | "zoho_flow"
        | "zoho_sign"
        | "stripe"
        | "meta"
        | "quo"
      integration_status: "not_connected" | "connected" | "degraded" | "error"
      lead_activity_type:
        | "call"
        | "sms"
        | "email"
        | "note"
        | "follow_up"
        | "status_change"
      lead_source:
        | "website"
        | "facebook"
        | "instagram"
        | "phone"
        | "sms"
        | "referral"
        | "organic"
        | "paid_search"
        | "direct"
        | "walk_in"
        | "other"
      lead_status:
        | "new"
        | "contacted"
        | "qualified"
        | "unqualified"
        | "converted"
        | "lost"
      lead_type: "rental" | "trailer_sale" | "custom_build" | "general"
      pricing_adjustment_type: "fixed_amount" | "percentage" | "rate_override"
      pricing_rule_type:
        | "seasonal"
        | "weekend"
        | "holiday"
        | "promotion"
        | "long_term_discount"
        | "custom"
      quote_status:
        | "draft"
        | "requested"
        | "preparing"
        | "sent"
        | "viewed"
        | "accepted"
        | "rejected"
        | "expired"
        | "converted"
      quote_type: "rental" | "sale" | "custom_build" | "general"
      sync_status: "not_synced" | "pending" | "synced" | "error"
      trailer_status:
        | "available"
        | "hold"
        | "reserved"
        | "rented"
        | "maintenance"
        | "inspection"
        | "cleaning"
        | "transport"
        | "for_sale"
        | "sold"
        | "inactive"
        | "retired"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      availability_block_status: ["active", "cancelled", "expired"],
      availability_block_type: [
        "reservation",
        "confirmed_rental",
        "maintenance",
        "inspection",
        "cleaning",
        "transportation",
        "internal_hold",
        "owner_hold",
        "unavailable",
      ],
      customer_status: ["lead", "active", "inactive", "blocked", "archived"],
      customer_type: ["individual", "business"],
      integration_event_status: [
        "pending",
        "processing",
        "successful",
        "failed",
        "retrying",
        "dead_letter",
      ],
      integration_provider: [
        "zoho_crm",
        "zoho_books",
        "zoho_creator",
        "zoho_flow",
        "zoho_sign",
        "stripe",
        "meta",
        "quo",
      ],
      integration_status: ["not_connected", "connected", "degraded", "error"],
      lead_activity_type: [
        "call",
        "sms",
        "email",
        "note",
        "follow_up",
        "status_change",
      ],
      lead_source: [
        "website",
        "facebook",
        "instagram",
        "phone",
        "sms",
        "referral",
        "organic",
        "paid_search",
        "direct",
        "walk_in",
        "other",
      ],
      lead_status: [
        "new",
        "contacted",
        "qualified",
        "unqualified",
        "converted",
        "lost",
      ],
      lead_type: ["rental", "trailer_sale", "custom_build", "general"],
      pricing_adjustment_type: ["fixed_amount", "percentage", "rate_override"],
      pricing_rule_type: [
        "seasonal",
        "weekend",
        "holiday",
        "promotion",
        "long_term_discount",
        "custom",
      ],
      quote_status: [
        "draft",
        "requested",
        "preparing",
        "sent",
        "viewed",
        "accepted",
        "rejected",
        "expired",
        "converted",
      ],
      quote_type: ["rental", "sale", "custom_build", "general"],
      sync_status: ["not_synced", "pending", "synced", "error"],
      trailer_status: [
        "available",
        "hold",
        "reserved",
        "rented",
        "maintenance",
        "inspection",
        "cleaning",
        "transport",
        "for_sale",
        "sold",
        "inactive",
        "retired",
      ],
    },
  },
} as const

