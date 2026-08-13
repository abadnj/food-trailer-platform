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
      customer_documents: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          document_type: Database["public"]["Enums"]["customer_document_type"]
          expiration_date: string | null
          file_size: number
          id: string
          issue_date: string | null
          metadata: Json
          mime_type: string
          original_filename: string | null
          rejection_reason: string | null
          rental_id: string | null
          replaced_document_id: string | null
          reservation_id: string | null
          status: Database["public"]["Enums"]["customer_document_status"]
          storage_bucket: string
          storage_path: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["document_verification_status"]
          verified_at: string | null
          verified_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          document_type: Database["public"]["Enums"]["customer_document_type"]
          expiration_date?: string | null
          file_size: number
          id?: string
          issue_date?: string | null
          metadata?: Json
          mime_type: string
          original_filename?: string | null
          rejection_reason?: string | null
          rental_id?: string | null
          replaced_document_id?: string | null
          reservation_id?: string | null
          status?: Database["public"]["Enums"]["customer_document_status"]
          storage_bucket?: string
          storage_path: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["document_verification_status"]
          verified_at?: string | null
          verified_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          document_type?: Database["public"]["Enums"]["customer_document_type"]
          expiration_date?: string | null
          file_size?: number
          id?: string
          issue_date?: string | null
          metadata?: Json
          mime_type?: string
          original_filename?: string | null
          rejection_reason?: string | null
          rental_id?: string | null
          replaced_document_id?: string | null
          reservation_id?: string | null
          status?: Database["public"]["Enums"]["customer_document_status"]
          storage_bucket?: string
          storage_path?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["document_verification_status"]
          verified_at?: string | null
          verified_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_documents_rental_id_fkey"
            columns: ["rental_id"]
            isOneToOne: false
            referencedRelation: "rentals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_documents_replaced_document_id_fkey"
            columns: ["replaced_document_id"]
            isOneToOne: false
            referencedRelation: "customer_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_documents_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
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
      rental_items: {
        Row: {
          created_at: string
          description: string
          discount_amount: number
          fee_type_id: string | null
          id: string
          item_type: Database["public"]["Enums"]["rental_item_type"]
          metadata: Json
          quantity: number
          rental_id: string
          sort_order: number
          tax_amount: number
          total: number
          trailer_equipment_id: string | null
          unit_price: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description: string
          discount_amount?: number
          fee_type_id?: string | null
          id?: string
          item_type: Database["public"]["Enums"]["rental_item_type"]
          metadata?: Json
          quantity?: number
          rental_id: string
          sort_order?: number
          tax_amount?: number
          total?: number
          trailer_equipment_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          discount_amount?: number
          fee_type_id?: string | null
          id?: string
          item_type?: Database["public"]["Enums"]["rental_item_type"]
          metadata?: Json
          quantity?: number
          rental_id?: string
          sort_order?: number
          tax_amount?: number
          total?: number
          trailer_equipment_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_items_fee_type_id_fkey"
            columns: ["fee_type_id"]
            isOneToOne: false
            referencedRelation: "fee_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_items_rental_id_fkey"
            columns: ["rental_id"]
            isOneToOne: false
            referencedRelation: "rentals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_items_trailer_equipment_id_fkey"
            columns: ["trailer_equipment_id"]
            isOneToOne: false
            referencedRelation: "trailer_equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          metadata: Json
          new_status: Database["public"]["Enums"]["rental_status"]
          previous_status: Database["public"]["Enums"]["rental_status"] | null
          reason: string | null
          rental_id: string
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          new_status: Database["public"]["Enums"]["rental_status"]
          previous_status?: Database["public"]["Enums"]["rental_status"] | null
          reason?: string | null
          rental_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          new_status?: Database["public"]["Enums"]["rental_status"]
          previous_status?: Database["public"]["Enums"]["rental_status"] | null
          reason?: string | null
          rental_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_status_history_rental_id_fkey"
            columns: ["rental_id"]
            isOneToOne: false
            referencedRelation: "rentals"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_transitions: {
        Row: {
          from_status: Database["public"]["Enums"]["rental_status"]
          requires_reason: boolean
          to_status: Database["public"]["Enums"]["rental_status"]
        }
        Insert: {
          from_status: Database["public"]["Enums"]["rental_status"]
          requires_reason?: boolean
          to_status: Database["public"]["Enums"]["rental_status"]
        }
        Update: {
          from_status?: Database["public"]["Enums"]["rental_status"]
          requires_reason?: boolean
          to_status?: Database["public"]["Enums"]["rental_status"]
        }
        Relationships: []
      }
      rentals: {
        Row: {
          actual_end_at: string | null
          approval_status: Database["public"]["Enums"]["approval_status"]
          balance_due: number
          contract_status: Database["public"]["Enums"]["contract_status"]
          created_at: string
          created_by: string | null
          currency: string
          customer_id: string
          customer_notes: string | null
          deleted_at: string | null
          delivery_address_id: string | null
          delivery_miles: number | null
          deposit_amount: number
          deposit_status: Database["public"]["Enums"]["deposit_status"]
          discounts_total: number
          document_status: Database["public"]["Enums"]["document_bundle_status"]
          fees_total: number
          id: string
          insurance_status: Database["public"]["Enums"]["document_bundle_status"]
          internal_notes: string | null
          location_id: string
          odometer_in: number | null
          odometer_out: number | null
          outbound_inspection_status: Database["public"]["Enums"]["inspection_status"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pickup_location_id: string | null
          pickup_or_delivery: Database["public"]["Enums"]["fulfillment_method"]
          quote_id: string | null
          rental_number: string
          rental_type: Database["public"]["Enums"]["rental_type"]
          reservation_id: string | null
          return_inspection_status: Database["public"]["Enums"]["inspection_status"]
          scheduled_end_at: string
          start_at: string
          status: Database["public"]["Enums"]["rental_status"]
          subtotal: number
          taxes_total: number
          total_amount: number
          trailer_id: string
          updated_at: string
          updated_by: string | null
          zoho_creator_rental_id: string | null
          zoho_deal_id: string | null
        }
        Insert: {
          actual_end_at?: string | null
          approval_status?: Database["public"]["Enums"]["approval_status"]
          balance_due?: number
          contract_status?: Database["public"]["Enums"]["contract_status"]
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id: string
          customer_notes?: string | null
          deleted_at?: string | null
          delivery_address_id?: string | null
          delivery_miles?: number | null
          deposit_amount?: number
          deposit_status?: Database["public"]["Enums"]["deposit_status"]
          discounts_total?: number
          document_status?: Database["public"]["Enums"]["document_bundle_status"]
          fees_total?: number
          id?: string
          insurance_status?: Database["public"]["Enums"]["document_bundle_status"]
          internal_notes?: string | null
          location_id: string
          odometer_in?: number | null
          odometer_out?: number | null
          outbound_inspection_status?: Database["public"]["Enums"]["inspection_status"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          pickup_location_id?: string | null
          pickup_or_delivery?: Database["public"]["Enums"]["fulfillment_method"]
          quote_id?: string | null
          rental_number?: string
          rental_type?: Database["public"]["Enums"]["rental_type"]
          reservation_id?: string | null
          return_inspection_status?: Database["public"]["Enums"]["inspection_status"]
          scheduled_end_at: string
          start_at: string
          status?: Database["public"]["Enums"]["rental_status"]
          subtotal?: number
          taxes_total?: number
          total_amount?: number
          trailer_id: string
          updated_at?: string
          updated_by?: string | null
          zoho_creator_rental_id?: string | null
          zoho_deal_id?: string | null
        }
        Update: {
          actual_end_at?: string | null
          approval_status?: Database["public"]["Enums"]["approval_status"]
          balance_due?: number
          contract_status?: Database["public"]["Enums"]["contract_status"]
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string
          customer_notes?: string | null
          deleted_at?: string | null
          delivery_address_id?: string | null
          delivery_miles?: number | null
          deposit_amount?: number
          deposit_status?: Database["public"]["Enums"]["deposit_status"]
          discounts_total?: number
          document_status?: Database["public"]["Enums"]["document_bundle_status"]
          fees_total?: number
          id?: string
          insurance_status?: Database["public"]["Enums"]["document_bundle_status"]
          internal_notes?: string | null
          location_id?: string
          odometer_in?: number | null
          odometer_out?: number | null
          outbound_inspection_status?: Database["public"]["Enums"]["inspection_status"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          pickup_location_id?: string | null
          pickup_or_delivery?: Database["public"]["Enums"]["fulfillment_method"]
          quote_id?: string | null
          rental_number?: string
          rental_type?: Database["public"]["Enums"]["rental_type"]
          reservation_id?: string | null
          return_inspection_status?: Database["public"]["Enums"]["inspection_status"]
          scheduled_end_at?: string
          start_at?: string
          status?: Database["public"]["Enums"]["rental_status"]
          subtotal?: number
          taxes_total?: number
          total_amount?: number
          trailer_id?: string
          updated_at?: string
          updated_by?: string | null
          zoho_creator_rental_id?: string | null
          zoho_deal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rentals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_delivery_address_id_fkey"
            columns: ["delivery_address_id"]
            isOneToOne: false
            referencedRelation: "customer_addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_pickup_location_id_fkey"
            columns: ["pickup_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: true
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_trailer_id_fkey"
            columns: ["trailer_id"]
            isOneToOne: false
            referencedRelation: "trailers"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          metadata: Json
          new_status: Database["public"]["Enums"]["reservation_status"]
          previous_status:
            | Database["public"]["Enums"]["reservation_status"]
            | null
          reason: string | null
          reservation_id: string
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          new_status: Database["public"]["Enums"]["reservation_status"]
          previous_status?:
            | Database["public"]["Enums"]["reservation_status"]
            | null
          reason?: string | null
          reservation_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          new_status?: Database["public"]["Enums"]["reservation_status"]
          previous_status?:
            | Database["public"]["Enums"]["reservation_status"]
            | null
          reason?: string | null
          reservation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_status_history_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_transitions: {
        Row: {
          from_status: Database["public"]["Enums"]["reservation_status"]
          requires_reason: boolean
          to_status: Database["public"]["Enums"]["reservation_status"]
        }
        Insert: {
          from_status: Database["public"]["Enums"]["reservation_status"]
          requires_reason?: boolean
          to_status: Database["public"]["Enums"]["reservation_status"]
        }
        Update: {
          from_status?: Database["public"]["Enums"]["reservation_status"]
          requires_reason?: boolean
          to_status?: Database["public"]["Enums"]["reservation_status"]
        }
        Relationships: []
      }
      reservations: {
        Row: {
          approval_status: Database["public"]["Enums"]["approval_status"]
          completed_steps: string[]
          created_at: string
          created_by: string | null
          currency: string
          current_step: string | null
          customer_id: string | null
          customer_notes: string | null
          deleted_at: string | null
          delivery_address_id: string | null
          delivery_miles: number | null
          deposit_required: number
          deposit_status: Database["public"]["Enums"]["deposit_status"]
          discounts_total: number
          end_at: string
          estimated_subtotal: number
          estimated_total: number
          fees_total: number
          hold_expires_at: string | null
          id: string
          internal_notes: string | null
          location_id: string
          pickup_or_delivery: Database["public"]["Enums"]["fulfillment_method"]
          pricing_breakdown: Json
          quote_id: string | null
          reservation_number: string
          reservation_status: Database["public"]["Enums"]["reservation_status"]
          source: Database["public"]["Enums"]["reservation_source"]
          start_at: string
          taxes_total: number
          trailer_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          approval_status?: Database["public"]["Enums"]["approval_status"]
          completed_steps?: string[]
          created_at?: string
          created_by?: string | null
          currency?: string
          current_step?: string | null
          customer_id?: string | null
          customer_notes?: string | null
          deleted_at?: string | null
          delivery_address_id?: string | null
          delivery_miles?: number | null
          deposit_required?: number
          deposit_status?: Database["public"]["Enums"]["deposit_status"]
          discounts_total?: number
          end_at: string
          estimated_subtotal?: number
          estimated_total?: number
          fees_total?: number
          hold_expires_at?: string | null
          id?: string
          internal_notes?: string | null
          location_id: string
          pickup_or_delivery?: Database["public"]["Enums"]["fulfillment_method"]
          pricing_breakdown?: Json
          quote_id?: string | null
          reservation_number?: string
          reservation_status?: Database["public"]["Enums"]["reservation_status"]
          source?: Database["public"]["Enums"]["reservation_source"]
          start_at: string
          taxes_total?: number
          trailer_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approval_status?: Database["public"]["Enums"]["approval_status"]
          completed_steps?: string[]
          created_at?: string
          created_by?: string | null
          currency?: string
          current_step?: string | null
          customer_id?: string | null
          customer_notes?: string | null
          deleted_at?: string | null
          delivery_address_id?: string | null
          delivery_miles?: number | null
          deposit_required?: number
          deposit_status?: Database["public"]["Enums"]["deposit_status"]
          discounts_total?: number
          end_at?: string
          estimated_subtotal?: number
          estimated_total?: number
          fees_total?: number
          hold_expires_at?: string | null
          id?: string
          internal_notes?: string | null
          location_id?: string
          pickup_or_delivery?: Database["public"]["Enums"]["fulfillment_method"]
          pricing_breakdown?: Json
          quote_id?: string | null
          reservation_number?: string
          reservation_status?: Database["public"]["Enums"]["reservation_status"]
          source?: Database["public"]["Enums"]["reservation_source"]
          start_at?: string
          taxes_total?: number
          trailer_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_delivery_address_id_fkey"
            columns: ["delivery_address_id"]
            isOneToOne: false
            referencedRelation: "customer_addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_trailer_id_fkey"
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
      booking_readiness: {
        Args: {
          p_approval_status: Database["public"]["Enums"]["approval_status"]
          p_customer_id: string
          p_deposit_status: Database["public"]["Enums"]["deposit_status"]
          p_start_at?: string
        }
        Returns: Json
      }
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
      convert_reservation_to_rental: {
        Args: { p_actor?: string; p_reservation_id: string }
        Returns: {
          already_converted: boolean
          rental_id: string
          rental_number: string
        }[]
      }
      create_reservation_hold: {
        Args: {
          p_actor?: string
          p_customer_facing?: boolean
          p_customer_id?: string
          p_customer_notes?: string
          p_delivery_address_id?: string
          p_delivery_miles?: number
          p_end_at: string
          p_fulfillment?: Database["public"]["Enums"]["fulfillment_method"]
          p_hold_minutes?: number
          p_quote_id?: string
          p_source?: Database["public"]["Enums"]["reservation_source"]
          p_start_at: string
          p_trailer_id: string
        }
        Returns: {
          block_id: string
          hold_expires_at: string
          reservation_id: string
          reservation_number: string
        }[]
      }
      current_customer_id: { Args: never; Returns: string }
      document_expiry_state: {
        Args: { p_expiration_date: string; p_soon_days?: number }
        Returns: string
      }
      document_readiness_state: {
        Args: {
          p_as_of?: string
          p_customer_id: string
          p_types: Database["public"]["Enums"]["customer_document_type"][]
        }
        Returns: string
      }
      expire_stale_reservations: {
        Args: { p_trailer_id?: string }
        Returns: number
      }
      extend_rental: {
        Args: {
          p_actor?: string
          p_extension_amount?: number
          p_new_end_at: string
          p_reason?: string
          p_rental_id: string
        }
        Returns: {
          new_end_at: string
          previous_end_at: string
          rental_id: string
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
      find_booking_conflict: {
        Args: {
          p_end_at: string
          p_ignore_rental_id?: string
          p_ignore_reservation_id?: string
          p_start_at: string
          p_trailer_id: string
        }
        Returns: string
      }
      generate_quote_number: { Args: never; Returns: string }
      generate_rental_number: { Args: never; Returns: string }
      generate_reservation_number: { Args: never; Returns: string }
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
      rental_occupies_trailer: {
        Args: { p_status: Database["public"]["Enums"]["rental_status"] }
        Returns: boolean
      }
      rental_transition_allowed: {
        Args: {
          p_from: Database["public"]["Enums"]["rental_status"]
          p_to: Database["public"]["Enums"]["rental_status"]
        }
        Returns: boolean
      }
      reservation_occupies_trailer: {
        Args: { p_status: Database["public"]["Enums"]["reservation_status"] }
        Returns: boolean
      }
      reservation_transition_allowed: {
        Args: {
          p_from: Database["public"]["Enums"]["reservation_status"]
          p_to: Database["public"]["Enums"]["reservation_status"]
        }
        Returns: boolean
      }
      user_role_names: { Args: never; Returns: string[] }
    }
    Enums: {
      approval_status: "not_required" | "pending" | "approved" | "rejected"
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
      contract_status:
        | "not_required"
        | "pending"
        | "sent"
        | "signed"
        | "declined"
        | "expired"
      customer_document_status:
        | "uploaded"
        | "under_review"
        | "approved"
        | "rejected"
        | "expired"
        | "replaced"
      customer_document_type:
        | "drivers_license_front"
        | "drivers_license_back"
        | "insurance"
        | "business_license"
        | "identification"
        | "additional_driver_license"
        | "other"
      customer_status: "lead" | "active" | "inactive" | "blocked" | "archived"
      customer_type: "individual" | "business"
      deposit_status:
        | "not_required"
        | "required"
        | "pending"
        | "authorized"
        | "paid"
        | "partially_refunded"
        | "refunded"
        | "forfeited"
      document_bundle_status:
        | "not_required"
        | "missing"
        | "pending_review"
        | "approved"
        | "rejected"
        | "expired"
      document_verification_status: "pending" | "approved" | "rejected"
      fulfillment_method: "pickup" | "delivery"
      inspection_status:
        | "not_required"
        | "pending"
        | "passed"
        | "failed"
        | "skipped"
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
      payment_status:
        | "not_required"
        | "unpaid"
        | "partially_paid"
        | "paid"
        | "refunded"
        | "failed"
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
      rental_item_type:
        | "trailer_rental"
        | "cleaning"
        | "delivery"
        | "mileage"
        | "equipment"
        | "generator"
        | "setup"
        | "pickup"
        | "discount"
        | "tax"
        | "extension"
        | "other"
      rental_status:
        | "pending"
        | "approved"
        | "confirmed"
        | "ready_for_pickup"
        | "ready_for_delivery"
        | "active"
        | "extension_requested"
        | "overdue"
        | "return_pending"
        | "inspection_pending"
        | "completed"
        | "cancelled"
        | "disputed"
      rental_type: "standard" | "long_term" | "event" | "recurring" | "internal"
      reservation_source:
        | "website"
        | "admin"
        | "phone"
        | "email"
        | "walk_in"
        | "repeat_customer"
        | "other"
      reservation_status:
        | "draft"
        | "temporary_hold"
        | "awaiting_documents"
        | "awaiting_contract"
        | "awaiting_payment"
        | "awaiting_approval"
        | "confirmed"
        | "expired"
        | "cancelled"
        | "converted"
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
      approval_status: ["not_required", "pending", "approved", "rejected"],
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
      contract_status: [
        "not_required",
        "pending",
        "sent",
        "signed",
        "declined",
        "expired",
      ],
      customer_document_status: [
        "uploaded",
        "under_review",
        "approved",
        "rejected",
        "expired",
        "replaced",
      ],
      customer_document_type: [
        "drivers_license_front",
        "drivers_license_back",
        "insurance",
        "business_license",
        "identification",
        "additional_driver_license",
        "other",
      ],
      customer_status: ["lead", "active", "inactive", "blocked", "archived"],
      customer_type: ["individual", "business"],
      deposit_status: [
        "not_required",
        "required",
        "pending",
        "authorized",
        "paid",
        "partially_refunded",
        "refunded",
        "forfeited",
      ],
      document_bundle_status: [
        "not_required",
        "missing",
        "pending_review",
        "approved",
        "rejected",
        "expired",
      ],
      document_verification_status: ["pending", "approved", "rejected"],
      fulfillment_method: ["pickup", "delivery"],
      inspection_status: [
        "not_required",
        "pending",
        "passed",
        "failed",
        "skipped",
      ],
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
      payment_status: [
        "not_required",
        "unpaid",
        "partially_paid",
        "paid",
        "refunded",
        "failed",
      ],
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
      rental_item_type: [
        "trailer_rental",
        "cleaning",
        "delivery",
        "mileage",
        "equipment",
        "generator",
        "setup",
        "pickup",
        "discount",
        "tax",
        "extension",
        "other",
      ],
      rental_status: [
        "pending",
        "approved",
        "confirmed",
        "ready_for_pickup",
        "ready_for_delivery",
        "active",
        "extension_requested",
        "overdue",
        "return_pending",
        "inspection_pending",
        "completed",
        "cancelled",
        "disputed",
      ],
      rental_type: ["standard", "long_term", "event", "recurring", "internal"],
      reservation_source: [
        "website",
        "admin",
        "phone",
        "email",
        "walk_in",
        "repeat_customer",
        "other",
      ],
      reservation_status: [
        "draft",
        "temporary_hold",
        "awaiting_documents",
        "awaiting_contract",
        "awaiting_payment",
        "awaiting_approval",
        "confirmed",
        "expired",
        "cancelled",
        "converted",
      ],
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

