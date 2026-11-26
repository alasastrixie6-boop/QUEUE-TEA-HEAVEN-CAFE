require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const flash = require('connect-flash');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./database');
const { validateStaff, seedStaff } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..')));

// Session with secure HTTP-only cookies
app.use(session({
  store: new SQLiteStore({ db: path.join(__dirname, 'sessions.sqlite') }),
  secret: process.env.SESSION_SECRET || 'fallback-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 // 24 hours
  },
  name: 'qt_session'
}));
app.use(flash());

// Auth middleware
function isStaff(req, res, next) {
  if (req.session && req.session.staffId) return next();
  return res.status(401).json({ error: 'Unauthorized: staff login required' });
}

function isGuest(req, res, next) {
  if (req.session && req.session.staffId) return res.redirect('/admin/dashboard');
  next();
}

// ============ AUTH ROUTES ============

// Staff login page
app.get('/login', isGuest, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'login.html'));
});

// Staff login POST
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  try {
    const staff = await validateStaff(username, password);
    if (!staff) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    req.session.staffId = staff.id;
    req.session.staffName = staff.name;
    req.session.staffUsername = staff.username;
    req.session.staffRole = staff.role;
    return res.json({ success: true, redirect: '/admin/dashboard', staff: { name: staff.name, username: staff.username } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

// Customer login POST
app.post('/api/customer/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  try {
    const customer = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM customers WHERE email = ?', [email], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
    if (!customer) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const match = await bcrypt.compare(password, customer.password);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    req.session.customerId = customer.id;
    req.session.customerName = customer.name;
    req.session.customerEmail = customer.email;
    return res.json({ success: true, redirect: 'menu.html', customer: { id: customer.id, name: customer.name, email: customer.email } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

// Customer registration POST
app.post('/api/customer/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  try {
    const existing = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM customers WHERE email = ?', [email], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    const hash = await bcrypt.hash(password, 10);
    const result = await new Promise((resolve, reject) => {
      db.run('INSERT INTO customers (name, email, password) VALUES (?, ?, ?)', [name, email, hash], function(err) {
        if (err) return reject(err);
        resolve({ id: this.lastID });
      });
    });
    req.session.customerId = result.id;
    req.session.customerName = name;
    req.session.customerEmail = email;
    return res.json({ success: true, redirect: 'menu.html', customer: { id: result.id, name, email } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

// Staff logout
app.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('qt_session');
    return res.json({ success: true, redirect: '/login' });
  });
});

// Session check
app.get('/session', (req, res) => {
  if (req.session && req.session.staffId) {
    return res.json({ authenticated: true, staff: { id: req.session.staffId, name: req.session.staffName, username: req.session.staffUsername, role: req.session.staffRole } });
  }
  return res.json({ authenticated: false });
});

// ============ PRODUCTS API ============

// Get all products (public)
app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM products ORDER BY category, name', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch products' });
    res.json(rows);
  });
});

// Get product by id
app.get('/api/products/:id', (req, res) => {
  db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch product' });
    if (!row) return res.status(404).json({ error: 'Product not found' });
    res.json(row);
  });
});

// Create product (staff only)
app.post('/api/products', isStaff, (req, res) => {
  const { name, category, price, image, description } = req.body;
  if (!name || !category || price == null || !image) {
    return res.status(400).json({ error: 'Name, category, price, and image are required' });
  }
  db.run('INSERT INTO products (name, category, price, image, description) VALUES (?, ?, ?, ?, ?)',
    [name, category, parseFloat(price), image, description || ''],
    function(err) {
      if (err) return res.status(500).json({ error: 'Failed to create product' });
      res.status(201).json({ id: this.lastID, name, category, price: parseFloat(price), image, description });
    });
});

// Update product (staff only)
app.put('/api/products/:id', isStaff, (req, res) => {
  const { name, category, price, image, description, available } = req.body;
  const fields = [];
  const values = [];
  if (name !== undefined) { fields.push('name = ?'); values.push(name); }
  if (category !== undefined) { fields.push('category = ?'); values.push(category); }
  if (price !== undefined) { fields.push('price = ?'); values.push(parseFloat(price)); }
  if (image !== undefined) { fields.push('image = ?'); values.push(image); }
  if (description !== undefined) { fields.push('description = ?'); values.push(description); }
  if (available !== undefined) { fields.push('available = ?'); values.push(available ? 1 : 0); }
  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });

  db.run(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`, values, function(err) {
    if (err) return res.status(500).json({ error: 'Failed to update product' });
    if (this.changes === 0) return res.status(404).json({ error: 'Product not found' });
    res.json({ success: true });
  });
});

// Delete product (staff only)
app.delete('/api/products/:id', isStaff, (req, res) => {
  db.run('DELETE FROM products WHERE id = ?', [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: 'Failed to delete product' });
    if (this.changes === 0) return res.status(404).json({ error: 'Product not found' });
    res.json({ success: true });
  });
});

// ============ ORDERS API ============

// Create order (public customer)
app.post('/api/orders', (req, res) => {
  const { customerName, customerEmail, customerPhone, items, total, paymentMethod, transactionReference, paymentStatus, notes } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain items' });
  }
  if (!total || parseFloat(total) <= 0) {
    return res.status(400).json({ error: 'Invalid total' });
  }
  const orderNumber = 'QT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const itemsJson = JSON.stringify(items);
  const status = paymentStatus || 'Pending';

  db.run(`INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, items, total, payment_method, transaction_reference, payment_status, order_status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [orderNumber, customerName || 'Guest', customerEmail || '', customerPhone || '', itemsJson, parseFloat(total), paymentMethod || 'Cash', transactionReference || '', status, 'Pending', notes || ''],
    function(err) {
      if (err) return res.status(500).json({ error: 'Failed to place order' });
      res.status(201).json({ id: this.lastID, orderNumber, success: true });
    });
});

// Get all orders (staff only)
app.get('/api/orders', isStaff, (req, res) => {
  const { paymentMethod } = req.query;
  let sql = 'SELECT * FROM orders ORDER BY created_at DESC';
  let params = [];
  if (paymentMethod) {
    sql = 'SELECT * FROM orders WHERE payment_method = ? ORDER BY created_at DESC';
    params = [paymentMethod];
  }
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch orders' });
    rows = rows.map(r => ({ ...r, items: JSON.parse(r.items || '[]') }));
    res.json(rows);
  });
});

// Get order by id
app.get('/api/orders/:id', isStaff, (req, res) => {
  db.get('SELECT * FROM orders WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch order' });
    if (!row) return res.status(404).json({ error: 'Order not found' });
    row.items = JSON.parse(row.items || '[]');
    res.json(row);
  });
});

// Update order status (staff only)
app.patch('/api/orders/:id', isStaff, (req, res) => {
  const { orderStatus, paymentStatus } = req.body;
  const fields = [];
  const values = [];
  if (orderStatus !== undefined) { fields.push('order_status = ?'); values.push(orderStatus); }
  if (paymentStatus !== undefined) { fields.push('payment_status = ?'); values.push(paymentStatus); }
  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });

  db.run(`UPDATE orders SET ${fields.join(', ')} WHERE id = ?`, values, function(err) {
    if (err) return res.status(500).json({ error: 'Failed to update order' });
    if (this.changes === 0) return res.status(404).json({ error: 'Order not found' });
    res.json({ success: true });
  });
});

// Dashboard stats (staff only)
app.get('/api/stats', isStaff, (req, res) => {
  db.get('SELECT COUNT(*) AS total FROM orders', [], (err, totalRow) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch stats' });
    db.get("SELECT COUNT(*) AS pending FROM orders WHERE order_status = 'Pending'", [], (err, pendingRow) => {
      if (err) return res.status(500).json({ error: 'Failed to fetch stats' });
      db.get("SELECT COUNT(*) AS completed FROM orders WHERE order_status = 'Completed'", [], (err, completedRow) => {
        if (err) return res.status(500).json({ error: 'Failed to fetch stats' });
        db.get("SELECT COALESCE(SUM(total), 0) AS totalSales FROM orders", [], (err, salesRow) => {
          if (err) return res.status(500).json({ error: 'Failed to fetch stats' });
          res.json({
            totalOrders: totalRow.total,
            pendingOrders: pendingRow.pending,
            completedOrders: completedRow.completed,
            totalSales: parseFloat(salesRow.totalSales)
          });
        });
      });
    });
  });
});

// ============ STATIC FILES ============

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.get('/menu', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'menu.html'));
});

app.get('/about', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'about.html'));
});

app.get('/cart', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'cart.html'));
});

// Admin pages (protected by session check in frontend JS too)
app.get('/admin/dashboard', isGuest, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin', 'dashboard.html'));
});
app.get('/admin/orders', isGuest, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin', 'orders.html'));
});
app.get('/admin/products', isGuest, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin', 'products.html'));
});

// Initialize DB and start
db.serialize(() => {
  seedStaff().then(() => {
    app.listen(PORT, () => {
      console.log(`QUEUE-TEA HEAVEN CAFÉ server running at http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('Failed to initialize:', err);
    process.exit(1);
  });
});

module.exports = app;
