const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
  }
});

db.serialize(() => {
  // 1. Users Table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Products Table
  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL,
      category TEXT NOT NULL,
      image TEXT,
      stock INTEGER DEFAULT 10,
      rating REAL DEFAULT 4.8,
      reviews_count INTEGER DEFAULT 12,
      is_featured INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 3. Orders Table
  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      total_amount REAL NOT NULL,
      status TEXT DEFAULT 'Processing',
      payment_method TEXT DEFAULT 'Credit Card',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // 4. Order Items Table
  db.run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // 5. Store Settings Table (For SaaS config)
  db.run(`
    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // Seed default admin user
  const adminPasswordHash = bcrypt.hashSync('admin123', 10);
  db.run(`
    INSERT OR IGNORE INTO users (id, name, email, password, role)
    VALUES (1, 'Store Admin', 'admin@auracommerce.com', ?, 'admin')
  `, [adminPasswordHash]);

  // Seed default customer user
  const demoCustomerHash = bcrypt.hashSync('customer123', 10);
  db.run(`
    INSERT OR IGNORE INTO users (id, name, email, password, role)
    VALUES (2, 'Alex Johnson', 'alex@example.com', ?, 'customer')
  `, [demoCustomerHash]);

  // Seed store settings
  db.run(`INSERT OR IGNORE INTO store_settings (key, value) VALUES ('store_name', 'AuraCommerce SaaS Store')`);
  db.run(`INSERT OR IGNORE INTO store_settings (key, value) VALUES ('subscription_plan', 'Pro Tier (Active)')`);

  // Check if products exist before seeding initial product catalog
  db.get(`SELECT COUNT(*) as count FROM products`, (err, row) => {
    if (err) return;
    if (row.count === 0) {
      const initialProducts = [
        {
          name: 'Aura ANC Wireless Headphones',
          description: 'High-fidelity audio with active noise cancellation, custom acoustic drivers, and 40-hour battery life.',
          price: 249.99,
          category: 'Audio',
          image: '/uploads/headphones.png',
          stock: 25,
          rating: 4.9,
          reviews_count: 48,
          is_featured: 1
        },
        {
          name: 'Apex Titanium Smartwatch',
          description: 'Ultra-durable titanium casing with continuous health monitoring, AMOLED display, and 14-day battery.',
          price: 329.00,
          category: 'Wearables',
          image: '/uploads/smartwatch.png',
          stock: 18,
          rating: 4.8,
          reviews_count: 32,
          is_featured: 1
        },
        {
          name: 'Vanguard Cyber Tech Backpack',
          description: 'Waterproof ergonomic smart backpack featuring dedicated laptop compartments, hidden security pockets, and USB-C passthrough.',
          price: 119.50,
          category: 'Accessories',
          image: '/uploads/backpack.png',
          stock: 40,
          rating: 4.7,
          reviews_count: 19,
          is_featured: 1
        },
        {
          name: 'Nebula Pro Mechanical Keyboard',
          description: 'Hot-swappable mechanical switches, gasket-mounted acoustic dampening, custom translucent keycaps, and customizable RGB lighting.',
          price: 179.99,
          category: 'Peripherals',
          image: '/uploads/keyboard.png',
          stock: 15,
          rating: 4.9,
          reviews_count: 56,
          is_featured: 1
        },
        {
          name: 'Pulse Wireless Charging Stand',
          description: '15W rapid wireless fast charger with multi-device support, intelligent thermal control, and ambient charging indicator.',
          price: 49.99,
          category: 'Accessories',
          image: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=600&q=80',
          stock: 50,
          rating: 4.6,
          reviews_count: 27,
          is_featured: 0
        },
        {
          name: 'Horizon Ultra Curved Gaming Monitor',
          description: '34-inch 165Hz Ultrawide display with HDR1000 contrast, 1ms response time, and quantum dot color calibration.',
          price: 699.00,
          category: 'Peripherals',
          image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80',
          stock: 8,
          rating: 4.9,
          reviews_count: 84,
          is_featured: 0
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO products (name, description, price, category, image, stock, rating, reviews_count, is_featured)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      initialProducts.forEach(p => {
        stmt.run(p.name, p.description, p.price, p.category, p.image, p.stock, p.rating, p.reviews_count, p.is_featured);
      });

      stmt.finalize();
      console.log('Sample products seeded successfully.');
    }
  });
});

module.exports = db;
