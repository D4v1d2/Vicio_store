const storefront = {
  brand: {
    name: 'Vicio Store',
    tagline: 'Lenceria, corseteria y looks after dark con stock real.'
  },
  hero: {
    eyebrow: 'Lenceria premium / only adults / compra discreta',
    title: 'Lenceria, corsets y sets after dark para una noche con presencia.',
    description:
      'Descubre piezas sensuales, siluetas marcadas y textiles suaves en una boutique pensada para comprar con calma, filtrar facil y elegir tu look favorito sin ruido.',
    primaryCta: 'Explorar lenceria',
    secondaryCta: 'Ver sets y promos'
  },
  categories: [
    {
      id: 1,
      name: 'Bodies',
      description: 'Bodies de encaje, mesh y cortes ceñidos.'
    },
    {
      id: 2,
      name: 'Lingerie Sets',
      description: 'Conjuntos de bra, panty y liguero para noches largas.'
    },
    {
      id: 3,
      name: 'Corseteria',
      description: 'Corsets y bustiers para marcar silueta.'
    },
    {
      id: 4,
      name: 'Nightwear',
      description: 'Batas, vestidos satinados y piezas para after dark.'
    }
  ],
  promotions: {
    code: 'VELVET10',
    title: '10% off en tu primer set after dark',
    message: 'Aprovecha esta promo en tu primer pedido y haz tu compra con un toque extra de tentacion.'
  },
  products: [
    {
      productId: 101,
      categoryId: 1,
      category: 'Bodies',
      name: 'Velvet Temptation Body',
      description:
        'Body de mesh y encaje con paneles transluidos, escote profundo y ajuste sculpt.',
      material: 'Encaje suave, mesh elastico y velvet stretch',
      care: 'Lavar a mano con agua fria y secar en plano para proteger el encaje.',
      priceFrom: 1299,
      badge: 'Best seller',
      mood: 'Sensual y dominante',
      image:
        'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=80',
      variants: [
        { sku: 'VV-BLK-S', size: 'S', color: 'Obsidian', price: 1299, stock: 8 },
        { sku: 'VV-BLK-M', size: 'M', color: 'Obsidian', price: 1299, stock: 4 },
        { sku: 'VV-RED-L', size: 'L', color: 'Crimson', price: 1349, stock: 6 }
      ]
    },
    {
      productId: 202,
      categoryId: 2,
      category: 'Lingerie Sets',
      name: 'Afterglow Lingerie Set',
      description:
        'Set de bra balconette, panty high cut y liguero con herrajes metalicos.',
      material: 'Satin stretch, tull suave y herrajes de zinc',
      care: 'Lavar a mano, no exprimir y secar lejos del sol directo.',
      priceFrom: 1590,
      badge: 'Nuevo drop',
      mood: 'Brillo para madrugada',
      image:
        'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=1200&q=80',
      variants: [
        { sku: 'AG-SIL-S', size: 'S', color: 'Silver Smoke', price: 1590, stock: 5 },
        { sku: 'AG-SIL-M', size: 'M', color: 'Silver Smoke', price: 1590, stock: 3 },
        { sku: 'AG-WINE-L', size: 'L', color: 'Dark Wine', price: 1650, stock: 7 }
      ]
    },
    {
      productId: 303,
      categoryId: 3,
      category: 'Corseteria',
      name: 'Midnight Command Corset',
      description:
        'Corset satinado con varillas flexibles, espalda ajustable y escote alto impacto.',
      material: 'Satin premium, varilla flexible y forro suave',
      care: 'Limpiar delicadamente a mano y guardar extendido.',
      priceFrom: 1890,
      badge: 'Edicion limitada',
      mood: 'Estructura y poder',
      image:
        'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80',
      variants: [
        { sku: 'MC-BLK-S', size: 'S', color: 'Black Chrome', price: 1890, stock: 2 },
        { sku: 'MC-BLK-M', size: 'M', color: 'Black Chrome', price: 1890, stock: 6 },
        { sku: 'MC-ESP-L', size: 'L', color: 'Espresso', price: 1940, stock: 5 }
      ]
    },
    {
      productId: 404,
      categoryId: 4,
      category: 'Nightwear',
      name: 'Satin Riot Nightdress',
      description:
        'Nightdress corto de satin con abertura lateral y caida brillante sobre la piel.',
      material: 'Satin liquido y tirantes ajustables',
      care: 'Lavar por separado con agua fria y secar a la sombra.',
      priceFrom: 1420,
      badge: 'Stock fluido',
      mood: 'Soft but dangerous',
      image:
        'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80',
      variants: [
        { sku: 'RL-INK-26', size: '26', color: 'Ink Blue', price: 1420, stock: 9 },
        { sku: 'RL-INK-28', size: '28', color: 'Ink Blue', price: 1420, stock: 5 },
        { sku: 'RL-BLK-30', size: '30', color: 'Black Wash', price: 1480, stock: 4 }
      ]
    }
  ]
};

module.exports = { storefront };
