import type { ProductRepository } from '../../ports/product-repository.js';

export class ListCategories {
  constructor(private readonly products: ProductRepository) {}

  execute() {
    return this.products.listCategories();
  }
}
