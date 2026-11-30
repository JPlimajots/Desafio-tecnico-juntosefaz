import { NotFoundError } from '../../../domain/errors.js';
import type { ProductRepository } from '../../ports/product-repository.js';

export class GetProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(slug: string) {
    const product = await this.products.findActiveBySlug(slug);
    if (!product) throw new NotFoundError('Produto');
    return product;
  }
}
