export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};
type Timestamps = { created_at: string; updated_at: string };

export type FlowerRow = {
  id: string;
  name: string;
  flower_type: string;
  colour: string;
  photo_path: string;
  preview_image_path: string | null;
  preview_scale: number | null;
  unit_price_minor: number;
  is_available: boolean;
  max_stems_per_day: number | null;
  version: number;
} & Timestamps;

export type DeliveryZoneRow = {
  id: string;
  name: string;
  areas: string[];
  fee_minor: number;
  is_active: boolean;
} & Timestamps;

export type WrappingOptionRow = {
  id: string;
  name: string;
  photo_path: string;
  preview_image_path: string | null;
  price_minor: number | null;
  is_active: boolean;
} & Timestamps;

export type ReadyMadeBouquetRow = {
  id: string;
  name: string;
  description: string;
  photo_path: string;
  wrapping_option_id: string;
  is_active: boolean;
} & Timestamps;

export type ReadyMadeBouquetItemRow = {
  id: string;
  bouquet_id: string;
  flower_id: string;
  quantity: number;
};

export type Database = {
  public: {
    Tables: {
      flowers: Table<FlowerRow, Omit<FlowerRow, "id" | "created_at" | "updated_at" | "version"> & { id?: string; created_at?: string; updated_at?: string; version?: number }>;
      wrapping_options: Table<
        WrappingOptionRow,
        { id?: string; name: string; photo_path: string; preview_image_path?: string | null; price_minor?: number | null; is_active?: boolean; created_at?: string; updated_at?: string }
      >;
      ready_made_bouquets: Table<
        ReadyMadeBouquetRow,
        { id?: string; name: string; description: string; photo_path: string; wrapping_option_id: string; is_active?: boolean; created_at?: string; updated_at?: string }
      >;
      ready_made_bouquet_items: Table<
        ReadyMadeBouquetItemRow,
        { id?: string; bouquet_id: string; flower_id: string; quantity: number }
      >;
      delivery_zones: Table<
        DeliveryZoneRow,
        { id?: string; name: string; areas?: string[]; fee_minor: number; is_active?: boolean; created_at?: string; updated_at?: string }
      >;
      time_slots: Table<
        { id: string; label: string; start_time: string; end_time: string; is_active: boolean } & Timestamps,
        { id?: string; label: string; start_time: string; end_time: string; is_active?: boolean; created_at?: string; updated_at?: string }
      >;
      delivery_slot_inventory: Table<
        { delivery_date: string; slot_id: string; capacity: number; reserved_count: number },
        { delivery_date: string; slot_id: string; capacity: number; reserved_count?: number }
      >;
      orders: Table<
        { id: string; order_number: number; idempotency_key: string; tracking_token_hash: string; customer_name: string; phone: string; email: string; address: string; zone_id: string | null; zone_name_snapshot: string; delivery_date: string; slot_id: string | null; slot_label_snapshot: string; wrapping_name_snapshot: string | null; wrapping_price_minor: number; service_charge_minor: number; card_message: string | null; order_note: string | null; flowers_total_minor: number; wrapping_service_charge_minor: number; delivery_fee_minor: number; grand_total_minor: number; currency: string; payment_method: string; payment_status: string; order_status: string; is_gift: boolean; recipient_name: string | null; recipient_phone: string | null; payment_expires_at: string | null; paid_at: string | null; receipt_path: string | null; receipt_uploaded_at: string | null; payment_note: string | null } & Timestamps,
        { id?: string; order_number?: never; idempotency_key: string; tracking_token_hash: string; customer_name: string; phone: string; email: string; address: string; zone_id?: string | null; zone_name_snapshot: string; delivery_date: string; slot_id: string | null; slot_label_snapshot: string; wrapping_name_snapshot?: string | null; wrapping_price_minor?: number; service_charge_minor?: number; card_message?: string | null; order_note?: string | null; flowers_total_minor: number; wrapping_service_charge_minor: number; delivery_fee_minor: number; grand_total_minor: number; currency?: string; payment_method?: string; payment_status?: string; order_status?: string; is_gift?: boolean; recipient_name?: string | null; recipient_phone?: string | null; payment_expires_at?: string | null; paid_at?: string | null; receipt_path?: string | null; receipt_uploaded_at?: string | null; payment_note?: string | null; created_at?: string; updated_at?: string }
      >;
      order_items: Table<
        { id: string; order_id: string; flower_id: string | null; flower_name_snapshot: string; flower_colour_snapshot: string | null; flower_type_snapshot: string | null; quantity: number; unit_price_minor: number; line_total_minor: number; created_at: string; updated_at: string },
        { id?: string; order_id: string; flower_id?: string | null; flower_name_snapshot: string; flower_colour_snapshot?: string | null; flower_type_snapshot?: string | null; quantity: number; unit_price_minor: number; line_total_minor: number; created_at?: string; updated_at?: string }
      >;
      settings: Table<
        { singleton: boolean; daily_order_limit: number; day_before_cutoff: string; service_charge_mode: string; service_charge_value: number; timezone: string; updated_at: string },
        { singleton?: boolean; daily_order_limit: number; day_before_cutoff: string; service_charge_mode: string; service_charge_value: number; timezone?: string; updated_at?: string }
      >;
      admins: Table<
        { user_id: string; email: string; role: string; is_active: boolean } & Timestamps,
        { user_id: string; email: string; role?: string; is_active?: boolean; created_at?: string; updated_at?: string }
      >;
      daily_order_counts: Table<{ delivery_date: string; order_count: number; updated_at: string }, { delivery_date: string; order_count?: number; updated_at?: string }>;
      flower_daily_limits: Table<{ delivery_date: string; flower_id: string; max_stems: number; ordered_stems: number }, { delivery_date: string; flower_id: string; max_stems: number; ordered_stems?: number }>;
      bank_account: Table<
        { singleton: boolean; is_enabled: boolean; bank_name: string; branch: string; account_name: string; account_number: string; updated_at: string },
        { singleton?: boolean; is_enabled?: boolean; bank_name: string; branch: string; account_name: string; account_number: string; updated_at?: string }
      >;
      payment_events: Table<
        { id: string; order_id: string; provider: string; provider_payment_id: string; status_code: number; amount_minor: number; currency: string; method: string | null; status_message: string | null; outcome: string; created_at: string },
        { id?: string; order_id: string; provider?: string; provider_payment_id?: string; status_code: number; amount_minor: number; currency: string; method?: string | null; status_message?: string | null; outcome: string; created_at?: string }
      >;
      email_outbox: Table<
        { id: string; order_id: string; kind: string; status: "pending" | "sending" | "sent" | "failed"; attempts: number; last_error: string | null; tracking_token: string | null; next_attempt_at: string; created_at: string; updated_at: string },
        { id?: string; order_id: string; kind: string; status?: "pending" | "sending" | "sent" | "failed"; attempts?: number; last_error?: string | null; tracking_token?: string | null; next_attempt_at?: string; created_at?: string; updated_at?: string }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      quote_bouquet: { Args: { p_items: Json; p_wrapping_id: string | null; p_zone_id: string }; Returns: Json };
      get_available_delivery_slots: { Args: { p_delivery_date: string }; Returns: Json };
      place_bouquet_order: { Args: { p_items: Json; p_wrapping_id: string | null; p_zone_id: string; p_delivery_date: string; p_slot_id: string; p_customer_name: string; p_phone: string; p_email: string; p_address: string; p_card_message: string | null; p_idempotency_key: string; p_tracking_token: string; p_expected_total_minor: number; p_payment_method?: string; p_is_gift?: boolean; p_recipient_name?: string | null; p_recipient_phone?: string | null }; Returns: Json };
      get_online_payment_request: { Args: { p_tracking_token: string }; Returns: Json };
      record_payhere_notification: { Args: { p_order_number: number; p_payment_id: string; p_status_code: number; p_amount_minor: number; p_currency: string; p_method: string; p_status_message: string }; Returns: string };
      bank_transfer_available: { Args: Record<string, never>; Returns: boolean };
      get_bank_transfer: { Args: { p_tracking_token: string }; Returns: Json };
      submit_transfer_receipt: { Args: { p_tracking_token: string; p_receipt_path: string }; Returns: Json };
      admin_review_bank_transfer: { Args: { p_order_id: string; p_receipt_path: string; p_approve: boolean; p_note: string | null }; Returns: Json };
      admin_mark_order_refunded: { Args: { p_order_number: number }; Returns: boolean };
      track_order_by_number: { Args: { p_order_number: number; p_phone: string }; Returns: Json };
      track_order_by_token: { Args: { p_tracking_token: string }; Returns: Json };
      admin_set_order_status: { Args: { p_order_id: string; p_expected_status: string; p_new_status: string }; Returns: Json };
      queue_order_confirmation: { Args: { p_tracking_token: string }; Returns: undefined };
      claim_order_emails: { Args: { p_limit: number }; Returns: Json };
      finish_order_email: { Args: { p_id: string; p_error: string | null }; Returns: undefined };
      admin_save_settings: { Args: { p_daily_order_limit: number; p_day_before_cutoff: string; p_service_charge_mode: string; p_service_charge_value: number; p_expected_updated_at: string | null }; Returns: Json };
      admin_shopping_list: { Args: { p_delivery_date: string }; Returns: Array<{ flower_name: string; flower_colour: string | null; flower_type: string | null; total_stems: number; stems_to_buy: number; order_count: number }> };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<Name extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][Name]["Row"];
