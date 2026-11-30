import type { ProductFilters, ProductRepository } from '../../ports/product-repository.js';

export class ListProducts {
  constructor(private readonly products: ProductRepository) {}

  async execute(filters: ProductFilters) {
    const { items, total } = await this.products.list(filters);
    return {
      items,
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    };
  }
}
