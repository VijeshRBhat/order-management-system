/**
 * Database types for the Supabase client, kept in sync with
 * supabase/migrations by hand (regenerate with `npm run db:types` when a
 * linked project is available).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AppRole = "customer" | "admin";
export type OrderStatus = "pending_payment" | "paid" | "fulfilled" | "cancelled" | "refunded";
export type StockMovementReason =
  | "initial_stock"
  | "admin_adjustment"
  | "order_reserved"
  | "order_released";
export type StatusChangeSource = "customer" | "admin" | "stripe_webhook" | "system";
export type StripeEventOutcome = "applied" | "noop" | "conflict" | "ignored";
export type StripeEventAction = "mark_paid" | "cancel" | "mark_refunded" | "none";
export type ApplyStripeEventResult = StripeEventOutcome | "duplicate";
export type AdminRequestRefundResult = "requested" | "already_refunded";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string | null;
          role: AppRole;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: { display_name?: string | null };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          sku: string;
          name: string;
          description: string;
          price_minor: number;
          currency: string;
          image_path: string | null;
          active: boolean;
          category_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: {
          sku?: string;
          name?: string;
          description?: string;
          price_minor?: number;
          image_path?: string | null;
          active?: boolean;
          category_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          slug: string;
          name: string;
          description?: string;
          sort_order?: number;
        };
        Update: {
          slug?: string;
          name?: string;
          description?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      inventory: {
        Row: { product_id: string; on_hand: number; updated_at: string };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          user_id: string;
          customer_email: string;
          status: OrderStatus;
          currency: string;
          total_minor: number;
          stripe_checkout_session_id: string | null;
          stripe_payment_intent_id: string | null;
          stripe_refund_id: string | null;
          refund_requested_at: string | null;
          reservation_expires_at: string;
          expiry_checked_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          sku: string;
          product_name: string;
          unit_price_minor: number;
          quantity: number;
          line_total_minor: number;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      order_status_history: {
        Row: {
          id: number;
          order_id: string;
          from_status: OrderStatus | null;
          to_status: OrderStatus;
          source: StatusChangeSource;
          actor_id: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      stock_movements: {
        Row: {
          id: number;
          product_id: string;
          delta: number;
          on_hand_after: number;
          reason: StockMovementReason;
          reference: string | null;
          note: string | null;
          actor_id: string | null;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      stripe_events: {
        Row: {
          id: string;
          type: string;
          order_id: string | null;
          outcome: StripeEventOutcome;
          processed_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      get_storefront_products: {
        Args: { p_product_ids?: string[] | null };
        Returns: {
          id: string;
          sku: string;
          name: string;
          description: string;
          price_minor: number;
          currency: string;
          image_path: string | null;
          available: number;
          category_slug: string | null;
          category_name: string | null;
        }[];
      };
      create_order: {
        Args: { p_items: Json };
        Returns: {
          order_id: string;
          total_minor: number;
          currency: string;
          reservation_expires_at: string;
        }[];
      };
      attach_checkout_session: {
        Args: { p_order_id: string; p_session_id: string };
        Returns: undefined;
      };
      cancel_order_system: {
        Args: {
          p_order_id: string;
          p_note: string;
          p_payment_intent_id?: string | null;
          p_source?: "system" | "customer";
          p_actor?: string | null;
        };
        Returns: string;
      };
      defer_expiry_check: { Args: { p_order_ids: string[] }; Returns: undefined };
      is_stripe_event_processed: { Args: { p_event_id: string }; Returns: boolean };
      apply_stripe_event: {
        Args: {
          p_event_id: string;
          p_event_type: string;
          p_order_id: string | null;
          p_action: StripeEventAction;
          p_payment_intent_id?: string | null;
          p_amount_minor?: number | null;
          p_currency?: string | null;
        };
        Returns: ApplyStripeEventResult;
      };
      admin_create_product: {
        Args: {
          p_sku: string;
          p_name: string;
          p_description: string;
          p_price_minor: number;
          p_initial_stock: number;
          p_active?: boolean;
          p_image_path?: string | null;
        };
        Returns: string;
      };
      admin_adjust_stock: {
        Args: { p_product_id: string; p_delta: number; p_note: string };
        Returns: number;
      };
      admin_update_order_status: {
        Args: { p_order_id: string; p_to: OrderStatus; p_note?: string | null };
        Returns: string;
      };
      admin_request_refund: {
        Args: { p_order_id: string };
        Returns: AdminRequestRefundResult;
      };
      admin_record_refund_request: {
        Args: { p_order_id: string; p_refund_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: AppRole;
      order_status: OrderStatus;
      stock_movement_reason: StockMovementReason;
      status_change_source: StatusChangeSource;
    };
    CompositeTypes: Record<never, never>;
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
