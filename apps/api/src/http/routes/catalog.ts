import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Container } from '../../container.js';

const categorySchema = z.object({ id: z.uuid(), slug: z.string(), name: z.string() });

const productSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  brand: z.string(),
  description: z.string(),
  priceCents: z.int(),
  stock: z.int(),
  imageUrl: z.string().nullable(),
  category: categorySchema,
});

export const catalogRoutes =
  ({ useCases }: Container): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(
      '/categories',
      {
        schema: {
          tags: ['catálogo'],
          summary: 'Lista as categorias',
          response: { 200: z.object({ items: z.array(categorySchema) }) },
        },
      },
      async () => ({ items: await useCases.listCategories.execute() }),
    );

    app.get(
      '/products',
      {
        schema: {
          tags: ['catálogo'],
          summary: 'Lista produtos ativos com filtro, busca e paginação',
          querystring: z.object({
            category: z.string().trim().min(1).optional(),
            search: z.string().trim().min(1).max(100).optional(),
            page: z.coerce.number().int().min(1).default(1),
            pageSize: z.coerce.number().int().min(1).max(50).default(12),
          }),
          response: {
            200: z.object({
              items: z.array(productSchema),
              page: z.int(),
              pageSize: z.int(),
              total: z.int(),
              totalPages: z.int(),
            }),
          },
        },
      },
      async (request) => {
        const { category, search, page, pageSize } = request.query;
        return useCases.listProducts.execute({ categorySlug: category, search, page, pageSize });
      },
    );

    app.get(
      '/products/:slug',
      {
        schema: {
          tags: ['catálogo'],
          summary: 'Detalhe de um produto',
          params: z.object({ slug: z.string().min(1).max(120) }),
          response: { 200: z.object({ product: productSchema }) },
        },
      },
      async (request) => ({ product: await useCases.getProduct.execute(request.params.slug) }),
    );
  };
