import "server-only";
import type { AppSupabaseClient } from "@/lib/supabase/server";
import { AdminOrderRepository } from "@/repositories/admin-order-repository";
import { AdminProductRepository } from "@/repositories/admin-product-repository";
import { AdminOrderService } from "@/services/admin/admin-order-service";
import { AdminProductService } from "@/services/admin/admin-product-service";
import { SupabaseProductImageStorage } from "@/services/admin/product-image-storage";
import { StripePaymentGateway } from "@/services/payments/stripe-payment-gateway";

/** Composition root for the admin area: wires concrete infrastructure into services. */
export function createAdminProductService(client: AppSupabaseClient): AdminProductService {
  return new AdminProductService(
    new AdminProductRepository(client),
    new SupabaseProductImageStorage(client),
  );
}

export function createAdminOrderService(client: AppSupabaseClient): AdminOrderService {
  return new AdminOrderService(new AdminOrderRepository(client), new StripePaymentGateway());
}
