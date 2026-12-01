import type { BusinessSettings, CafeStatus, Category, DiningTable, Product } from './types';

function computeClientCafeStatus(): CafeStatus {
  try {
    const pktString = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
    const [hStr, mStr] = pktString.split(':');
    const mins = Number(hStr) * 60 + Number(mStr);
    // Open 13:00 (780) through 01:30 (90) overnight
    const isOpen = mins >= 13 * 60 || mins <= 90;
    return {
      isOpen,
      currentPktTime: pktString,
      note: isOpen ? 'Open now for Dine-In' : 'Opens at 1:00 PM PKT',
    };
  } catch {
    return {
      isOpen: true,
      currentPktTime: '18:00',
      note: 'Open for Dine-In',
    };
  }
}

export function getStaticBootstrapFallback(): {
  settings: BusinessSettings;
  cafeStatus: CafeStatus;
  categories: Category[];
  products: Product[];
  tables: DiningTable[];
} {
  const settings: BusinessSettings = {
    id: 1,
    business_name: 'BITE HUB',
    tagline: 'Grab. Bite. Repeat.',
    location_short: 'Adda Parmat, Lodhran, Punjab, Pakistan',
    full_address: 'Adda Parmat, BWP Road, near PSO Pump, Lodhran',
    contact_number: '03205500511',
    whatsapp_number: '03205500511',
    opening_time: '13:00',
    closing_time: '01:30',
    closing_time_provisional: true,
    weekly_off: 'None',
    currency: 'PKR',
    ordering_model: 'Dine-in only',
    tax_enabled: false,
    tax_rate: 0,
    service_charge_enabled: false,
    service_charge_rate: 0,
    easypaisa_enabled: true,
    easypaisa_account_title: 'BITE HUB',
    easypaisa_account_number: '03205500511',
    jazzcash_enabled: true,
    jazzcash_account_title: 'BITE HUB',
    jazzcash_account_number: '03205500511',
    cash_enabled: true,
    payment_integration_status: 'Pending merchant credentials — manual QR & reference verification active',
    updated_at: '2026-12-01T00:00:00.000Z',
  };

  const categories: Category[] = [
    { id: 1, slug: 'signature-pizza-menu', name: 'Signature Pizza Menu', description: null, sort_order: 1, is_active: true },
    { id: 2, slug: 'regular-pizza-flavours', name: 'REGULAR PIZZA FLAVOURS', description: null, sort_order: 2, is_active: true },
    { id: 3, slug: 'side-orders', name: 'SIDE ORDERS', description: null, sort_order: 3, is_active: true },
  ];

  let variantIdCounter = 1;
  const makeVariants = (productId: number, prices: Array<{ name: string; price: number }>) =>
    prices.map((p, idx) => ({
      id: variantIdCounter++,
      product_id: productId,
      name: p.name,
      price: p.price,
      is_available: true,
      sort_order: idx + 1,
    }));

  const signatureSeeds: Array<{ name: string; image: string; sizes: Array<{ name: string; price: number }> }> = [
    {
      name: 'BIHARI KABAB PIZZA',
      image: '/src/assets/images/menu_bihari_kabab_pizza_1796138125091.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'CROWN CRUST CHEESE PIZZA',
      image: '/src/assets/images/menu_crown_crust_pizza_1796138125477.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'KABAB CRUST CHEESE PIZZA',
      image: '/assets/menu/kabab_crust_cheese_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 650 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'STUFFED CRUST PIZZA',
      image: '/assets/menu/stuffed_crust_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'CRISPY PIZZA',
      image: '/assets/menu/crispy_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'STAR PIZZA',
      image: '/assets/menu/star_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 600 },
        { name: 'MEDIUM', price: 1100 },
        { name: 'LARGE', price: 1500 },
      ],
    },
    {
      name: 'LAZANIA PIZZA',
      image: '/assets/menu/lazania_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 600 },
        { name: 'MEDIUM', price: 1100 },
        { name: 'LARGE', price: 1500 },
      ],
    },
    {
      name: 'MALAI BOTI PIZZA',
      image: '/assets/menu/malai_boti_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 450 },
        { name: 'MEDIUM', price: 800 },
        { name: 'LARGE', price: 1000 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'NAWABI KABBI PIZZA',
      image: '/assets/menu/nawabi_kabbi_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'CHICKEN TIKKA CREAMY PIZZA',
      image: '/assets/menu/chicken_tikka_creamy_pizza.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
    {
      name: 'BITE HUB SP. PIZZA',
      image: '/src/assets/images/menu_peri_special_pizza_1796138126215.jpg',
      sizes: [
        { name: 'SMALL', price: 500 },
        { name: 'MEDIUM', price: 900 },
        { name: 'LARGE', price: 1200 },
        { name: 'XL LARGE', price: 1500 },
      ],
    },
  ];

  const regularPrices = [
    { name: 'SMALL', price: 350 },
    { name: 'MEDIUM', price: 600 },
    { name: 'LARGE', price: 800 },
    { name: 'XL LARGE', price: 1200 },
  ];

  const regularSeeds: Array<{ name: string; image: string; needsClarification?: boolean }> = [
    { name: 'Chicken Tikka Pizza', image: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
    { name: 'Chicken Fajita Pizza', image: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
    { name: 'Chicken BBQ Pizza', image: '/src/assets/images/menu_bbq_tandoori_pizza_1796137098351.jpg' },
    { name: 'Chicken Tandoori Pizza', image: '/src/assets/images/menu_bbq_tandoori_pizza_1796137098351.jpg' },
    { name: 'Chicken Achari Pizza', image: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
    { name: 'Chicken Hot Spicy Pizza', image: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
    { name: 'Cheese Lover Pizza', image: '/src/assets/images/menu_cheese_lover_pizza_1796137098785.jpg' },
    { name: 'Vegetable Pizza', image: '/src/assets/images/menu_vegetable_supreme_pizza_1796137098989.jpg' },
    { name: 'Supreme Pizza', image: '/src/assets/images/menu_vegetable_supreme_pizza_1796137098989.jpg', needsClarification: true },
  ];

  const sideSeeds: Array<{ name: string; price: number; image: string }> = [
    { name: 'Zinger cheese burger', price: 350, image: '/src/assets/images/menu_zinger_cheese_burger_1796138126675.jpg' },
    { name: 'Zinger Burger', price: 300, image: '/assets/menu/zinger_burger.jpg' },
    { name: 'Chicken Petite Burger', price: 280, image: '/src/assets/images/menu_chicken_petite_burger_1796137099919.jpg' },
    { name: 'Chicken Shawarma', price: 150, image: '/assets/menu/chicken_shawarma.jpg' },
    { name: 'Zinger Shawarma', price: 250, image: '/src/assets/images/menu_zinger_shawarma_1796138128481.jpg' },
    { name: 'Chicken Paratha Roll', price: 280, image: '/assets/menu/paratha_roll.jpg' },
    { name: 'Zinger Paratha Roll', price: 350, image: '/assets/menu/paratha_roll.jpg' },
    { name: 'Kabab Paratha Roll', price: 400, image: '/assets/menu/paratha_roll.jpg' },
    { name: '10 Hot Wings', price: 600, image: '/assets/menu/hot_wings.jpg' },
    { name: '10 nuggets', price: 600, image: '/assets/menu/nuggets.jpg' },
    { name: 'Small Loaded Fries', price: 300, image: '/assets/menu/loaded_fries.jpg' },
    { name: 'Stuff Roll', price: 400, image: '/src/assets/images/menu_stuff_roll_1796137099955.jpg' },
  ];

  const products: Product[] = [];
  let prodId = 1;

  signatureSeeds.forEach((item, idx) => {
    const id = prodId++;
    products.push({
      id,
      category_id: 1,
      name: item.name,
      description: null,
      image_url: item.image,
      image_status: 'supplied',
      base_price: item.sizes[0].price,
      is_available: true,
      needs_clarification: false,
      clarification_note: null,
      allow_instructions: true,
      sort_order: idx + 1,
      variants: makeVariants(id, item.sizes),
      addons: [],
    });
  });

  regularSeeds.forEach((item, idx) => {
    const id = prodId++;
    const sizes = item.needsClarification
      ? [
          { name: 'SMALL', price: 50 },
          { name: 'MEDIUM', price: 100 },
          { name: 'LARGE', price: 150 },
          { name: 'XL LARGE', price: 200 },
        ]
      : regularPrices;
    products.push({
      id,
      category_id: 2,
      name: item.name,
      description: null,
      image_url: item.image,
      image_status: 'supplied',
      base_price: sizes[0].price,
      is_available: true,
      needs_clarification: Boolean(item.needsClarification),
      clarification_note: item.needsClarification
        ? 'Supplied menu flyer lists 50/-, 100/-, 150/-, 200/- on the Supreme Pizza row and leaves Extra Topping blank.'
        : null,
      allow_instructions: true,
      sort_order: idx + 1,
      variants: makeVariants(id, sizes),
      addons: [],
    });
  });

  sideSeeds.forEach((item, idx) => {
    const id = prodId++;
    products.push({
      id,
      category_id: 3,
      name: item.name,
      description: null,
      image_url: item.image,
      image_status: 'supplied',
      base_price: item.price,
      is_available: true,
      needs_clarification: false,
      clarification_note: null,
      allow_instructions: true,
      sort_order: idx + 1,
      variants: [],
      addons: [],
    });
  });

  const tables: DiningTable[] = [
    { id: 1, table_number: 1, label: 'Table 1', capacity: 4, is_active: true },
    { id: 2, table_number: 2, label: 'Table 2', capacity: 4, is_active: true },
    { id: 3, table_number: 3, label: 'Table 3', capacity: 4, is_active: true },
  ];

  return {
    settings,
    cafeStatus: computeClientCafeStatus(),
    categories,
    products,
    tables,
  };
}
