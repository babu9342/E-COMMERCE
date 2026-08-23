const express = require('express');
const db = require('../database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET all products (with optional search, category, and sort filters)
router.get('/', (req, res) => {
  const { category, search, sort, featured } = req.query;
  let sql = 'SELECT * FROM products WHERE 1=1';
  const params = [];

  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }

  if (search) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  if (featured === 'true' || featured === '1') {
    sql += ' AND is_featured = 1';
  }

  if (sort === 'price-low') {
    sql += ' ORDER BY price ASC';
  } else if (sort === 'price-high') {
    sql += ' ORDER BY price DESC';
  } else if (sort === 'rating') {
    sql += ' ORDER BY rating DESC';
  } else {
    sql += ' ORDER BY created_at DESC';
  }

  db.all(sql, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch products.' });
    }
    res.json(rows);
  });
});

// GET categories list
router.get('/categories', (req, res) => {
  db.all('SELECT DISTINCT category FROM products', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch categories.' });
    }
    const categories = ['All', ...rows.map(r => r.category)];
    res.json(categories);
  });
});

// GET single product details
router.get('/:id', (req, res) => {
  db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, product) => {
    if (err || !product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json(product);
  });
});

// POST Create Product (Admin Only)
router.post('/', requireAdmin, (req, res) => {
  const { name, description, price, category, image, stock, is_featured } = req.body;

  if (!name || !price || !category) {
    return res.status(400).json({ error: 'Name, price, and category are required.' });
  }

  const defaultImg = image || '/uploads/headphones.png';
  const stockVal = parseInt(stock, 10) || 10;
  const featuredVal = is_featured ? 1 : 0;

  db.run(
    `INSERT INTO products (name, description, price, category, image, stock, is_featured)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, description || '', parseFloat(price), category, defaultImg, stockVal, featuredVal],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to create product.' });
      }
      res.status(201).json({
        message: 'Product created successfully!',
        product: { id: this.lastID, name, description, price: parseFloat(price), category, image: defaultImg, stock: stockVal, is_featured: featuredVal }
      });
    }
  );
});

// PUT Update Product (Admin Only)
router.put('/:id', requireAdmin, (req, res) => {
  const { name, description, price, category, image, stock, is_featured } = req.body;
  const productId = req.params.id;

  db.run(
    `UPDATE products
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         price = COALESCE(?, price),
         category = COALESCE(?, category),
         image = COALESCE(?, image),
         stock = COALESCE(?, stock),
         is_featured = COALESCE(?, is_featured)
     WHERE id = ?`,
    [name, description, price ? parseFloat(price) : null, category, image, stock ? parseInt(stock, 10) : null, is_featured !== undefined ? (is_featured ? 1 : 0) : null, productId],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to update product.' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ message: 'Product updated successfully!' });
    }
  );
});

// DELETE Product (Admin Only)
router.delete('/:id', requireAdmin, (req, res) => {
  db.run('DELETE FROM products WHERE id = ?', [req.params.id], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to delete product.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ message: 'Product deleted successfully!' });
  });
});

module.exports = router;
