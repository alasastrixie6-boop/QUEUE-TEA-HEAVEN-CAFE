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
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;
const allowedOrigins = new Set([
  'https://alasastrixie6-boop.github.io',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  ...(process.env.FRONTEND_URL || '').split(',').map((origin) => origin.trim()).filter(Boolean)
]);
const sessionStoreOptions = process.env.QT_SESSION_DATABASE_PATH
  ? {
      db: path.basename(process.env.QT_SESSION_DATABASE_PATH),
      dir: path.dirname(process.env.QT_SESSION_DATABASE_PATH)
    }
  : { db: 'sessions.sqlite', dir: __dirname };

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error(`Origin is not allowed by CORS: ${origin}`));
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session with secure HTTP-only cookies
app.use(session({
  store: new SQLiteStore(sessionStoreOptions),
  secret: process.env.SESSION_SECRET || 'fallback-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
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

function isCustomer(req, res, next) {
  if (req.session && req.session.customerId) return next();
  return res.status(401).json({ error: 'Please sign in to your customer account' });
}

function isGuest(req, res, next) {
  if (req.session && req.session.staffId) return res.redirect('/admin/dashboard');
  next();
}

const DEFAULT_SETTINGS = {
  cafeName: 'QUEUE-TEA HEAVEN CAFÉ',
  contactEmail: 'queue-tea@gmail.com',
  businessHours: '9:00 AM - 10:00 PM',
  paymentMethods: { gcash: true, maya: true, qrPh: true, cash: true },
  notifications: { newOrders: true, lowStock: true, dailySummary: false }
};

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
  });
}

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
  });
}

function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

app.use('/admin', (req, res, next) => {
  if (req.session && req.session.staffId) return next();
  return res.redirect('/login.html');
});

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
    req.session.regenerate((sessionError) => {
      if (sessionError) {
        console.error(sessionError);
        return res.status(500).json({ error: 'Login failed' });
      }
      req.session.staffId = staff.id;
      req.session.staffName = staff.name;
      req.session.staffUsername = staff.username;
      req.session.staffRole = staff.role;
      req.session.save((saveError) => {
        if (saveError) {
          console.error(saveError);
          return res.status(500).json({ error: 'Login failed' });
        }
        return res.json({ success: true, redirect: 'admin/dashboard.html', staff: { name: staff.name, username: staff.username } });
      });
    });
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
    req.session.regenerate((sessionError) => {
      if (sessionError) {
        console.error(sessionError);
        return res.status(500).json({ error: 'Login failed' });
      }
      req.session.customerId = customer.id;
      req.session.customerName = customer.name;
      req.session.customerEmail = customer.email;
      req.session.save((saveError) => {
        if (saveError) {
          console.error(saveError);
          return res.status(500).json({ error: 'Login failed' });
        }
        return res.json({ success: true, redirect: 'customer-orders.html', customer: { id: customer.id, name: customer.name, email: customer.email } });
      });
    });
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
    req.session.regenerate((sessionError) => {
      if (sessionError) {
        console.error(sessionError);
        return res.status(500).json({ error: 'Registration failed' });
      }
      req.session.customerId = result.id;
      req.session.customerName = name;
      req.session.customerEmail = email;
      return res.json({ success: true, redirect: 'customer-orders.html', customer: { id: result.id, name, email } });
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

app.get('/api/customer/session', (req, res) => {
  if (!req.session || !req.session.customerId) return res.json({ authenticated: false });
  return res.json({
    authenticated: true,
    customer: { id: req.session.customerId, name: req.session.customerName, email: req.session.customerEmail }
  });
});

app.post('/api/customer/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('qt_session');
    return res.json({ success: true, redirect: 'customer-login.html' });
  });
});

app.get('/api/customer/orders', isCustomer, async (req, res) => {
  try {
    const rows = await dbAll(
      'SELECT * FROM orders WHERE customer_email = ? ORDER BY created_at DESC',
      [req.session.customerEmail]
    );
    res.json(rows.map((row) => ({ ...row, items: JSON.parse(row.items || '[]') })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch customer orders' });
  }
});

// Staff logout
app.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('qt_session');
    return res.json({ success: true, redirect: 'login.html' });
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
    res.json(rows.map((row) => ({ ...row, available: Boolean(row.available), quantity: Number(row.quantity) || 0 })));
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
  const { name, category, price, image, description, quantity = 0, available = true } = req.body;
  const numericPrice = Number(price);
  const numericQuantity = Number(quantity);
  if (!name || !category || !image || !Number.isFinite(numericPrice) || numericPrice < 0 ||
      !Number.isInteger(numericQuantity) || numericQuantity < 0) {
    return res.status(400).json({ error: 'Enter a name, category, image, valid price, and non-negative stock quantity' });
  }
  db.run('INSERT INTO products (name, category, price, image, description, quantity, available) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name.trim(), category, numericPrice, image.trim(), description || '', numericQuantity, available ? 1 : 0],
    function(err) {
      if (err) return res.status(500).json({ error: 'Failed to create product' });
      res.status(201).json({
        id: this.lastID, name: name.trim(), category, price: numericPrice, image: image.trim(),
        description: description || '', quantity: numericQuantity, available: Boolean(available)
      });
    });
});

// Update product (staff only)
app.put('/api/products/:id', isStaff, (req, res) => {
  const { name, category, price, image, description, available, quantity } = req.body;
  const fields = [];
  const values = [];
  if (name !== undefined) { fields.push('name = ?'); values.push(String(name).trim()); }
  if (category !== undefined) { fields.push('category = ?'); values.push(category); }
  if (price !== undefined) {
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) return res.status(400).json({ error: 'Price must be a non-negative number' });
    fields.push('price = ?'); values.push(numericPrice);
  }
  if (image !== undefined) { fields.push('image = ?'); values.push(String(image).trim()); }
  if (description !== undefined) { fields.push('description = ?'); values.push(description); }
  if (available !== undefined) { fields.push('available = ?'); values.push(available ? 1 : 0); }
  if (quantity !== undefined) {
    const numericQuantity = Number(quantity);
    if (!Number.isInteger(numericQuantity) || numericQuantity < 0) return res.status(400).json({ error: 'Quantity must be a non-negative integer' });
    fields.push('quantity = ?'); values.push(numericQuantity);
  }
  if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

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
  if (!req.session || !req.session.customerId) {
    return res.status(401).json({ error: 'Please sign in to your customer account before placing an order' });
  }
  const { customerPhone, items, paymentMethod, notes } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain items' });
  }
  if (items.length > 30 || items.some((item) =>
    !Number.isInteger(Number(item.id)) || !Number.isInteger(Number(item.qty)) ||
    Number(item.qty) < 1 || Number(item.qty) > 99
  )) {
    return res.status(400).json({ error: 'Order contains invalid item quantities' });
  }
  if (!customerPhone || !/^[0-9+\s()-]{10,20}$/.test(customerPhone)) {
    return res.status(400).json({ error: 'Enter a valid phone number' });
  }
  if (!['GCash', 'Maya', 'QR Ph', 'Cash'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Select a supported payment method' });
  }
  const requested = new Map();
  items.forEach((item) => requested.set(Number(item.id), (requested.get(Number(item.id)) || 0) + Number(item.qty)));

  (async () => {
    let transactionOpen = false;
    try {
      await dbRun('BEGIN IMMEDIATE');
      transactionOpen = true;
      const verifiedItems = [];
      let total = 0;
      for (const [productId, quantity] of requested.entries()) {
        const product = await dbGet('SELECT * FROM products WHERE id = ?', [productId]);
        if (!product || !product.available || Number(product.quantity) < quantity) {
          await dbRun('ROLLBACK');
          transactionOpen = false;
          return res.status(409).json({ error: `${product ? product.name : 'A selected product'} is unavailable or has insufficient stock` });
        }
        await dbRun('UPDATE products SET quantity = quantity - ? WHERE id = ?', [quantity, productId]);
        total += Number(product.price) * quantity;
        const requestedLine = items.find((item) => Number(item.id) === productId);
        verifiedItems.push({
          id: product.id,
          name: product.name,
          category: product.category,
          price: Number(product.price),
          qty: quantity,
          sugarLevel: requestedLine.sugarLevel || '50%'
        });
      }

      const orderNumber = 'QT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
      const transactionReference = `QT-${Date.now()}`;
      const result = await dbRun(
        `INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, items, total, payment_method, transaction_reference, payment_status, order_status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderNumber, req.session.customerName || 'Customer', req.session.customerEmail || '',
          customerPhone, JSON.stringify(verifiedItems), total, paymentMethod,
           transactionReference, 'Paid', 'Completed', notes || ''
         ]
      );
      await dbRun('COMMIT');
      transactionOpen = false;
      return res.status(201).json({
        id: result.lastID, orderNumber, transactionReference, total,
         paymentStatus: 'Paid', orderStatus: 'Completed', success: true
      });
    } catch (err) {
      if (transactionOpen) {
        try { await dbRun('ROLLBACK'); } catch (rollbackError) { console.error(rollbackError); }
      }
      console.error(err);
      return res.status(500).json({ error: 'Failed to place order' });
    }
  })();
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
  if (orderStatus !== undefined) {
    if (!['Pending', 'Accepted', 'Completed', 'Rejected'].includes(orderStatus)) {
      return res.status(400).json({ error: 'Invalid order status' });
    }
    fields.push('order_status = ?'); values.push(orderStatus);
  }
  if (paymentStatus !== undefined) {
    if (!['Pending', 'Paid', 'Failed'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Invalid payment status' });
    }
    fields.push('payment_status = ?'); values.push(paymentStatus);
  }
  if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  db.run(`UPDATE orders SET ${fields.join(', ')} WHERE id = ?`, values, function(err) {
    if (err) return res.status(500).json({ error: 'Failed to update order' });
    if (this.changes === 0) return res.status(404).json({ error: 'Order not found' });
    res.json({ success: true });
  });
});

// Dashboard stats (staff only)
app.get('/api/stats', isStaff, async (req, res) => {
  try {
    const orders = await dbAll('SELECT total, order_status, created_at, items FROM orders ORDER BY created_at DESC');
    const salesByMonth = new Map();
    const topProducts = new Map();
    orders.forEach((order) => {
      const date = new Date(order.created_at);
      if (!Number.isNaN(date.getTime())) {
        const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        salesByMonth.set(month, (salesByMonth.get(month) || 0) + Number(order.total || 0));
      }
      JSON.parse(order.items || '[]').forEach((item) => {
        topProducts.set(item.name, (topProducts.get(item.name) || 0) + Number(item.qty || 0));
      });
    });
    const customers = await dbGet('SELECT COUNT(DISTINCT customer_email) AS total FROM orders WHERE customer_email != ?', ['']);
    res.json({
      totalOrders: orders.length,
      pendingOrders: orders.filter((order) => order.order_status === 'Pending').length,
      completedOrders: orders.filter((order) => order.order_status === 'Completed').length,
      totalSales: orders.reduce((sum, order) => sum + Number(order.total || 0), 0),
      totalCustomers: customers.total,
      salesByMonth: [...salesByMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-6),
      topProducts: [...topProducts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

app.get('/api/customers', isStaff, async (req, res) => {
  try {
    const customers = await dbAll(
      `SELECT c.id, c.name, c.email, c.created_at, COUNT(o.id) AS order_count,
              COALESCE(SUM(o.total), 0) AS total_spent
       FROM customers c LEFT JOIN orders o ON o.customer_email = c.email
       GROUP BY c.id ORDER BY c.created_at DESC`
    );
    res.json(customers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

app.get('/api/payment-methods', async (req, res) => {
  try {
    const row = await dbGet('SELECT value FROM settings WHERE id = 1');
    const settings = row ? { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) } : DEFAULT_SETTINGS;
    res.json(settings.paymentMethods);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch payment methods' });
  }
});

app.get('/api/settings', isStaff, async (req, res) => {
  try {
    const row = await dbGet('SELECT value FROM settings WHERE id = 1');
    res.json(row ? { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) } : DEFAULT_SETTINGS);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

app.put('/api/settings', isStaff, async (req, res) => {
  const body = req.body || {};
  const cafeName = typeof body.cafeName === 'string' ? body.cafeName.trim() : '';
  const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : '';
  const businessHours = typeof body.businessHours === 'string' ? body.businessHours.trim() : '';
  if (!cafeName || cafeName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ||
      contactEmail.length > 160 || !businessHours || businessHours.length > 100) {
    return res.status(400).json({ error: 'Enter a café name, valid contact email, and business hours' });
  }
  const settings = {
    cafeName, contactEmail, businessHours,
    paymentMethods: Object.fromEntries(
      ['gcash', 'maya', 'qrPh', 'cash'].map((key) => [key, Boolean(body.paymentMethods && body.paymentMethods[key])])
    ),
    notifications: Object.fromEntries(
      ['newOrders', 'lowStock', 'dailySummary'].map((key) => [key, Boolean(body.notifications && body.notifications[key])])
    )
  };
  if (!Object.values(settings.paymentMethods).some(Boolean)) {
    return res.status(400).json({ error: 'Enable at least one payment method' });
  }
  try {
    await dbRun(
      `INSERT INTO settings (id, value, updated_at) VALUES (1, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`,
      [JSON.stringify(settings)]
    );
    res.json({ success: true, settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save settings' });
  }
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

// Admin pages
app.get('/admin/dashboard', isStaff, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin', 'dashboard.html'));
});
app.get('/admin/orders', isStaff, (req, res) => {
  res.redirect('/admin/dashboard#orders');
});
app.get('/admin/products', isStaff, (req, res) => {
  res.redirect('/admin/dashboard#products');
});

app.use(express.static(path.join(__dirname, '..')));

// Initialize DB and start
db.serialize(() => {
  seedStaff().then(() => {
    db.run("UPDATE orders SET payment_status = 'Paid', order_status = 'Completed' WHERE payment_status = 'Pending' OR order_status = 'Pending'", (err) => {
      if (err) console.error('Migration error:', err);
    });
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`QUEUE-TEA HEAVEN CAFÉ server running at http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('Failed to initialize:', err);
    process.exit(1);
  });
});

module.exports = app;
