import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  ProductFilters,
  ProductRepository,
} from '../../../application/ports/product-repository.js';

const productSelect = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  description: true,
  priceCents: true,
  stock: true,
  imageUrl: true,
  category: { select: { id: true, slug: true, name: true } },
} satisfies Prisma.ProductSelect;

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list({ categorySlug, search, page, pageSize }: ProductFilters) {
    const where: Prisma.ProductWhereInput = {
      active: true,
      ...(categorySlug && { category: { slug: categorySlug } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { brand: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    // As duas consultas rodam numa transação para total e itens enxergarem o mesmo estado.
    const [total, items] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        select: productSelect,
        orderBy: [{ name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { items, total };
  }

  findActiveBySlug(slug: string) {
    return this.prisma.product.findFirst({
      where: { slug, active: true },
      select: productSelect,
    });
  }

  listCategories() {
    return this.prisma.category.findMany({
      select: { id: true, slug: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  findActiveByIds(ids: string[]) {
    return this.prisma.product.findMany({
      where: { id: { in: ids }, active: true },
      select: productSelect,
    });
  }
}

