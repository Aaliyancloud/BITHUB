import crypto from 'crypto';
import type Database from 'better-sqlite3';

interface SeedProduct {
  name: string;
  image_url: string | null;
  image_status: 'supplied' | 'awaiting_owner';
  base_price: number | null;
  variants?: Array<{ name: string; price: number }>;
  needs_clarification?: boolean;
  clarification_note?: string;
}

export function seedDatabase(db: Database.Database): void {
  const now = new Date().toISOString();

  // 1. Seed Business Settings (id = 1) if missing
  const existingSettings = db.prepare('SELECT id FROM business_settings WHERE id = 1').get();
  if (!existingSettings) {
    db.prepare(`
      INSERT INTO business_settings (
        id, business_name, tagline, location_short, full_address,
        contact_number, whatsapp_number, opening_time, closing_time,
        closing_time_provisional, weekly_off, currency, ordering_model,
        tax_enabled, tax_rate, service_charge_enabled, service_charge_rate,
        easypaisa_enabled, easypaisa_account_title, easypaisa_account_number,
        jazzcash_enabled, jazzcash_account_title, jazzcash_account_number,
        cash_enabled, payment_integration_status, updated_at
      ) VALUES (
        1, 'BITE HUB', 'Grab. Bite. Repeat.', 'Adda Parmat, Lodhran, Punjab, Pakistan',
        'Adda Parmat, BWP Road, near PSO Pump, Lodhran',
        '03205500511', '03205500511', '13:00', '01:30',
        1, 'None', 'PKR', 'Dine-in only',
        0, 0, 0, 0,
        1, 'BITE HUB', '03205500511',
        1, 'BITE HUB', '03205500511',
        1, 'Pending merchant credentials — manual QR & reference verification active', ?
      )
    `).run(now);
  }

  // 2. Seed 3 Dining Tables if empty
  const tableCount = (db.prepare('SELECT COUNT(*) as c FROM dining_tables').get() as { c: number }).c;
  if (tableCount === 0) {
    const insertTable = db.prepare(`
      INSERT INTO dining_tables (table_number, label, qr_token, capacity, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `);
    for (let num = 1; num <= 3; num++) {
      const token = `BH-T${num}-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
      insertTable.run(num, `Table ${num}`, token, 4, now, now);
    }
  }

  // 3. Seed Exact Menu from Supplied BITE HUB Flyers if categories empty
  const catCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insertCategory = db.prepare(`
      INSERT INTO categories (slug, name, description, sort_order, is_active)
      VALUES (?, ?, ?, ?, 1)
    `);
    const insertProduct = db.prepare(`
      INSERT INTO products (
        category_id, name, description, image_url, image_status,
        base_price, cost_price, is_available, needs_clarification,
        clarification_note, allow_instructions, sort_order, created_at, updated_at
      ) VALUES (?, ?, NULL, ?, ?, ?, NULL, 1, ?, ?, 1, ?, ?, ?)
    `);
    const insertVariant = db.prepare(`
      INSERT INTO product_variants (product_id, name, price, cost_price, is_available, sort_order)
      VALUES (?, ?, ?, NULL, 1, ?)
    `);

    const seedMenuTx = db.transaction(() => {
      // Category 1: Signature Menu Pizzas (from Flyer 2)
      const sigRes = insertCategory.run(
        'signature-pizza-menu',
        'Signature Pizza Menu',
        null,
        1
      );
      const sigCatId = Number(sigRes.lastInsertRowid);

      const signaturePizzas: SeedProduct[] = [
        {
          name: 'BIHARI KABAB PIZZA',
          image_url: '/src/assets/images/menu_bihari_kabab_pizza_1796138125091.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'CROWN CRUST CHEESE PIZZA',
          image_url: '/src/assets/images/menu_crown_crust_pizza_1796138125477.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'KABAB CRUST CHEESE PIZZA',
          image_url: '/assets/menu/kabab_crust_cheese_pizza.jpg',
          image_status: 'supplied',
          base_price: 650,
          variants: [
            { name: 'SMALL', price: 650 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'STUFFED CRUST PIZZA',
          image_url: '/assets/menu/stuffed_crust_pizza.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'CRISPY PIZZA',
          image_url: '/assets/menu/crispy_pizza.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'STAR PIZZA',
          image_url: '/assets/menu/star_pizza.jpg',
          image_status: 'supplied',
          base_price: 600,
          variants: [
            { name: 'SMALL', price: 600 },
            { name: 'MEDIUM', price: 1100 },
            { name: 'LARGE', price: 1500 },
          ],
        },
        {
          name: 'LAZANIA PIZZA',
          image_url: '/assets/menu/lazania_pizza.jpg',
          image_status: 'supplied',
          base_price: 600,
          variants: [
            { name: 'SMALL', price: 600 },
            { name: 'MEDIUM', price: 1100 },
            { name: 'LARGE', price: 1500 },
          ],
        },
        {
          name: 'MALAI BOTI PIZZA',
          image_url: '/assets/menu/malai_boti_pizza.jpg',
          image_status: 'supplied',
          base_price: 450,
          variants: [
            { name: 'SMALL', price: 450 },
            { name: 'MEDIUM', price: 800 },
            { name: 'LARGE', price: 1000 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'NAWABI KABBI PIZZA',
          image_url: '/assets/menu/nawabi_kabbi_pizza.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'CHICKEN TIKKA CREAMY PIZZA',
          image_url: '/assets/menu/chicken_tikka_creamy_pizza.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
        {
          name: 'BITE HUB SP. PIZZA',
          image_url: '/src/assets/images/menu_peri_special_pizza_1796138126215.jpg',
          image_status: 'supplied',
          base_price: 500,
          variants: [
            { name: 'SMALL', price: 500 },
            { name: 'MEDIUM', price: 900 },
            { name: 'LARGE', price: 1200 },
            { name: 'XL LARGE', price: 1500 },
          ],
        },
      ];

      signaturePizzas.forEach((item, idx) => {
        const res = insertProduct.run(
          sigCatId,
          item.name,
          item.image_url,
          item.image_status,
          item.base_price,
          item.needs_clarification ? 1 : 0,
          item.clarification_note ?? null,
          idx + 1,
          now,
          now
        );
        const prodId = Number(res.lastInsertRowid);
        item.variants?.forEach((v, vIdx) => {
          insertVariant.run(prodId, v.name, v.price, vIdx + 1);
        });
      });

      // Category 2: REGULAR PIZZA FLAVOURS (from Flyer 1)
      const regRes = insertCategory.run(
        'regular-pizza-flavours',
        'REGULAR PIZZA FLAVOURS',
        null,
        2
      );
      const regCatId = Number(regRes.lastInsertRowid);

      const standardRegularVariants = [
        { name: 'SMALL', price: 350 },
        { name: 'MEDIUM', price: 600 },
        { name: 'LARGE', price: 800 },
        { name: 'XL LARGE', price: 1200 },
      ];

      const regularPizzaSeeds: Array<{ name: string; image_url: string }> = [
        { name: 'Chicken Tikka Pizza', image_url: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
        { name: 'Chicken Fajita Pizza', image_url: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
        { name: 'Chicken BBQ Pizza', image_url: '/src/assets/images/menu_bbq_tandoori_pizza_1796137098351.jpg' },
        { name: 'Chicken Tandoori Pizza', image_url: '/src/assets/images/menu_bbq_tandoori_pizza_1796137098351.jpg' },
        { name: 'Chicken Achari Pizza', image_url: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
        { name: 'Chicken Hot Spicy Pizza', image_url: '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg' },
        { name: 'Cheese Lover Pizza', image_url: '/src/assets/images/menu_cheese_lover_pizza_1796137098785.jpg' },
        { name: 'Vegetable Pizza', image_url: '/src/assets/images/menu_vegetable_supreme_pizza_1796137098989.jpg' },
      ];

      regularPizzaSeeds.forEach((item, idx) => {
        const res = insertProduct.run(
          regCatId,
          item.name,
          item.image_url,
          'supplied',
          350,
          0,
          null,
          idx + 1,
          now,
          now
        );
        const prodId = Number(res.lastInsertRowid);
        standardRegularVariants.forEach((v, vIdx) => {
          insertVariant.run(prodId, v.name, v.price, vIdx + 1);
        });
      });

      // Supreme Pizza — Flyer shows 50/-, 100/-, 150/-, 200/- next to Supreme Pizza while Extra Topping row below is blank.
      // Preserved verbatim and flagged for Owner confirmation so nothing is silently altered.
      const supRes = insertProduct.run(
        regCatId,
        'Supreme Pizza',
        '/src/assets/images/menu_vegetable_supreme_pizza_1796137098989.jpg',
        'supplied',
        50,
        1,
        'Supplied menu flyer lists 50/-, 100/-, 150/-, 200/- on the Supreme Pizza row and leaves Extra Topping blank. Confirm or update exact prices in Menu Management.',
        9,
        now,
        now
      );
      const supProdId = Number(supRes.lastInsertRowid);
      [
        { name: 'SMALL', price: 50 },
        { name: 'MEDIUM', price: 100 },
        { name: 'LARGE', price: 150 },
        { name: 'XL LARGE', price: 200 },
      ].forEach((v, vIdx) => {
        insertVariant.run(supProdId, v.name, v.price, vIdx + 1);
      });

      // Category 3: SIDE ORDERS (from Flyer 1 — Corn Dog omitted per Owner instruction)
      const sideRes = insertCategory.run(
        'side-orders',
        'SIDE ORDERS',
        null,
        3
      );
      const sideCatId = Number(sideRes.lastInsertRowid);

      const sideOrderRows: Array<{
        name: string;
        price: number;
        image_url: string | null;
        image_status: 'supplied' | 'awaiting_owner';
      }> = [
        { name: 'Zinger cheese burger', price: 350, image_url: '/src/assets/images/menu_zinger_cheese_burger_1796138126675.jpg', image_status: 'supplied' },
        { name: 'Zinger Burger', price: 300, image_url: '/assets/menu/zinger_burger.jpg', image_status: 'supplied' },
        { name: 'Chicken Petite Burger', price: 280, image_url: '/src/assets/images/menu_chicken_petite_burger_1796137099919.jpg', image_status: 'supplied' },
        { name: 'Chicken Shawarma', price: 150, image_url: '/assets/menu/chicken_shawarma.jpg', image_status: 'supplied' },
        { name: 'Zinger Shawarma', price: 250, image_url: '/src/assets/images/menu_zinger_shawarma_1796138128481.jpg', image_status: 'supplied' },
        { name: 'Chicken Paratha Roll', price: 280, image_url: '/assets/menu/paratha_roll.jpg', image_status: 'supplied' },
        { name: 'Zinger Paratha Roll', price: 350, image_url: '/assets/menu/paratha_roll.jpg', image_status: 'supplied' },
        { name: 'Kabab Paratha Roll', price: 400, image_url: '/assets/menu/paratha_roll.jpg', image_status: 'supplied' },
        { name: '10 Hot Wings', price: 600, image_url: '/assets/menu/hot_wings.jpg', image_status: 'supplied' },
        { name: '10 nuggets', price: 600, image_url: '/assets/menu/nuggets.jpg', image_status: 'supplied' },
        { name: 'Small Loaded Fries', price: 300, image_url: '/assets/menu/loaded_fries.jpg', image_status: 'supplied' },
        { name: 'Stuff Roll', price: 400, image_url: '/src/assets/images/menu_stuff_roll_1796137099955.jpg', image_status: 'supplied' },
      ];

      const sideOrders: SeedProduct[] = sideOrderRows.map((s) => ({
        name: s.name,
        image_url: s.image_url,
        image_status: s.image_status,
        base_price: s.price,
      }));

      sideOrders.forEach((item, idx) => {
        insertProduct.run(
          sideCatId,
          item.name,
          item.image_url,
          item.image_status,
          item.base_price,
          0,
          null,
          idx + 1,
          now,
          now
        );
      });
    });

    seedMenuTx();
  }

  // Idempotent backfill for previously seeded products that still have NULL awaiting_owner images
  const curatedImageMap: Record<string, string> = {
    'Chicken Tikka Pizza': '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg',
    'Chicken Fajita Pizza': '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg',
    'Chicken BBQ Pizza': '/src/assets/images/menu_bbq_tandoori_pizza_1796137098351.jpg',
    'Chicken Tandoori Pizza': '/src/assets/images/menu_bbq_tandoori_pizza_1796137098351.jpg',
    'Chicken Achari Pizza': '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg',
    'Chicken Hot Spicy Pizza': '/src/assets/images/menu_chicken_tikka_pizza_1796137097812.jpg',
    'Cheese Lover Pizza': '/src/assets/images/menu_cheese_lover_pizza_1796137098785.jpg',
    'Vegetable Pizza': '/src/assets/images/menu_vegetable_supreme_pizza_1796137098989.jpg',
    'Supreme Pizza': '/src/assets/images/menu_vegetable_supreme_pizza_1796137098989.jpg',
    'Chicken Petite Burger': '/src/assets/images/menu_chicken_petite_burger_1796137099919.jpg',
    'Stuff Roll': '/src/assets/images/menu_stuff_roll_1796137099955.jpg',
  };

  const backfillStmt = db.prepare(`
    UPDATE products
    SET image_url = ?, image_status = 'supplied', updated_at = ?
    WHERE name = ? AND image_url IS NULL AND image_status = 'awaiting_owner'
  `);

  const upgradeFlyerCropMap: Array<{ name: string; oldUrl: string; newUrl: string }> = [
    {
      name: 'BIHARI KABAB PIZZA',
      oldUrl: '/assets/menu/bihari_kabab_pizza.jpg',
      newUrl: '/src/assets/images/menu_bihari_kabab_pizza_1796138125091.jpg',
    },
    {
      name: 'CROWN CRUST CHEESE PIZZA',
      oldUrl: '/assets/menu/crown_crust_cheese_pizza.jpg',
      newUrl: '/src/assets/images/menu_crown_crust_pizza_1796138125477.jpg',
    },
    {
      name: 'BITE HUB SP. PIZZA',
      oldUrl: '/assets/menu/bite_hub_sp_pizza.jpg',
      newUrl: '/src/assets/images/menu_peri_special_pizza_1796138126215.jpg',
    },
    {
      name: 'Zinger cheese burger',
      oldUrl: '/assets/menu/zinger_burger.jpg',
      newUrl: '/src/assets/images/menu_zinger_cheese_burger_1796138126675.jpg',
    },
    {
      name: 'Zinger Shawarma',
      oldUrl: '/assets/menu/chicken_shawarma.jpg',
      newUrl: '/src/assets/images/menu_zinger_shawarma_1796138128481.jpg',
    },
  ];

  const upgradeStmt = db.prepare(`
    UPDATE products
    SET image_url = ?, image_status = 'supplied', updated_at = ?
    WHERE name = ? AND (image_url = ? OR image_url IS NULL)
  `);

  const backfillTx = db.transaction(() => {
    for (const [name, url] of Object.entries(curatedImageMap)) {
      backfillStmt.run(url, now, name);
    }
    for (const item of upgradeFlyerCropMap) {
      upgradeStmt.run(item.newUrl, now, item.name, item.oldUrl);
    }
  });
  backfillTx();
}
