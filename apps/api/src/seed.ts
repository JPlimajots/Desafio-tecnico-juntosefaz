/**
 * Popula o catálogo com categorias e instrumentos de exemplo.
 * É idempotente (upsert por slug), então pode rodar várias vezes sem duplicar dados.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const categories = [
  { slug: 'cordas', name: 'Cordas' },
  { slug: 'teclas', name: 'Teclas' },
  { slug: 'percussao', name: 'Percussão' },
  { slug: 'sopro', name: 'Sopro' },
  { slug: 'acessorios', name: 'Acessórios' },
] as const;

type CategorySlug = (typeof categories)[number]['slug'];

const products: Array<{
  slug: string;
  name: string;
  brand: string;
  description: string;
  priceCents: number;
  stock: number;
  category: CategorySlug;
}> = [
  {
    slug: 'violao-folk-eletroacustico-aco',
    name: 'Violão Folk Eletroacústico Aço',
    brand: 'Aurora',
    description: 'Tampo em abeto, cordas de aço e captação ativa com afinador embutido.',
    priceCents: 129_900,
    stock: 8,
    category: 'cordas',
  },
  {
    slug: 'guitarra-stratocaster-sunburst',
    name: 'Guitarra Modelo Strato Sunburst',
    brand: 'Valvetone',
    description: 'Corpo em amieiro, três captadores single coil e ponte vintage.',
    priceCents: 289_900,
    stock: 5,
    category: 'cordas',
  },
  {
    slug: 'contrabaixo-4-cordas-jazz',
    name: 'Contrabaixo 4 Cordas Jazz',
    brand: 'Valvetone',
    description: 'Braço em maple, dois captadores e timbre versátil para qualquer estilo.',
    priceCents: 249_000,
    stock: 4,
    category: 'cordas',
  },
  {
    slug: 'ukulele-concert-mogno',
    name: 'Ukulele Concert Mogno',
    brand: 'Aurora',
    description: 'Ukulele concert em mogno com cordas Aquila e bag acolchoada.',
    priceCents: 42_900,
    stock: 15,
    category: 'cordas',
  },
  {
    slug: 'teclado-arranjador-61-teclas',
    name: 'Teclado Arranjador 61 Teclas',
    brand: 'Sonata',
    description: '61 teclas sensitivas, 600 timbres e conexão USB-MIDI.',
    priceCents: 189_900,
    stock: 6,
    category: 'teclas',
  },
  {
    slug: 'piano-digital-88-teclas',
    name: 'Piano Digital 88 Teclas Pesadas',
    brand: 'Sonata',
    description: 'Martelos graduados, polifonia de 192 notas e móvel incluso.',
    priceCents: 459_000,
    stock: 3,
    category: 'teclas',
  },
  {
    slug: 'controlador-midi-25-teclas',
    name: 'Controlador MIDI 25 Teclas',
    brand: 'Pulse',
    description: 'Compacto, com 8 pads sensitivos e 8 knobs assignáveis.',
    priceCents: 69_900,
    stock: 12,
    category: 'teclas',
  },
  {
    slug: 'bateria-acustica-5-pecas',
    name: 'Bateria Acústica 5 Peças',
    brand: 'Thunder',
    description: 'Cascos em basswood, ferragens completas e pratos de iniciação.',
    priceCents: 399_000,
    stock: 2,
    category: 'percussao',
  },
  {
    slug: 'cajon-eletroacustico',
    name: 'Cajón Eletroacústico',
    brand: 'Thunder',
    description: 'Esteira regulável e captação para shows ao vivo.',
    priceCents: 58_900,
    stock: 10,
    category: 'percussao',
  },
  {
    slug: 'saxofone-alto-laqueado',
    name: 'Saxofone Alto Laqueado',
    brand: 'Brisa',
    description: 'Afinação em Mi bemol, acabamento laqueado e case rígido.',
    priceCents: 349_000,
    stock: 3,
    category: 'sopro',
  },
  {
    slug: 'flauta-transversal-prata',
    name: 'Flauta Transversal Banhada a Prata',
    brand: 'Brisa',
    description: '16 chaves, pé em Dó e estojo com limpador.',
    priceCents: 149_000,
    stock: 4,
    category: 'sopro',
  },
  {
    slug: 'kit-cordas-afinador-palhetas',
    name: 'Kit Cordas, Afinador e Palhetas',
    brand: 'Pulse',
    description: 'Jogo de cordas 0.10, afinador clip cromático e 12 palhetas.',
    priceCents: 8_990,
    stock: 50,
    category: 'acessorios',
  },
  {
    slug: 'pedal-overdrive-classic',
    name: 'Pedal Overdrive Classic',
    brand: 'Valvetone',
    description: 'Overdrive valvulado em pedal, true bypass e alimentação 9V.',
    priceCents: 39_900,
    stock: 0,
    category: 'acessorios',
  },
];

async function main() {
  const categoryIds = new Map<CategorySlug, string>();
  for (const category of categories) {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name },
      create: category,
    });
    categoryIds.set(category.slug, saved.id);
  }

  for (const { category, ...product } of products) {
    const categoryId = categoryIds.get(category);
    if (!categoryId) throw new Error(`Categoria não encontrada: ${category}`);
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: { ...product, categoryId },
      create: { ...product, categoryId },
    });
  }

  console.log(`Seed concluído: ${categories.length} categorias e ${products.length} produtos.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
