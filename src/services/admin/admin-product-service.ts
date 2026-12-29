import "server-only";
import type {
  AdminProductRepository,
  NewProductInput,
  ProductPatch,
} from "@/repositories/admin-product-repository";
import type { ImageStorage } from "@/services/admin/product-image-storage";

/** Admin catalogue and stock use cases. Authorisation is enforced by the caller and RLS/RPCs. */
export class AdminProductService {
  constructor(
    private readonly products: AdminProductRepository,
    private readonly images: ImageStorage,
  ) {}

  create(input: NewProductInput): Promise<string> {
    return this.products.create(input);
  }

  update(productId: string, patch: ProductPatch): Promise<void> {
    return this.products.update(productId, patch);
  }

  setActive(productId: string, active: boolean): Promise<void> {
    return this.products.update(productId, { active });
  }

  /** Applies a signed stock delta with a mandatory reason; returns the new on-hand quantity. */
  adjustStock(productId: string, delta: number, reason: string): Promise<number> {
    return this.products.adjustStock(productId, delta, reason.trim());
  }

  /**
   * Upload a new image, point the product at it, then delete the previous
   * object. Orphaned objects are cleaned up best-effort and never mask the
   * outcome the admin sees.
   */
  async replaceImage(productId: string, file: File): Promise<string> {
    const previous = await this.products.getImagePath(productId);
    const path = await this.images.upload(productId, file);

    try {
      await this.products.setImagePath(productId, path);
    } catch (error) {
      await this.removeQuietly(path, productId);
      throw error;
    }

    if (previous && previous !== path) await this.removeQuietly(previous, productId);
    return path;
  }

  private async removeQuietly(path: string, productId: string): Promise<void> {
    try {
      await this.images.remove(path);
    } catch (error) {
      console.error("[admin] product image cleanup failed", { productId, path, error });
    }
  }
}
