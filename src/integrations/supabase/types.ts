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
      admin_access_logs: {
        Row: {
          action_type: string
          admin_user_id: string
          created_at: string | null
          id: string
          metadata: Json | null
          reason: string | null
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          admin_user_id: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          reason?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action_type?: string
          admin_user_id?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          reason?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      ai_troubleshooting_logs: {
        Row: {
          ai_response: string
          created_at: string | null
          farm_id: string
          feedback_rating: number | null
          id: string
          model_used: string | null
          related_bird_id: string | null
          related_flock_id: string | null
          related_housing_id: string | null
          tokens_used: number | null
          user_id: string
          user_query: string
        }
        ComputedFields: never
        Insert: {
          ai_response: string
          created_at?: string | null
          farm_id: string
          feedback_rating?: number | null
          id?: string
          model_used?: string | null
          related_bird_id?: string | null
          related_flock_id?: string | null
          related_housing_id?: string | null
          tokens_used?: number | null
          user_id: string
          user_query: string
        }
        Update: {
          ai_response?: string
          created_at?: string | null
          farm_id?: string
          feedback_rating?: number | null
          id?: string
          model_used?: string | null
          related_bird_id?: string | null
          related_flock_id?: string | null
          related_housing_id?: string | null
          tokens_used?: number | null
          user_id?: string
          user_query?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_troubleshooting_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_troubleshooting_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_troubleshooting_logs_related_bird_id_fkey"
            columns: ["related_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_troubleshooting_logs_related_flock_id_fkey"
            columns: ["related_flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_troubleshooting_logs_related_housing_id_fkey"
            columns: ["related_housing_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
        ]
      }
      bird_diary_entries: {
        Row: {
          bird_id: string
          body_text: string | null
          created_at: string | null
          created_by_user_id: string
          entry_date: string
          farm_id: string
          id: string
          title: string | null
          updated_at: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          bird_id: string
          body_text?: string | null
          created_at?: string | null
          created_by_user_id: string
          entry_date: string
          farm_id: string
          id?: string
          title?: string | null
          updated_at?: string | null
          visibility?: string
        }
        Update: {
          bird_id?: string
          body_text?: string | null
          created_at?: string | null
          created_by_user_id?: string
          entry_date?: string
          farm_id?: string
          id?: string
          title?: string | null
          updated_at?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "bird_diary_entries_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_diary_entries_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_diary_entries_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      bird_diary_media: {
        Row: {
          bird_id: string
          created_at: string | null
          diary_entry_id: string
          farm_id: string
          id: string
          media_type: string
          storage_url_or_link: string
        }
        ComputedFields: never
        Insert: {
          bird_id: string
          created_at?: string | null
          diary_entry_id: string
          farm_id: string
          id?: string
          media_type: string
          storage_url_or_link: string
        }
        Update: {
          bird_id?: string
          created_at?: string | null
          diary_entry_id?: string
          farm_id?: string
          id?: string
          media_type?: string
          storage_url_or_link?: string
        }
        Relationships: [
          {
            foreignKeyName: "bird_diary_media_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_diary_media_diary_entry_id_fkey"
            columns: ["diary_entry_id"]
            isOneToOne: false
            referencedRelation: "bird_diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_diary_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_diary_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      bird_gallery_media: {
        Row: {
          bird_id: string
          created_at: string | null
          farm_id: string
          id: string
          media_type: string
          source_context: string | null
          storage_url_or_link: string
          uploaded_by_user_id: string
        }
        ComputedFields: never
        Insert: {
          bird_id: string
          created_at?: string | null
          farm_id: string
          id?: string
          media_type: string
          source_context?: string | null
          storage_url_or_link: string
          uploaded_by_user_id: string
        }
        Update: {
          bird_id?: string
          created_at?: string | null
          farm_id?: string
          id?: string
          media_type?: string
          source_context?: string | null
          storage_url_or_link?: string
          uploaded_by_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bird_gallery_media_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_gallery_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_gallery_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      bird_housing_history: {
        Row: {
          bird_id: string
          created_at: string | null
          farm_id: string
          housing_id: string
          id: string
          move_in_date: string
          move_out_date: string | null
          moved_by_user_id: string | null
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          bird_id: string
          created_at?: string | null
          farm_id: string
          housing_id: string
          id?: string
          move_in_date?: string
          move_out_date?: string | null
          moved_by_user_id?: string | null
          notes?: string | null
        }
        Update: {
          bird_id?: string
          created_at?: string | null
          farm_id?: string
          housing_id?: string
          id?: string
          move_in_date?: string
          move_out_date?: string | null
          moved_by_user_id?: string | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bird_housing_history_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_housing_history_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_housing_history_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_housing_history_housing_id_fkey"
            columns: ["housing_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
        ]
      }
      bird_profile_media: {
        Row: {
          bird_id: string
          created_at: string | null
          farm_id: string
          id: string
          is_primary: boolean
          media_type: string
          position_x: number | null
          position_y: number | null
          sort_order: number
          storage_url: string
          uploaded_by_user_id: string
          zoom: number | null
        }
        ComputedFields: never
        Insert: {
          bird_id: string
          created_at?: string | null
          farm_id: string
          id?: string
          is_primary?: boolean
          media_type?: string
          position_x?: number | null
          position_y?: number | null
          sort_order?: number
          storage_url: string
          uploaded_by_user_id: string
          zoom?: number | null
        }
        Update: {
          bird_id?: string
          created_at?: string | null
          farm_id?: string
          id?: string
          is_primary?: boolean
          media_type?: string
          position_x?: number | null
          position_y?: number | null
          sort_order?: number
          storage_url?: string
          uploaded_by_user_id?: string
          zoom?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bird_profile_media_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_profile_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bird_profile_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      breed_image_submissions: {
        Row: {
          admin_notes: string | null
          created_at: string | null
          farm_id: string
          global_breed_id: string
          id: string
          image_url: string
          status: string
          submission_notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string | null
          farm_id: string
          global_breed_id: string
          id?: string
          image_url: string
          status?: string
          submission_notes?: string | null
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string | null
          farm_id?: string
          global_breed_id?: string
          id?: string
          image_url?: string
          status?: string
          submission_notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "breed_image_submissions_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breed_image_submissions_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breed_image_submissions_global_breed_id_fkey"
            columns: ["global_breed_id"]
            isOneToOne: false
            referencedRelation: "global_breeds"
            referencedColumns: ["id"]
          },
        ]
      }
      brooder_batches: {
        Row: {
          brooder_id: string
          created_at: string | null
          created_by_user_id: string
          expected_flock_date: string | null
          farm_id: string
          id: string
          incubation_batch_id: string | null
          notes: string | null
          start_date: string
          status: string
          total_chicks_in: number
          total_chicks_out: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          brooder_id: string
          created_at?: string | null
          created_by_user_id: string
          expected_flock_date?: string | null
          farm_id: string
          id?: string
          incubation_batch_id?: string | null
          notes?: string | null
          start_date: string
          status?: string
          total_chicks_in: number
          total_chicks_out?: number | null
          updated_at?: string | null
        }
        Update: {
          brooder_id?: string
          created_at?: string | null
          created_by_user_id?: string
          expected_flock_date?: string | null
          farm_id?: string
          id?: string
          incubation_batch_id?: string | null
          notes?: string | null
          start_date?: string
          status?: string
          total_chicks_in?: number
          total_chicks_out?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brooder_batches_brooder_id_fkey"
            columns: ["brooder_id"]
            isOneToOne: false
            referencedRelation: "brooders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_batches_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_batches_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_batches_incubation_batch_id_fkey"
            columns: ["incubation_batch_id"]
            isOneToOne: false
            referencedRelation: "incubation_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooder_chicks: {
        Row: {
          brooder_batch_id: string
          created_at: string | null
          farm_breed_id: string | null
          farm_id: string
          final_bird_id: string | null
          hatch_date: string
          id: string
          moved_to_flock_date: string | null
          notes: string | null
          sex: string
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          brooder_batch_id: string
          created_at?: string | null
          farm_breed_id?: string | null
          farm_id: string
          final_bird_id?: string | null
          hatch_date: string
          id?: string
          moved_to_flock_date?: string | null
          notes?: string | null
          sex?: string
          status?: string
          updated_at?: string | null
        }
        Update: {
          brooder_batch_id?: string
          created_at?: string | null
          farm_breed_id?: string | null
          farm_id?: string
          final_bird_id?: string | null
          hatch_date?: string
          id?: string
          moved_to_flock_date?: string | null
          notes?: string | null
          sex?: string
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brooder_chicks_brooder_batch_id_fkey"
            columns: ["brooder_batch_id"]
            isOneToOne: false
            referencedRelation: "brooder_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_chicks_farm_breed_id_fkey"
            columns: ["farm_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_chicks_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_chicks_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooder_chicks_final_bird_id_fkey"
            columns: ["final_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
        ]
      }
      brooders: {
        Row: {
          capacity_chicks: number
          created_at: string | null
          created_by_user_id: string
          farm_id: string
          id: string
          is_active: boolean
          is_occupied: boolean
          location_description: string | null
          name: string
          notes: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capacity_chicks: number
          created_at?: string | null
          created_by_user_id: string
          farm_id: string
          id?: string
          is_active?: boolean
          is_occupied?: boolean
          location_description?: string | null
          name: string
          notes?: string | null
          updated_at?: string | null
        }
        Update: {
          capacity_chicks?: number
          created_at?: string | null
          created_by_user_id?: string
          farm_id?: string
          id?: string
          is_active?: boolean
          is_occupied?: boolean
          location_description?: string | null
          name?: string
          notes?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brooders_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooders_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      cartons: {
        Row: {
          capacity_eggs: number
          carton_number: string
          created_at: string | null
          destination: string | null
          farm_id: string
          id: string
          is_for_incubation: boolean | null
          is_for_sale: boolean | null
          location_description: string | null
          packed_by_user_id: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capacity_eggs: number
          carton_number: string
          created_at?: string | null
          destination?: string | null
          farm_id: string
          id?: string
          is_for_incubation?: boolean | null
          is_for_sale?: boolean | null
          location_description?: string | null
          packed_by_user_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          capacity_eggs?: number
          carton_number?: string
          created_at?: string | null
          destination?: string | null
          farm_id?: string
          id?: string
          is_for_incubation?: boolean | null
          is_for_sale?: boolean | null
          location_description?: string | null
          packed_by_user_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cartons_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cartons_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      duty_completion_logs: {
        Row: {
          action: string
          completion_time_seconds: number | null
          created_at: string | null
          farm_id: string
          id: string
          instance_id: string
          notes: string | null
          points_earned: number | null
          step_index: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          completion_time_seconds?: number | null
          created_at?: string | null
          farm_id: string
          id?: string
          instance_id: string
          notes?: string | null
          points_earned?: number | null
          step_index?: number | null
          user_id: string
        }
        Update: {
          action?: string
          completion_time_seconds?: number | null
          created_at?: string | null
          farm_id?: string
          id?: string
          instance_id?: string
          notes?: string | null
          points_earned?: number | null
          step_index?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duty_completion_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_completion_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_completion_logs_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "duty_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      duty_instances: {
        Row: {
          assigned_by_user_id: string | null
          assigned_to_user_id: string | null
          checklist_progress: Json | null
          completed_at: string | null
          completed_by_user_id: string | null
          created_at: string | null
          duty_id: string
          farm_id: string
          id: string
          notes: string | null
          related_batch_id: string | null
          related_bird_id: string | null
          related_brooder_id: string | null
          related_flock_id: string | null
          related_housing_id: string | null
          related_incubator_id: string | null
          related_nesting_box_id: string | null
          related_station_id: string | null
          scheduled_for_date: string
          scheduled_time: string | null
          skipped_reason: string | null
          started_at: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by_user_id?: string | null
          assigned_to_user_id?: string | null
          checklist_progress?: Json | null
          completed_at?: string | null
          completed_by_user_id?: string | null
          created_at?: string | null
          duty_id: string
          farm_id: string
          id?: string
          notes?: string | null
          related_batch_id?: string | null
          related_bird_id?: string | null
          related_brooder_id?: string | null
          related_flock_id?: string | null
          related_housing_id?: string | null
          related_incubator_id?: string | null
          related_nesting_box_id?: string | null
          related_station_id?: string | null
          scheduled_for_date: string
          scheduled_time?: string | null
          skipped_reason?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          assigned_by_user_id?: string | null
          assigned_to_user_id?: string | null
          checklist_progress?: Json | null
          completed_at?: string | null
          completed_by_user_id?: string | null
          created_at?: string | null
          duty_id?: string
          farm_id?: string
          id?: string
          notes?: string | null
          related_batch_id?: string | null
          related_bird_id?: string | null
          related_brooder_id?: string | null
          related_flock_id?: string | null
          related_housing_id?: string | null
          related_incubator_id?: string | null
          related_nesting_box_id?: string | null
          related_station_id?: string | null
          scheduled_for_date?: string
          scheduled_time?: string | null
          skipped_reason?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duty_instances_duty_id_fkey"
            columns: ["duty_id"]
            isOneToOne: false
            referencedRelation: "farm_duties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_batch_id_fkey"
            columns: ["related_batch_id"]
            isOneToOne: false
            referencedRelation: "incubation_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_bird_id_fkey"
            columns: ["related_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_brooder_id_fkey"
            columns: ["related_brooder_id"]
            isOneToOne: false
            referencedRelation: "brooders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_flock_id_fkey"
            columns: ["related_flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_housing_id_fkey"
            columns: ["related_housing_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_incubator_id_fkey"
            columns: ["related_incubator_id"]
            isOneToOne: false
            referencedRelation: "incubators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_nesting_box_id_fkey"
            columns: ["related_nesting_box_id"]
            isOneToOne: false
            referencedRelation: "nesting_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_instances_related_station_id_fkey"
            columns: ["related_station_id"]
            isOneToOne: false
            referencedRelation: "feed_water_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      egg_collection_logs: {
        Row: {
          collected_by_user_id: string
          collection_date: string | null
          created_at: string | null
          farm_id: string
          id: string
          notes: string | null
          related_duty_instance_id: string | null
          related_housing_id: string | null
          related_nesting_box_id: string | null
          total_eggs_collected: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          collected_by_user_id: string
          collection_date?: string | null
          created_at?: string | null
          farm_id: string
          id?: string
          notes?: string | null
          related_duty_instance_id?: string | null
          related_housing_id?: string | null
          related_nesting_box_id?: string | null
          total_eggs_collected?: number
          updated_at?: string | null
        }
        Update: {
          collected_by_user_id?: string
          collection_date?: string | null
          created_at?: string | null
          farm_id?: string
          id?: string
          notes?: string | null
          related_duty_instance_id?: string | null
          related_housing_id?: string | null
          related_nesting_box_id?: string | null
          total_eggs_collected?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      eggs: {
        Row: {
          bird_id: string | null
          carton_id: string
          carton_slot_number: number | null
          collected_at: string | null
          collection_log_id: string | null
          created_at: string | null
          egg_size: string | null
          farm_id: string
          guessed_bird_id: string | null
          guessed_farm_breed_id: string | null
          id: string
          incubation_batch_id: string | null
          is_for_incubation: boolean
          laid_date: string
          nesting_box_id: string | null
          notes: string | null
          shell_color: string
          status: string
          updated_at: string | null
          weight_g: number | null
        }
        ComputedFields: never
        Insert: {
          bird_id?: string | null
          carton_id: string
          carton_slot_number?: number | null
          collected_at?: string | null
          collection_log_id?: string | null
          created_at?: string | null
          egg_size?: string | null
          farm_id: string
          guessed_bird_id?: string | null
          guessed_farm_breed_id?: string | null
          id?: string
          incubation_batch_id?: string | null
          is_for_incubation?: boolean
          laid_date?: string
          nesting_box_id?: string | null
          notes?: string | null
          shell_color: string
          status?: string
          updated_at?: string | null
          weight_g?: number | null
        }
        Update: {
          bird_id?: string | null
          carton_id?: string
          carton_slot_number?: number | null
          collected_at?: string | null
          collection_log_id?: string | null
          created_at?: string | null
          egg_size?: string | null
          farm_id?: string
          guessed_bird_id?: string | null
          guessed_farm_breed_id?: string | null
          id?: string
          incubation_batch_id?: string | null
          is_for_incubation?: boolean
          laid_date?: string
          nesting_box_id?: string | null
          notes?: string | null
          shell_color?: string
          status?: string
          updated_at?: string | null
          weight_g?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "eggs_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_carton_id_fkey"
            columns: ["carton_id"]
            isOneToOne: false
            referencedRelation: "cartons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_collection_log_id_fkey"
            columns: ["collection_log_id"]
            isOneToOne: false
            referencedRelation: "egg_collection_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_guessed_bird_id_fkey"
            columns: ["guessed_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_guessed_farm_breed_id_fkey"
            columns: ["guessed_farm_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_nesting_box_id_fkey"
            columns: ["nesting_box_id"]
            isOneToOne: false
            referencedRelation: "nesting_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          color: string
          created_at: string | null
          farm_id: string
          id: string
          is_active: boolean
          name: string
          sort_order: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string | null
          farm_id: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          color?: string
          created_at?: string | null
          farm_id?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_categories_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_birds: {
        Row: {
          avg_egg_weight_g: number | null
          band_color: string | null
          carcass_weight_kg: number | null
          color_description: string | null
          created_at: string | null
          created_by_user_id: string
          current_status: string
          current_weight_kg: number | null
          display_name: string | null
          disposal_reason: string | null
          eggs_this_cycle: number | null
          eggs_total_lifetime: number | null
          farm_breed_id: string
          farm_id: string
          flagged_for_culling: boolean | null
          flock_id: string | null
          growth_rate_notes: string | null
          hatch_date: string | null
          hatch_source_details: string | null
          hatch_source_type: string | null
          health_status: string | null
          id: string
          illustration_style: string | null
          illustration_url: string | null
          is_archived: boolean | null
          is_layer: boolean
          is_public_indexable: boolean
          is_publicly_shareable: boolean | null
          last_egg_date: string | null
          last_health_check_date: string | null
          last_health_note: string | null
          last_treatment_date: string | null
          last_weighed_date: string | null
          lay_status: string | null
          leg_band_id: string | null
          location_id: string | null
          notes: string | null
          pedigree_dam_bird_id: string | null
          pedigree_sire_bird_id: string | null
          public_slug: string | null
          purchase_date: string | null
          purchase_price: number | null
          sale_date: string | null
          sale_price: number | null
          sex: string
          share_token: string | null
          species_group: string
          status_date: string | null
          target_use: string | null
          updated_at: string | null
          vaccination_status: string | null
        }
        ComputedFields: never
        Insert: {
          avg_egg_weight_g?: number | null
          band_color?: string | null
          carcass_weight_kg?: number | null
          color_description?: string | null
          created_at?: string | null
          created_by_user_id: string
          current_status?: string
          current_weight_kg?: number | null
          display_name?: string | null
          disposal_reason?: string | null
          eggs_this_cycle?: number | null
          eggs_total_lifetime?: number | null
          farm_breed_id: string
          farm_id: string
          flagged_for_culling?: boolean | null
          flock_id?: string | null
          growth_rate_notes?: string | null
          hatch_date?: string | null
          hatch_source_details?: string | null
          hatch_source_type?: string | null
          health_status?: string | null
          id?: string
          illustration_style?: string | null
          illustration_url?: string | null
          is_archived?: boolean | null
          is_layer?: boolean
          is_public_indexable?: boolean
          is_publicly_shareable?: boolean | null
          last_egg_date?: string | null
          last_health_check_date?: string | null
          last_health_note?: string | null
          last_treatment_date?: string | null
          last_weighed_date?: string | null
          lay_status?: string | null
          leg_band_id?: string | null
          location_id?: string | null
          notes?: string | null
          pedigree_dam_bird_id?: string | null
          pedigree_sire_bird_id?: string | null
          public_slug?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          sale_date?: string | null
          sale_price?: number | null
          sex: string
          share_token?: string | null
          species_group: string
          status_date?: string | null
          target_use?: string | null
          updated_at?: string | null
          vaccination_status?: string | null
        }
        Update: {
          avg_egg_weight_g?: number | null
          band_color?: string | null
          carcass_weight_kg?: number | null
          color_description?: string | null
          created_at?: string | null
          created_by_user_id?: string
          current_status?: string
          current_weight_kg?: number | null
          display_name?: string | null
          disposal_reason?: string | null
          eggs_this_cycle?: number | null
          eggs_total_lifetime?: number | null
          farm_breed_id?: string
          farm_id?: string
          flagged_for_culling?: boolean | null
          flock_id?: string | null
          growth_rate_notes?: string | null
          hatch_date?: string | null
          hatch_source_details?: string | null
          hatch_source_type?: string | null
          health_status?: string | null
          id?: string
          illustration_style?: string | null
          illustration_url?: string | null
          is_archived?: boolean | null
          is_layer?: boolean
          is_public_indexable?: boolean
          is_publicly_shareable?: boolean | null
          last_egg_date?: string | null
          last_health_check_date?: string | null
          last_health_note?: string | null
          last_treatment_date?: string | null
          last_weighed_date?: string | null
          lay_status?: string | null
          leg_band_id?: string | null
          location_id?: string | null
          notes?: string | null
          pedigree_dam_bird_id?: string | null
          pedigree_sire_bird_id?: string | null
          public_slug?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          sale_date?: string | null
          sale_price?: number | null
          sex?: string
          share_token?: string | null
          species_group?: string
          status_date?: string | null
          target_use?: string | null
          updated_at?: string | null
          vaccination_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_birds_farm_breed_id_fkey"
            columns: ["farm_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_birds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_birds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_birds_flock_id_fkey"
            columns: ["flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_birds_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_birds_pedigree_dam_bird_id_fkey"
            columns: ["pedigree_dam_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_birds_pedigree_sire_bird_id_fkey"
            columns: ["pedigree_sire_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_breeds: {
        Row: {
          avg_female_weight_kg: number | null
          avg_male_weight_kg: number | null
          beginner_friendly: boolean | null
          broodiness_tendency: string | null
          cold_tolerance: string | null
          created_at: string | null
          dam_breed_id: string | null
          egg_shell_color: string | null
          egg_size: string | null
          eggs_per_year_estimate: number | null
          farm_id: string
          global_breed_id: string | null
          heat_tolerance: string | null
          id: string
          image_url: string | null
          incubation_period_days: number | null
          is_custom: boolean
          local_name: string | null
          noise_level: string | null
          notes: string | null
          primary_purpose: string | null
          recognized_color_varieties: string | null
          sire_breed_id: string | null
          species_group: string | null
          temperament_summary: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avg_female_weight_kg?: number | null
          avg_male_weight_kg?: number | null
          beginner_friendly?: boolean | null
          broodiness_tendency?: string | null
          cold_tolerance?: string | null
          created_at?: string | null
          dam_breed_id?: string | null
          egg_shell_color?: string | null
          egg_size?: string | null
          eggs_per_year_estimate?: number | null
          farm_id: string
          global_breed_id?: string | null
          heat_tolerance?: string | null
          id?: string
          image_url?: string | null
          incubation_period_days?: number | null
          is_custom?: boolean
          local_name?: string | null
          noise_level?: string | null
          notes?: string | null
          primary_purpose?: string | null
          recognized_color_varieties?: string | null
          sire_breed_id?: string | null
          species_group?: string | null
          temperament_summary?: string | null
          updated_at?: string | null
        }
        Update: {
          avg_female_weight_kg?: number | null
          avg_male_weight_kg?: number | null
          beginner_friendly?: boolean | null
          broodiness_tendency?: string | null
          cold_tolerance?: string | null
          created_at?: string | null
          dam_breed_id?: string | null
          egg_shell_color?: string | null
          egg_size?: string | null
          eggs_per_year_estimate?: number | null
          farm_id?: string
          global_breed_id?: string | null
          heat_tolerance?: string | null
          id?: string
          image_url?: string | null
          incubation_period_days?: number | null
          is_custom?: boolean
          local_name?: string | null
          noise_level?: string | null
          notes?: string | null
          primary_purpose?: string | null
          recognized_color_varieties?: string | null
          sire_breed_id?: string | null
          species_group?: string | null
          temperament_summary?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_breeds_dam_breed_id_fkey"
            columns: ["dam_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_breeds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_breeds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_breeds_global_breed_id_fkey"
            columns: ["global_breed_id"]
            isOneToOne: false
            referencedRelation: "global_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_breeds_sire_breed_id_fkey"
            columns: ["sire_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_duties: {
        Row: {
          allowed_roles: Database["public"]["Enums"]["app_role"][] | null
          checklist: Json | null
          created_at: string | null
          created_by_user_id: string
          custom_name: string | null
          description: string | null
          duty_category: string
          estimated_duration_minutes: number | null
          farm_id: string
          id: string
          is_active: boolean
          is_recurring: boolean
          point_value: number | null
          recurrence_pattern: string | null
          related_asset_type: string | null
          template_id: string | null
          time_window_end: string | null
          time_window_start: string | null
          trigger_duration_days: number | null
          trigger_event: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_roles?: Database["public"]["Enums"]["app_role"][] | null
          checklist?: Json | null
          created_at?: string | null
          created_by_user_id: string
          custom_name?: string | null
          description?: string | null
          duty_category?: string
          estimated_duration_minutes?: number | null
          farm_id: string
          id?: string
          is_active?: boolean
          is_recurring?: boolean
          point_value?: number | null
          recurrence_pattern?: string | null
          related_asset_type?: string | null
          template_id?: string | null
          time_window_end?: string | null
          time_window_start?: string | null
          trigger_duration_days?: number | null
          trigger_event?: string | null
          updated_at?: string | null
        }
        Update: {
          allowed_roles?: Database["public"]["Enums"]["app_role"][] | null
          checklist?: Json | null
          created_at?: string | null
          created_by_user_id?: string
          custom_name?: string | null
          description?: string | null
          duty_category?: string
          estimated_duration_minutes?: number | null
          farm_id?: string
          id?: string
          is_active?: boolean
          is_recurring?: boolean
          point_value?: number | null
          recurrence_pattern?: string | null
          related_asset_type?: string | null
          template_id?: string | null
          time_window_end?: string | null
          time_window_start?: string | null
          trigger_duration_days?: number | null
          trigger_event?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_duties_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_duties_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_duties_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "global_duty_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string | null
          description: string | null
          expense_date: string
          farm_id: string
          id: string
          incurred_by_user_id: string
          notes: string | null
          receipt_url: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string | null
          description?: string | null
          expense_date?: string
          farm_id: string
          id?: string
          incurred_by_user_id: string
          notes?: string | null
          receipt_url?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string | null
          description?: string | null
          expense_date?: string
          farm_id?: string
          id?: string
          incurred_by_user_id?: string
          notes?: string | null
          receipt_url?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_expenses_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_expenses_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_features: {
        Row: {
          created_at: string | null
          expires_at: string | null
          farm_id: string
          id: string
          is_active: boolean | null
          module_id: string
          notes: string | null
          unlocked_by_user_id: string
          unlocked_date: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          farm_id: string
          id?: string
          is_active?: boolean | null
          module_id: string
          notes?: string | null
          unlocked_by_user_id: string
          unlocked_date?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          farm_id?: string
          id?: string
          is_active?: boolean | null
          module_id?: string
          notes?: string | null
          unlocked_by_user_id?: string
          unlocked_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_features_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_features_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_features_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "feature_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_invitations: {
        Row: {
          created_at: string | null
          email: string
          expires_at: string | null
          farm_id: string
          id: string
          invited_by: string
          role: Database["public"]["Enums"]["app_role"]
          status: string
          token: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          expires_at?: string | null
          farm_id: string
          id?: string
          invited_by: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          token?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          expires_at?: string | null
          farm_id?: string
          id?: string
          invited_by?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          token?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_invitations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_invitations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_users: {
        Row: {
          farm_id: string
          id: string
          invited_by: string | null
          is_active: boolean
          joined_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          farm_id: string
          id?: string
          invited_by?: string | null
          is_active?: boolean
          joined_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          farm_id?: string
          id?: string
          invited_by?: string | null
          is_active?: boolean
          joined_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_users_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_users_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_users_user_id_profiles_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_users_user_id_profiles_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      farms: {
        Row: {
          created_at: string | null
          description: string | null
          farm_name: string
          id: string
          location: string | null
          owner_user_id: string
          referral_code: string | null
          referred_by_farm_id: string | null
          timezone: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          farm_name: string
          id?: string
          location?: string | null
          owner_user_id: string
          referral_code?: string | null
          referred_by_farm_id?: string | null
          timezone?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          farm_name?: string
          id?: string
          location?: string | null
          owner_user_id?: string
          referral_code?: string | null
          referred_by_farm_id?: string | null
          timezone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farms_referred_by_farm_id_fkey"
            columns: ["referred_by_farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farms_referred_by_farm_id_fkey"
            columns: ["referred_by_farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_modules: {
        Row: {
          created_at: string | null
          credit_cost: number
          description: string | null
          icon_name: string | null
          id: string
          is_active: boolean | null
          is_premium: boolean | null
          limit_bonus: number | null
          module_key: string
          module_name: string
          monthly_cost: number | null
          sort_order: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          credit_cost?: number
          description?: string | null
          icon_name?: string | null
          id?: string
          is_active?: boolean | null
          is_premium?: boolean | null
          limit_bonus?: number | null
          module_key: string
          module_name: string
          monthly_cost?: number | null
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          credit_cost?: number
          description?: string | null
          icon_name?: string | null
          id?: string
          is_active?: boolean | null
          is_premium?: boolean | null
          limit_bonus?: number | null
          module_key?: string
          module_name?: string
          monthly_cost?: number | null
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      feed_water_stations: {
        Row: {
          created_at: string | null
          created_by_user_id: string
          farm_id: string
          housing_id: string | null
          id: string
          location_description: string | null
          name: string
          notes: string | null
          station_type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by_user_id: string
          farm_id: string
          housing_id?: string | null
          id?: string
          location_description?: string | null
          name: string
          notes?: string | null
          station_type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by_user_id?: string
          farm_id?: string
          housing_id?: string | null
          id?: string
          location_description?: string | null
          name?: string
          notes?: string | null
          station_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_water_stations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_water_stations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_water_stations_housing_id_fkey"
            columns: ["housing_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
        ]
      }
      flock_media: {
        Row: {
          created_at: string | null
          farm_id: string
          flock_id: string
          id: string
          is_primary: boolean
          media_type: string
          sort_order: number
          storage_url: string
          uploaded_by_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          flock_id: string
          id?: string
          is_primary?: boolean
          media_type?: string
          sort_order?: number
          storage_url: string
          uploaded_by_user_id: string
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          flock_id?: string
          id?: string
          is_primary?: boolean
          media_type?: string
          sort_order?: number
          storage_url?: string
          uploaded_by_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flock_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flock_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flock_media_flock_id_fkey"
            columns: ["flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
        ]
      }
      flock_members: {
        Row: {
          bird_id: string
          created_at: string | null
          farm_id: string
          flock_id: string
          id: string
          join_date: string
          leave_date: string | null
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          bird_id: string
          created_at?: string | null
          farm_id: string
          flock_id: string
          id?: string
          join_date?: string
          leave_date?: string | null
          notes?: string | null
        }
        Update: {
          bird_id?: string
          created_at?: string | null
          farm_id?: string
          flock_id?: string
          id?: string
          join_date?: string
          leave_date?: string | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flock_members_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flock_members_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flock_members_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flock_members_flock_id_fkey"
            columns: ["flock_id"]
            isOneToOne: false
            referencedRelation: "flocks"
            referencedColumns: ["id"]
          },
        ]
      }
      flocks: {
        Row: {
          created_at: string | null
          created_by_user_id: string
          farm_id: string
          housing_id: string | null
          id: string
          is_public_indexable: boolean
          is_publicly_shareable: boolean | null
          name: string
          notes: string | null
          primary_species_group: string | null
          public_slug: string | null
          purpose: string | null
          share_token: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by_user_id: string
          farm_id: string
          housing_id?: string | null
          id?: string
          is_public_indexable?: boolean
          is_publicly_shareable?: boolean | null
          name: string
          notes?: string | null
          primary_species_group?: string | null
          public_slug?: string | null
          purpose?: string | null
          share_token?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by_user_id?: string
          farm_id?: string
          housing_id?: string | null
          id?: string
          is_public_indexable?: boolean
          is_publicly_shareable?: boolean | null
          name?: string
          notes?: string | null
          primary_species_group?: string | null
          public_slug?: string | null
          purpose?: string | null
          share_token?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flocks_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flocks_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flocks_housing_id_fkey"
            columns: ["housing_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_member_applications: {
        Row: {
          claimed_at: string | null
          created_at: string | null
          email: string
          full_name: string | null
          how_found: string | null
          id: string
          notes: string | null
          reason: string | null
          status: string
          updated_at: string | null
          user_id: string | null
          whitelisted_at: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string | null
          email: string
          full_name?: string | null
          how_found?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string | null
          whitelisted_at?: string | null
        }
        Update: {
          claimed_at?: string | null
          created_at?: string | null
          email?: string
          full_name?: string | null
          how_found?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string | null
          whitelisted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "founding_member_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "founding_member_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_member_slots: {
        Row: {
          claimed_count: number
          created_at: string | null
          id: string
          is_open: boolean
          total_slots: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_count?: number
          created_at?: string | null
          id?: string
          is_open?: boolean
          total_slots?: number
          updated_at?: string | null
        }
        Update: {
          claimed_count?: number
          created_at?: string | null
          id?: string
          is_open?: boolean
          total_slots?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      global_breeds: {
        Row: {
          age_at_first_lay_weeks: number | null
          avg_female_weight_kg: number | null
          avg_male_weight_kg: number | null
          avg_user_rating_hardiness: number | null
          avg_user_rating_productivity: number | null
          avg_user_rating_temperament: number | null
          beginner_friendly: boolean | null
          body_shape_notes: string | null
          broodiness_tendency: string | null
          child_friendly: boolean | null
          cold_tolerance: string | null
          common_behavior_problems: string | null
          common_name: string
          confinement_tolerance: string | null
          conservation_status: string | null
          created_at: string | null
          default_tags: string | null
          diet_notes: string | null
          display_order: number | null
          egg_production_category: string | null
          egg_shell_color: string | null
          egg_size: string | null
          eggs_per_year_estimate: number | null
          enrichment_requirements: string | null
          fertility_tendency: string | null
          flight_ability: string | null
          foraging_ability: string | null
          general_hardiness: string | null
          growth_rate_category: string | null
          hatchability_tendency: string | null
          heat_tolerance: string | null
          humidity_sensitivity: string | null
          id: string
          ideal_climate_notes: string | null
          ideal_male_to_female_ratio: string | null
          image_credit_notes: string | null
          image_url: string | null
          incubation_period_days: number | null
          is_featured: boolean | null
          known_health_issues: string | null
          noise_level: string | null
          origin_region: string | null
          parenting_behavior: string | null
          primary_purpose: string | null
          recognized_color_varieties: string | null
          recommended_min_space_sqft_per_bird: number | null
          registry_standard: string | null
          scientific_name: string | null
          slug: string
          species_group: string
          standard_size_class: string | null
          strain_type: string | null
          temperament_summary: string | null
          tips_count: number | null
          typical_processing_age_weeks: number | null
          updated_at: string | null
          verified_contributor_id: string | null
          verified_image_url: string | null
        }
        ComputedFields: never
        Insert: {
          age_at_first_lay_weeks?: number | null
          avg_female_weight_kg?: number | null
          avg_male_weight_kg?: number | null
          avg_user_rating_hardiness?: number | null
          avg_user_rating_productivity?: number | null
          avg_user_rating_temperament?: number | null
          beginner_friendly?: boolean | null
          body_shape_notes?: string | null
          broodiness_tendency?: string | null
          child_friendly?: boolean | null
          cold_tolerance?: string | null
          common_behavior_problems?: string | null
          common_name: string
          confinement_tolerance?: string | null
          conservation_status?: string | null
          created_at?: string | null
          default_tags?: string | null
          diet_notes?: string | null
          display_order?: number | null
          egg_production_category?: string | null
          egg_shell_color?: string | null
          egg_size?: string | null
          eggs_per_year_estimate?: number | null
          enrichment_requirements?: string | null
          fertility_tendency?: string | null
          flight_ability?: string | null
          foraging_ability?: string | null
          general_hardiness?: string | null
          growth_rate_category?: string | null
          hatchability_tendency?: string | null
          heat_tolerance?: string | null
          humidity_sensitivity?: string | null
          id?: string
          ideal_climate_notes?: string | null
          ideal_male_to_female_ratio?: string | null
          image_credit_notes?: string | null
          image_url?: string | null
          incubation_period_days?: number | null
          is_featured?: boolean | null
          known_health_issues?: string | null
          noise_level?: string | null
          origin_region?: string | null
          parenting_behavior?: string | null
          primary_purpose?: string | null
          recognized_color_varieties?: string | null
          recommended_min_space_sqft_per_bird?: number | null
          registry_standard?: string | null
          scientific_name?: string | null
          slug: string
          species_group: string
          standard_size_class?: string | null
          strain_type?: string | null
          temperament_summary?: string | null
          tips_count?: number | null
          typical_processing_age_weeks?: number | null
          updated_at?: string | null
          verified_contributor_id?: string | null
          verified_image_url?: string | null
        }
        Update: {
          age_at_first_lay_weeks?: number | null
          avg_female_weight_kg?: number | null
          avg_male_weight_kg?: number | null
          avg_user_rating_hardiness?: number | null
          avg_user_rating_productivity?: number | null
          avg_user_rating_temperament?: number | null
          beginner_friendly?: boolean | null
          body_shape_notes?: string | null
          broodiness_tendency?: string | null
          child_friendly?: boolean | null
          cold_tolerance?: string | null
          common_behavior_problems?: string | null
          common_name?: string
          confinement_tolerance?: string | null
          conservation_status?: string | null
          created_at?: string | null
          default_tags?: string | null
          diet_notes?: string | null
          display_order?: number | null
          egg_production_category?: string | null
          egg_shell_color?: string | null
          egg_size?: string | null
          eggs_per_year_estimate?: number | null
          enrichment_requirements?: string | null
          fertility_tendency?: string | null
          flight_ability?: string | null
          foraging_ability?: string | null
          general_hardiness?: string | null
          growth_rate_category?: string | null
          hatchability_tendency?: string | null
          heat_tolerance?: string | null
          humidity_sensitivity?: string | null
          id?: string
          ideal_climate_notes?: string | null
          ideal_male_to_female_ratio?: string | null
          image_credit_notes?: string | null
          image_url?: string | null
          incubation_period_days?: number | null
          is_featured?: boolean | null
          known_health_issues?: string | null
          noise_level?: string | null
          origin_region?: string | null
          parenting_behavior?: string | null
          primary_purpose?: string | null
          recognized_color_varieties?: string | null
          recommended_min_space_sqft_per_bird?: number | null
          registry_standard?: string | null
          scientific_name?: string | null
          slug?: string
          species_group?: string
          standard_size_class?: string | null
          strain_type?: string | null
          temperament_summary?: string | null
          tips_count?: number | null
          typical_processing_age_weeks?: number | null
          updated_at?: string | null
          verified_contributor_id?: string | null
          verified_image_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "global_breeds_verified_contributor_id_fkey"
            columns: ["verified_contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "global_breeds_verified_contributor_id_fkey"
            columns: ["verified_contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      global_duty_templates: {
        Row: {
          category: string | null
          created_at: string | null
          default_checklist: Json | null
          default_frequency: string
          default_point_value: number | null
          description: string | null
          duty_category: string
          estimated_duration_minutes: number | null
          id: string
          related_asset_type: string | null
          template_name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          default_checklist?: Json | null
          default_frequency: string
          default_point_value?: number | null
          description?: string | null
          duty_category?: string
          estimated_duration_minutes?: number | null
          id?: string
          related_asset_type?: string | null
          template_name: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          default_checklist?: Json | null
          default_frequency?: string
          default_point_value?: number | null
          description?: string | null
          duty_category?: string
          estimated_duration_minutes?: number | null
          id?: string
          related_asset_type?: string | null
          template_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      housing: {
        Row: {
          capacity_notes: string | null
          created_at: string | null
          created_by_user_id: string
          current_status: string
          farm_id: string
          id: string
          location_description: string | null
          name: string
          notes: string | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capacity_notes?: string | null
          created_at?: string | null
          created_by_user_id: string
          current_status?: string
          farm_id: string
          id?: string
          location_description?: string | null
          name: string
          notes?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          capacity_notes?: string | null
          created_at?: string | null
          created_by_user_id?: string
          current_status?: string
          farm_id?: string
          id?: string
          location_description?: string | null
          name?: string
          notes?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "housing_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      incubation_batch_eggs: {
        Row: {
          batch_id: string
          candling_status: string
          created_at: string | null
          dam_bird_id: string | null
          dam_breed_id: string | null
          egg_id: string | null
          farm_breed_id: string
          farm_id: string
          hatch_date: string | null
          hatch_result: string | null
          id: string
          notes: string | null
          parent_bird_id: string | null
          sire_bird_id: string | null
          sire_breed_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          candling_status?: string
          created_at?: string | null
          dam_bird_id?: string | null
          dam_breed_id?: string | null
          egg_id?: string | null
          farm_breed_id: string
          farm_id: string
          hatch_date?: string | null
          hatch_result?: string | null
          id?: string
          notes?: string | null
          parent_bird_id?: string | null
          sire_bird_id?: string | null
          sire_breed_id?: string | null
          updated_at?: string | null
        }
        Update: {
          batch_id?: string
          candling_status?: string
          created_at?: string | null
          dam_bird_id?: string | null
          dam_breed_id?: string | null
          egg_id?: string | null
          farm_breed_id?: string
          farm_id?: string
          hatch_date?: string | null
          hatch_result?: string | null
          id?: string
          notes?: string | null
          parent_bird_id?: string | null
          sire_bird_id?: string | null
          sire_breed_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incubation_batch_eggs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "incubation_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_dam_bird_id_fkey"
            columns: ["dam_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_dam_breed_id_fkey"
            columns: ["dam_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_egg_id_fkey"
            columns: ["egg_id"]
            isOneToOne: false
            referencedRelation: "eggs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_farm_breed_id_fkey"
            columns: ["farm_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_parent_bird_id_fkey"
            columns: ["parent_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_sire_bird_id_fkey"
            columns: ["sire_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batch_eggs_sire_breed_id_fkey"
            columns: ["sire_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
        ]
      }
      incubation_batches: {
        Row: {
          batch_name: string
          cancelled_at: string | null
          created_at: string | null
          created_by_user_id: string
          expected_hatch_date: string
          farm_id: string
          id: string
          incubation_period_days: number
          incubator_id: string
          notes: string | null
          source_carton_id: string | null
          species_group: string
          start_date: string
          status: string
          total_eggs_set: number
          total_hatched: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          batch_name: string
          cancelled_at?: string | null
          created_at?: string | null
          created_by_user_id: string
          expected_hatch_date: string
          farm_id: string
          id?: string
          incubation_period_days: number
          incubator_id: string
          notes?: string | null
          source_carton_id?: string | null
          species_group: string
          start_date: string
          status?: string
          total_eggs_set: number
          total_hatched?: number | null
          updated_at?: string | null
        }
        Update: {
          batch_name?: string
          cancelled_at?: string | null
          created_at?: string | null
          created_by_user_id?: string
          expected_hatch_date?: string
          farm_id?: string
          id?: string
          incubation_period_days?: number
          incubator_id?: string
          notes?: string | null
          source_carton_id?: string | null
          species_group?: string
          start_date?: string
          status?: string
          total_eggs_set?: number
          total_hatched?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incubation_batches_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batches_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batches_incubator_id_fkey"
            columns: ["incubator_id"]
            isOneToOne: false
            referencedRelation: "incubators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_batches_source_carton_id_fkey"
            columns: ["source_carton_id"]
            isOneToOne: false
            referencedRelation: "cartons"
            referencedColumns: ["id"]
          },
        ]
      }
      incubator_humidity_logs: {
        Row: {
          created_at: string | null
          farm_id: string
          humidity_percent: number
          id: string
          incubator_id: string
          logged_by_user_id: string | null
          notes: string | null
          temperature_f: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          humidity_percent: number
          id?: string
          incubator_id: string
          logged_by_user_id?: string | null
          notes?: string | null
          temperature_f?: number | null
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          humidity_percent?: number
          id?: string
          incubator_id?: string
          logged_by_user_id?: string | null
          notes?: string | null
          temperature_f?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "incubator_humidity_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubator_humidity_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubator_humidity_logs_incubator_id_fkey"
            columns: ["incubator_id"]
            isOneToOne: false
            referencedRelation: "incubators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubator_humidity_logs_logged_by_user_id_fkey"
            columns: ["logged_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubator_humidity_logs_logged_by_user_id_fkey"
            columns: ["logged_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      incubator_media: {
        Row: {
          created_at: string | null
          farm_id: string
          id: string
          incubator_id: string
          is_primary: boolean
          media_type: string
          sort_order: number
          storage_url: string
          uploaded_by_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          id?: string
          incubator_id: string
          is_primary?: boolean
          media_type?: string
          sort_order?: number
          storage_url: string
          uploaded_by_user_id: string
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          id?: string
          incubator_id?: string
          is_primary?: boolean
          media_type?: string
          sort_order?: number
          storage_url?: string
          uploaded_by_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "incubator_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubator_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubator_media_incubator_id_fkey"
            columns: ["incubator_id"]
            isOneToOne: false
            referencedRelation: "incubators"
            referencedColumns: ["id"]
          },
        ]
      }
      incubators: {
        Row: {
          avg_hatch_rate_percent: number | null
          capacity_eggs: number
          created_at: string | null
          created_by_user_id: string
          farm_id: string
          humidity_checks_per_day: number
          id: string
          is_active: boolean
          last_sanitized_date: string | null
          location_description: string | null
          model: string | null
          name: string
          notes: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avg_hatch_rate_percent?: number | null
          capacity_eggs: number
          created_at?: string | null
          created_by_user_id: string
          farm_id: string
          humidity_checks_per_day?: number
          id?: string
          is_active?: boolean
          last_sanitized_date?: string | null
          location_description?: string | null
          model?: string | null
          name: string
          notes?: string | null
          updated_at?: string | null
        }
        Update: {
          avg_hatch_rate_percent?: number | null
          capacity_eggs?: number
          created_at?: string | null
          created_by_user_id?: string
          farm_id?: string
          humidity_checks_per_day?: number
          id?: string
          is_active?: boolean
          last_sanitized_date?: string | null
          location_description?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incubators_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubators_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      nesting_box_duty_assignments: {
        Row: {
          assigned_user_id: string | null
          created_at: string | null
          farm_id: string
          id: string
          is_active: boolean
          nesting_box_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          created_at?: string | null
          farm_id: string
          id?: string
          is_active?: boolean
          nesting_box_id: string
          updated_at?: string | null
        }
        Update: {
          assigned_user_id?: string | null
          created_at?: string | null
          farm_id?: string
          id?: string
          is_active?: boolean
          nesting_box_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nesting_box_duty_assignments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nesting_box_duty_assignments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nesting_box_duty_assignments_nesting_box_id_fkey"
            columns: ["nesting_box_id"]
            isOneToOne: true
            referencedRelation: "nesting_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      nesting_box_media: {
        Row: {
          created_at: string | null
          farm_id: string
          id: string
          is_primary: boolean
          media_type: string
          nesting_box_id: string
          sort_order: number
          storage_url: string
          uploaded_by_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          id?: string
          is_primary?: boolean
          media_type?: string
          nesting_box_id: string
          sort_order?: number
          storage_url: string
          uploaded_by_user_id: string
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          id?: string
          is_primary?: boolean
          media_type?: string
          nesting_box_id?: string
          sort_order?: number
          storage_url?: string
          uploaded_by_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nesting_box_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nesting_box_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nesting_box_media_nesting_box_id_fkey"
            columns: ["nesting_box_id"]
            isOneToOne: false
            referencedRelation: "nesting_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      nesting_boxes: {
        Row: {
          created_at: string | null
          farm_id: string
          housing_id: string
          id: string
          is_active: boolean
          location_description: string | null
          name_or_number: string
          notes: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          housing_id: string
          id?: string
          is_active?: boolean
          location_description?: string | null
          name_or_number: string
          notes?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          housing_id?: string
          id?: string
          is_active?: boolean
          location_description?: string | null
          name_or_number?: string
          notes?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nesting_boxes_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nesting_boxes_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nesting_boxes_housing_id_fkey"
            columns: ["housing_id"]
            isOneToOne: false
            referencedRelation: "housing"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string | null
          duty_assigned: boolean | null
          duty_overdue: boolean | null
          duty_reminders: boolean | null
          email_cleaning_duties: boolean
          email_daily_duties: boolean
          email_digest_enabled: boolean | null
          email_duty_assigned: boolean | null
          email_duty_reminders: boolean | null
          email_health_duties: boolean
          email_incubation_duties: boolean
          id: string
          notify_cleaning_duties: boolean
          notify_daily_duties: boolean
          notify_health_duties: boolean
          notify_incubation_duties: boolean
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duty_assigned?: boolean | null
          duty_overdue?: boolean | null
          duty_reminders?: boolean | null
          email_cleaning_duties?: boolean
          email_daily_duties?: boolean
          email_digest_enabled?: boolean | null
          email_duty_assigned?: boolean | null
          email_duty_reminders?: boolean | null
          email_health_duties?: boolean
          email_incubation_duties?: boolean
          id?: string
          notify_cleaning_duties?: boolean
          notify_daily_duties?: boolean
          notify_health_duties?: boolean
          notify_incubation_duties?: boolean
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          duty_assigned?: boolean | null
          duty_overdue?: boolean | null
          duty_reminders?: boolean | null
          email_cleaning_duties?: boolean
          email_daily_duties?: boolean
          email_digest_enabled?: boolean | null
          email_duty_assigned?: boolean | null
          email_duty_reminders?: boolean | null
          email_health_duties?: boolean
          email_incubation_duties?: boolean
          id?: string
          notify_cleaning_duties?: boolean
          notify_daily_duties?: boolean
          notify_health_duties?: boolean
          notify_incubation_duties?: boolean
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string | null
          farm_id: string | null
          id: string
          is_read: boolean | null
          message: string | null
          read_at: string | null
          related_duty_instance_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          created_at?: string | null
          farm_id?: string | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          read_at?: string | null
          related_duty_instance_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string | null
          farm_id?: string | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          read_at?: string | null
          related_duty_instance_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_related_duty_instance_id_fkey"
            columns: ["related_duty_instance_id"]
            isOneToOne: false
            referencedRelation: "duty_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          permission_key: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          permission_key: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          permission_key?: string
        }
        Relationships: []
      }
      poultry_tips: {
        Row: {
          category: string
          content_markdown: string
          created_at: string | null
          created_by: string | null
          display_order: number | null
          featured_image_url: string | null
          helpful_count: number | null
          id: string
          is_featured: boolean | null
          is_published: boolean | null
          slug: string
          species_tags: string[] | null
          summary: string
          symptom_tags: string[] | null
          title: string
          updated_at: string | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content_markdown: string
          created_at?: string | null
          created_by?: string | null
          display_order?: number | null
          featured_image_url?: string | null
          helpful_count?: number | null
          id?: string
          is_featured?: boolean | null
          is_published?: boolean | null
          slug: string
          species_tags?: string[] | null
          summary: string
          symptom_tags?: string[] | null
          title: string
          updated_at?: string | null
          view_count?: number | null
        }
        Update: {
          category?: string
          content_markdown?: string
          created_at?: string | null
          created_by?: string | null
          display_order?: number | null
          featured_image_url?: string | null
          helpful_count?: number | null
          id?: string
          is_featured?: boolean | null
          is_published?: boolean | null
          slug?: string
          species_tags?: string[] | null
          summary?: string
          symptom_tags?: string[] | null
          title?: string
          updated_at?: string | null
          view_count?: number | null
        }
        Relationships: []
      }
      presale_inventory: {
        Row: {
          available_date: string | null
          brooder_batch_id: string | null
          created_at: string | null
          created_by_user_id: string
          description: string | null
          farm_breed_id: string
          farm_id: string
          id: string
          is_active: boolean | null
          notes: string | null
          one_month_price: number | null
          presale_price: number
          quantity_available: number
          quantity_reserved: number | null
          three_month_price: number | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          available_date?: string | null
          brooder_batch_id?: string | null
          created_at?: string | null
          created_by_user_id: string
          description?: string | null
          farm_breed_id: string
          farm_id: string
          id?: string
          is_active?: boolean | null
          notes?: string | null
          one_month_price?: number | null
          presale_price: number
          quantity_available?: number
          quantity_reserved?: number | null
          three_month_price?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          available_date?: string | null
          brooder_batch_id?: string | null
          created_at?: string | null
          created_by_user_id?: string
          description?: string | null
          farm_breed_id?: string
          farm_id?: string
          id?: string
          is_active?: boolean | null
          notes?: string | null
          one_month_price?: number | null
          presale_price?: number
          quantity_available?: number
          quantity_reserved?: number | null
          three_month_price?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presale_inventory_brooder_batch_id_fkey"
            columns: ["brooder_batch_id"]
            isOneToOne: false
            referencedRelation: "brooder_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presale_inventory_farm_breed_id_fkey"
            columns: ["farm_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presale_inventory_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presale_inventory_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          default_farm_id: string | null
          duty_streak_best: number | null
          duty_streak_current: number | null
          duty_streak_last_date: string | null
          email: string
          full_name: string | null
          id: string
          sidebar_state: Json | null
          total_duty_points: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          default_farm_id?: string | null
          duty_streak_best?: number | null
          duty_streak_current?: number | null
          duty_streak_last_date?: string | null
          email: string
          full_name?: string | null
          id: string
          sidebar_state?: Json | null
          total_duty_points?: number | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          default_farm_id?: string | null
          duty_streak_best?: number | null
          duty_streak_current?: number | null
          duty_streak_last_date?: string | null
          email?: string
          full_name?: string | null
          id?: string
          sidebar_state?: Json | null
          total_duty_points?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_default_farm_id_fkey"
            columns: ["default_farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_default_farm_id_fkey"
            columns: ["default_farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_codes: {
        Row: {
          asset_id: string
          asset_type: string
          code_data: string
          created_at: string | null
          created_by_user_id: string
          farm_id: string
          id: string
          label: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          asset_type: string
          code_data: string
          created_at?: string | null
          created_by_user_id: string
          farm_id: string
          id?: string
          label?: string | null
          updated_at?: string | null
        }
        Update: {
          asset_id?: string
          asset_type?: string
          code_data?: string
          created_at?: string | null
          created_by_user_id?: string
          farm_id?: string
          id?: string
          label?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qr_codes_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_codes_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_program_config: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          program_name: string
          tier1_reward_amount: number
          tier1_reward_type: string
          tier2_enabled: boolean | null
          tier2_reward_amount: number | null
          tier2_reward_type: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          program_name?: string
          tier1_reward_amount?: number
          tier1_reward_type?: string
          tier2_enabled?: boolean | null
          tier2_reward_amount?: number | null
          tier2_reward_type?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          program_name?: string
          tier1_reward_amount?: number
          tier1_reward_type?: string
          tier2_enabled?: boolean | null
          tier2_reward_amount?: number | null
          tier2_reward_type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      referral_rewards: {
        Row: {
          created_at: string | null
          id: string
          original_referring_farm_id: string | null
          referred_farm_id: string
          referring_farm_id: string
          reward_amount: number
          reward_type: string
          tier: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          original_referring_farm_id?: string | null
          referred_farm_id: string
          referring_farm_id: string
          reward_amount?: number
          reward_type: string
          tier?: number
        }
        Update: {
          created_at?: string | null
          id?: string
          original_referring_farm_id?: string | null
          referred_farm_id?: string
          referring_farm_id?: string
          reward_amount?: number
          reward_type?: string
          tier?: number
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_original_referring_farm_id_fkey"
            columns: ["original_referring_farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_original_referring_farm_id_fkey"
            columns: ["original_referring_farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_referred_farm_id_fkey"
            columns: ["referred_farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_referred_farm_id_fkey"
            columns: ["referred_farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_referring_farm_id_fkey"
            columns: ["referring_farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_referring_farm_id_fkey"
            columns: ["referring_farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string | null
          id: string
          permission_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          permission_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string | null
          id?: string
          permission_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          created_at: string | null
          farm_id: string
          id: string
          item_description: string | null
          item_type: string
          line_total: number
          price_per_unit: number
          quantity: number
          related_bird_id: string | null
          related_carton_id: string | null
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          id?: string
          item_description?: string | null
          item_type: string
          line_total: number
          price_per_unit: number
          quantity?: number
          related_bird_id?: string | null
          related_carton_id?: string | null
          sale_id: string
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          id?: string
          item_description?: string | null
          item_type?: string
          line_total?: number
          price_per_unit?: number
          quantity?: number
          related_bird_id?: string | null
          related_carton_id?: string | null
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_related_bird_id_fkey"
            columns: ["related_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_related_carton_id_fkey"
            columns: ["related_carton_id"]
            isOneToOne: false
            referencedRelation: "cartons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales_log"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_log: {
        Row: {
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          farm_id: string
          id: string
          is_multi_item: boolean | null
          item_description: string | null
          item_type: string
          notes: string | null
          payment_method: string | null
          payment_status: string | null
          price_per_unit: number
          quantity: number
          related_bird_id: string | null
          related_carton_id: string | null
          sale_date: string | null
          sold_by_user_id: string
          total_sale_amount: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          farm_id: string
          id?: string
          is_multi_item?: boolean | null
          item_description?: string | null
          item_type: string
          notes?: string | null
          payment_method?: string | null
          payment_status?: string | null
          price_per_unit: number
          quantity?: number
          related_bird_id?: string | null
          related_carton_id?: string | null
          sale_date?: string | null
          sold_by_user_id: string
          total_sale_amount: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          farm_id?: string
          id?: string
          is_multi_item?: boolean | null
          item_description?: string | null
          item_type?: string
          notes?: string | null
          payment_method?: string | null
          payment_status?: string | null
          price_per_unit?: number
          quantity?: number
          related_bird_id?: string | null
          related_carton_id?: string | null
          sale_date?: string | null
          sold_by_user_id?: string
          total_sale_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_log_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_log_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_log_related_bird_id_fkey"
            columns: ["related_bird_id"]
            isOneToOne: false
            referencedRelation: "farm_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_log_related_carton_id_fkey"
            columns: ["related_carton_id"]
            isOneToOne: false
            referencedRelation: "cartons"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_attributions: {
        Row: {
          created_at: string
          id: string
          landed_at: string | null
          landing_url: string | null
          referrer: string | null
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          landed_at?: string | null
          landing_url?: string | null
          referrer?: string | null
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          landed_at?: string | null
          landing_url?: string | null
          referrer?: string | null
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      smart_mode_usage: {
        Row: {
          created_at: string
          farm_id: string
          id: string
          month_key: string
          updated_at: string
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          farm_id: string
          id?: string
          month_key: string
          updated_at?: string
          usage_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          farm_id?: string
          id?: string
          month_key?: string
          updated_at?: string
          usage_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_mode_usage_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "smart_mode_usage_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      social_share_fragments: {
        Row: {
          created_at: string | null
          event_type: string
          fragment_type: string
          id: string
          text_template: string
          tone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type: string
          fragment_type: string
          id?: string
          text_template: string
          tone: string
        }
        Update: {
          created_at?: string | null
          event_type?: string
          fragment_type?: string
          id?: string
          text_template?: string
          tone?: string
        }
        Relationships: []
      }
      social_share_templates: {
        Row: {
          created_at: string | null
          description: string | null
          farm_id: string | null
          id: string
          is_active: boolean | null
          is_web3_compatible: boolean | null
          preview_image_url: string | null
          required_fields: Json | null
          sort_order: number | null
          template_json: Json | null
          template_key: string
          template_name: string
          template_text: string | null
          template_type: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          farm_id?: string | null
          id?: string
          is_active?: boolean | null
          is_web3_compatible?: boolean | null
          preview_image_url?: string | null
          required_fields?: Json | null
          sort_order?: number | null
          template_json?: Json | null
          template_key: string
          template_name: string
          template_text?: string | null
          template_type?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          farm_id?: string | null
          id?: string
          is_active?: boolean | null
          is_web3_compatible?: boolean | null
          preview_image_url?: string | null
          required_fields?: Json | null
          sort_order?: number | null
          template_json?: Json | null
          template_key?: string
          template_name?: string
          template_text?: string | null
          template_type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_share_templates_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_share_templates_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      station_duty_assignments: {
        Row: {
          assigned_user_id: string | null
          created_at: string | null
          farm_id: string
          id: string
          is_active: boolean | null
          station_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          created_at?: string | null
          farm_id: string
          id?: string
          is_active?: boolean | null
          station_id: string
          updated_at?: string | null
        }
        Update: {
          assigned_user_id?: string | null
          created_at?: string | null
          farm_id?: string
          id?: string
          is_active?: boolean | null
          station_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "station_duty_assignments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_duty_assignments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_duty_assignments_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: true
            referencedRelation: "feed_water_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      station_media: {
        Row: {
          created_at: string | null
          farm_id: string
          id: string
          is_primary: boolean | null
          media_type: string
          position_x: number | null
          position_y: number | null
          sort_order: number | null
          station_id: string
          storage_url: string
          updated_at: string | null
          uploaded_by_user_id: string
          zoom: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_id: string
          id?: string
          is_primary?: boolean | null
          media_type: string
          position_x?: number | null
          position_y?: number | null
          sort_order?: number | null
          station_id: string
          storage_url: string
          updated_at?: string | null
          uploaded_by_user_id: string
          zoom?: number | null
        }
        Update: {
          created_at?: string | null
          farm_id?: string
          id?: string
          is_primary?: boolean | null
          media_type?: string
          position_x?: number | null
          position_y?: number | null
          sort_order?: number | null
          station_id?: string
          storage_url?: string
          updated_at?: string | null
          uploaded_by_user_id?: string
          zoom?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "station_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_media_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_media_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "feed_water_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string | null
          features: Json | null
          id: string
          is_active: boolean
          max_birds: number | null
          max_breeds: number | null
          max_farms: number | null
          max_hosted_videos_per_bird: number | null
          max_housing: number | null
          max_profile_media: number | null
          max_scheduled_duties_per_week: number | null
          max_team_members: number | null
          plan_name: string
          price_monthly: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean
          max_birds?: number | null
          max_breeds?: number | null
          max_farms?: number | null
          max_hosted_videos_per_bird?: number | null
          max_housing?: number | null
          max_profile_media?: number | null
          max_scheduled_duties_per_week?: number | null
          max_team_members?: number | null
          plan_name: string
          price_monthly?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean
          max_birds?: number | null
          max_breeds?: number | null
          max_farms?: number | null
          max_hosted_videos_per_bird?: number | null
          max_housing?: number | null
          max_profile_media?: number | null
          max_scheduled_duties_per_week?: number | null
          max_team_members?: number | null
          plan_name?: string
          price_monthly?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      super_admins: {
        Row: {
          granted_at: string | null
          granted_by: string | null
          id: string
          is_active: boolean | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          is_active?: boolean | null
          user_id: string
        }
        Update: {
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          is_active?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
      upgrade_pricing: {
        Row: {
          created_at: string | null
          credit_cost: number | null
          description: string | null
          feature_key: string
          feature_name: string
          id: string
          is_active: boolean | null
          module_key: string | null
          monthly_price: string
          sort_order: number | null
          updated_at: string | null
          yearly_price: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          credit_cost?: number | null
          description?: string | null
          feature_key: string
          feature_name: string
          id?: string
          is_active?: boolean | null
          module_key?: string | null
          monthly_price: string
          sort_order?: number | null
          updated_at?: string | null
          yearly_price: string
        }
        Update: {
          created_at?: string | null
          credit_cost?: number | null
          description?: string | null
          feature_key?: string
          feature_name?: string
          id?: string
          is_active?: boolean | null
          module_key?: string | null
          monthly_price?: string
          sort_order?: number | null
          updated_at?: string | null
          yearly_price?: string
        }
        Relationships: [
          {
            foreignKeyName: "upgrade_pricing_module_key_fkey"
            columns: ["module_key"]
            isOneToOne: false
            referencedRelation: "feature_modules"
            referencedColumns: ["module_key"]
          },
        ]
      }
      user_credits: {
        Row: {
          amount: number
          created_at: string | null
          farm_id: string | null
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string | null
          farm_id?: string | null
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          farm_id?: string | null
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_credits_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_credits_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      user_subscriptions: {
        Row: {
          created_at: string | null
          end_date: string | null
          id: string
          payment_status: string | null
          plan_id: string
          start_date: string
          status: string
          stripe_subscription_id: string | null
          trial_ends_at: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          end_date?: string | null
          id?: string
          payment_status?: string | null
          plan_id: string
          start_date?: string
          status?: string
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          end_date?: string | null
          id?: string
          payment_status?: string | null
          plan_id?: string
          start_date?: string
          status?: string
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_training_logs: {
        Row: {
          available_boxes: string[] | null
          available_cartons: string[] | null
          available_colors: string[] | null
          confidence_score: number | null
          correction_type: string | null
          created_at: string
          duration_ms: number | null
          farm_id: string
          final_commands: Json | null
          id: string
          parse_mode: string
          parsed_commands: Json | null
          raw_transcript: string
          session_id: string | null
          user_id: string
          was_corrected: boolean | null
        }
        ComputedFields: never
        Insert: {
          available_boxes?: string[] | null
          available_cartons?: string[] | null
          available_colors?: string[] | null
          confidence_score?: number | null
          correction_type?: string | null
          created_at?: string
          duration_ms?: number | null
          farm_id: string
          final_commands?: Json | null
          id?: string
          parse_mode?: string
          parsed_commands?: Json | null
          raw_transcript: string
          session_id?: string | null
          user_id: string
          was_corrected?: boolean | null
        }
        Update: {
          available_boxes?: string[] | null
          available_cartons?: string[] | null
          available_colors?: string[] | null
          confidence_score?: number | null
          correction_type?: string | null
          created_at?: string
          duration_ms?: number | null
          farm_id?: string
          final_commands?: Json | null
          id?: string
          parse_mode?: string
          parsed_commands?: Json | null
          raw_transcript?: string
          session_id?: string | null
          user_id?: string
          was_corrected?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_training_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_training_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_training_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_training_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      egg_freshness_analytics: {
        Row: {
          collection_date: string | null
          days_old: number | null
          days_until_expiry: number | null
          egg_count: number | null
          farm_id: string | null
          guessed_farm_breed_id: string | null
          is_for_incubation: boolean | null
          needs_transition: boolean | null
          shell_color: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_guessed_farm_breed_id_fkey"
            columns: ["guessed_farm_breed_id"]
            isOneToOne: false
            referencedRelation: "farm_breeds"
            referencedColumns: ["id"]
          },
        ]
      }
      egg_status_summary: {
        Row: {
          farm_id: string | null
          for_incubation: number | null
          fresh_eggs: number | null
          needs_transition: number | null
          status: string | null
          total_eggs: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eggs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms_public_info"
            referencedColumns: ["id"]
          },
        ]
      }
      farms_public_info: {
        Row: {
          created_at: string | null
          farm_name: string | null
          id: string | null
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          farm_name?: string | null
          id?: string | null
          timezone?: string | null
        }
        Update: {
          created_at?: string | null
          farm_name?: string | null
          id?: string | null
          timezone?: string | null
        }
        Relationships: []
      }
      profiles_public: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          duty_streak_best: number | null
          duty_streak_current: number | null
          full_name: string | null
          id: string | null
          total_duty_points: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          duty_streak_best?: number | null
          duty_streak_current?: number | null
          full_name?: string | null
          id?: string | null
          total_duty_points?: number | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          duty_streak_best?: number | null
          duty_streak_current?: number | null
          full_name?: string | null
          id?: string | null
          total_duty_points?: number | null
        }
        Relationships: []
      }
      user_subscriptions_safe: {
        Row: {
          created_at: string | null
          end_date: string | null
          id: string | null
          payment_status: string | null
          plan_id: string | null
          start_date: string | null
          status: string | null
          trial_ends_at: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          end_date?: string | null
          id?: string | null
          payment_status?: string | null
          plan_id?: string | null
          start_date?: string | null
          status?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          end_date?: string | null
          id?: string | null
          payment_status?: string | null
          plan_id?: string | null
          start_date?: string | null
          status?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_farm_invitation: { Args: { _token: string }; Returns: Json }
      auto_transition_old_eggs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_farm_by_referral_code: {
        Args: { _code: string }
        Returns: {
          farm_name: string
          id: string
        }[]
      }
      get_farm_id_from_asset_path: { Args: { path: string }; Returns: string }
      get_farm_referral_stats: { Args: { _farm_id: string }; Returns: Json }
      get_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          email: string
          expires_at: string
          farm_id: string
          farm_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          status: string
        }[]
      }
      get_public_farm_name: { Args: { _farm_id: string }; Returns: string }
      get_public_founding_slots: {
        Args: Record<PropertyKey, never>
        Returns: {
          claimed_count: number
          total_slots: number
        }[]
      }
      get_user_farm_role: {
        Args: { _farm_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      increment_smart_mode_usage: {
        Args: { _farm_id: string }
        Returns: number
      }
      is_super_admin: { Args: { _user_id?: string }; Returns: boolean }
      process_referral: {
        Args: { _new_farm_id: string; _referral_code: string }
        Returns: Json
      }
      unlock_feature_with_credits: {
        Args: { p_farm_id: string; p_feature_key: string; p_user_id: string }
        Returns: boolean
      }
      user_has_any_farm_role: {
        Args: {
          _farm_id: string
          _roles: Database["public"]["Enums"]["app_role"][]
        }
        Returns: boolean
      }
      user_has_duty_permission: {
        Args: { _farm_id: string; _permission_key: string }
        Returns: boolean
      }
      user_has_farm_access: { Args: { _farm_id: string }; Returns: boolean }
      user_has_farm_permission: {
        Args: { _farm_id: string; _permission_key: string }
        Returns: boolean
      }
      user_has_farm_role: {
        Args: {
          _farm_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      user_has_media_permission: {
        Args: { _farm_id: string }
        Returns: boolean
      }
      user_owns_farm: { Args: { _farm_id: string }; Returns: boolean }
      users_share_farm: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "owner"
        | "admin"
        | "manager"
        | "farm_hand"
        | "contractor"
        | "recruit"
        | "sponsor"
        | "customer"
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
    Enums: {
      app_role: [
        "owner",
        "admin",
        "manager",
        "farm_hand",
        "contractor",
        "recruit",
        "sponsor",
        "customer",
      ],
    },
  },
} as const
