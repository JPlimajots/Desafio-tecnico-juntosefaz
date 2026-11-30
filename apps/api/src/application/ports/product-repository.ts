export interface Category {
  id: string;
  slug: string;
  name: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
  category: Category;
}

export interface ProductFilters {
  categorySlug?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface ProductRepository {
  /** Lista só produtos ativos, já paginados. */
  list(filters: ProductFilters): Promise<{ items: Product[]; total: number }>;
  findActiveBySlug(slug: string): Promise<Product | null>;
    findActiveByIds(ids: string[]): Promise<Product[]>;
  listCategories(): Promise<Category[]>;
}
