let currentStaff = null;
let allOrders = [];
let allProducts = [];

const FALLBACK_PRODUCTS = [
  { name: 'Cafe', category: 'Coffee', price: 95, image: 'COFFE SERIES/CAFE.jpg', description: 'Rich brewed coffee', quantity: 50, available: true },
  { name: 'Java Chip', category: 'Frappes', price: 135, image: 'FRAPPES SERIES/Java Chip.jpg', description: 'Coffee frappe with chocolate chips', quantity: 50, available: true },
  { name: 'Iced Peach Tea', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Iced Peach Tea.jpg', description: 'Iced peach tea', quantity: 50, available: true },
  { name: 'Mocha', category: 'Coffee', price: 120, image: 'COFFE SERIES/MOCHA.jpg', description: 'Coffee blended with chocolate', quantity: 50, available: true },
  { name: 'Caramel', category: 'Coffee', price: 115, image: 'COFFE SERIES/CARAMEL.jpg', description: 'Coffee with caramel swirl', quantity: 50, available: true },
  { name: 'Cookies and Cream', category: 'Frappes', price: 130, image: 'FRAPPES SERIES/Cookies and Cream.jpg', description: 'Cookies and cream frappe', quantity: 50, available: true },
  { name: 'Matcha', category: 'Frappes', price: 130, image: 'FRAPPES SERIES/Matcha.jpg', description: 'Matcha frappe', quantity: 50, available: true },
  { name: 'Brown Sugar Pearl', category: 'Milk Tea', price: 120, image: 'MILKTEA SERIES/Brown sugar pearl.jpg', description: 'Milk tea with brown sugar pearls', quantity: 50, available: true },
  { name: 'Classic', category: 'Milk Tea', price: 95, image: 'MILKTEA SERIES/Classic.jpg', description: 'Classic milk tea', quantity: 50, available: true },
  { name: 'Okinawa', category: 'Milk Tea', price: 120, image: 'MILKTEA SERIES/Okinawa.jpg', description: 'Okinawa milk tea', quantity: 50, available: true },
  { name: 'Taro', category: 'Milk Tea', price: 115, image: 'MILKTEA SERIES/Taro.jpg', description: 'Taro milk tea', quantity: 50, available: true },
  { name: 'Wintermelon', category: 'Milk Tea', price: 110, image: 'MILKTEA SERIES/wintermelon.jpg', description: 'Wintermelon milk tea', quantity: 50, available: true },
  { name: 'Blue Lemonade', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Blue Lemonade.jpg', description: 'Blue lemonade', quantity: 50, available: true },
  { name: 'Chocolate Drink', category: 'Non-Coffee', price: 100, image: 'NON-COFFEE DRINKS/Chocolate Drink.jpg', description: 'Chocolate drink', quantity: 50, available: true },
  { name: 'Matcha Latte', category: 'Non-Coffee', price: 115, image: 'NON-COFFEE DRINKS/Matcha Latte.jpg', description: 'Matcha latte', quantity: 50, available: true },
  { name: 'Strawberry Yakult', category: 'Non-Coffee', price: 105, image: 'NON-COFFEE DRINKS/Starwberry Yakult.jpg', description: 'Strawberry Yakult', quantity: 50, available: true }
];

// DOM elements
const staffInfo = document.getElementById('staffInfo');
const staffNameEl = document.getElementById('staffName');
const pageTitle = document.getElementById('pageTitle');
const pageSubtitle = document.getElementById('pageSubtitle');

// Stat elements
const statTotalOrders = document.getElementById('statTotalOrders');
const statPendingOrders = document.getElementById('statPendingOrders');
const statCompletedOrders = document.getElementById('statCompletedOrders');
const statTotalSales = document.getElementById('statTotalSales');

// Nav items
const navItems = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.admin-view');

// Check session on load
document.addEventListener('DOMContentLoaded', async () => {
  await checkSession();

  // Logout buttons
  document.getElementById('sidebarLogout').addEventListener('click', logout);
  document.getElementById('headerLogout').addEventListener('click', logout);

  // Nav navigation
  navItems.forEach((item) => {
    item.addEventListener('click', (e) => {
      if (item.classList.contains('nav-logout')) return;
      e.preventDefault();
      const page = item.getAttribute('data-page');
      navigateTo(page);
    });
  });

  // Add product form
  const addProductBtn = document.getElementById('addProductBtn');
  const cancelAddProduct = document.getElementById('cancelAddProduct');
  const addProductForm = document.getElementById('addProductForm');
  const productForm = document.getElementById('productForm');
  const productMsg = document.getElementById('productMsg');

  addProductBtn.addEventListener('click', () => {
    addProductForm.style.display = addProductForm.style.display === 'none' ? 'block' : 'none';
    productMsg.textContent = '';
  });

  cancelAddProduct.addEventListener('click', () => {
    addProductForm.style.display = 'none';
    productMsg.textContent = '';
    productForm.reset();
  });

  productForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = productForm.querySelector('button[type="submit"]');
    const original = btn.textContent;
    btn.textContent = 'Adding...';
    btn.disabled = true;

    const formData = new FormData(productForm);
    const products = JSON.parse(localStorage.getItem('qt_products') || '[]');
    const newId = products.length > 0 ? Math.max(...products.map((p) => p.id)) + 1 : 1;
    const newProduct = {
      id: newId,
      name: formData.get('name'),
      category: formData.get('category'),
      price: parseFloat(formData.get('price')),
      image: formData.get('image'),
      description: formData.get('description'),
      available: formData.get('available') === 'on',
      quantity: parseInt(formData.get('quantity')) || 0
    };
    products.push(newProduct);
    localStorage.setItem('qt_products', JSON.stringify(products));
    productMsg.textContent = 'Product added successfully!';
    productMsg.className = 'form-msg success';
    productForm.reset();
    addProductForm.style.display = 'none';
    loadProducts();
    btn.textContent = original;
    btn.disabled = false;
  });

  // Filter payment
  document.getElementById('filterPayment').addEventListener('change', (e) => {
    renderOrders(e.target.value);
  });
});

async function checkSession() {
  const staffJson = sessionStorage.getItem('qt_staff');
  if (!staffJson) {
    window.location.href = '../login.html';
    return;
  }
  currentStaff = JSON.parse(staffJson);
  staffNameEl.textContent = currentStaff.name;
  loadStats();
  loadRecentOrders();
  loadProducts();
}

async function logout() {
  sessionStorage.removeItem('qt_staff');
  window.location.href = '../login.html';
}

function navigateTo(page) {
  // Update nav
  navItems.forEach((item) => item.classList.remove('active'));
  const activeItem = document.querySelector(`[data-page="${page}"]`);
  if (activeItem) activeItem.classList.add('active');

  // Update views
  views.forEach((v) => v.classList.remove('active'));
  const view = document.getElementById('view-' + page);
  if (view) view.classList.add('active');

  // Update header
  const titles = {
    dashboard: { title: 'Dashboard', subtitle: 'Overview of your café operations' },
    orders: { title: 'Order Management', subtitle: 'View and manage customer orders' },
    products: { title: 'Menu Management', subtitle: 'Add, edit, and delete products' }
  };
  if (titles[page]) {
    pageTitle.textContent = titles[page].title;
    pageSubtitle.textContent = titles[page].subtitle;
  }

  if (page === 'orders') loadOrders();
  if (page === 'products') loadProducts();
}

// ============ STATS ============
function autoCompleteOrders() {
  const orders = JSON.parse(localStorage.getItem('qt_orders') || '[]');
  const now = new Date();
  let changed = false;
  const updated = orders.map((o) => {
    if (o.order_status === 'Pending' && o.estimated_completed_at && new Date(o.estimated_completed_at) <= now) {
      changed = true;
      return { ...o, order_status: 'Completed', updated_at: now.toISOString() };
    }
    return o;
  });
  if (changed) {
    localStorage.setItem('qt_orders', JSON.stringify(updated));
  }
  return updated;
}

async function loadStats() {
  const orders = autoCompleteOrders();
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.order_status === 'Pending').length;
  const completedOrders = orders.filter((o) => o.order_status === 'Completed').length;
  const totalSales = orders.reduce((sum, o) => sum + parseFloat(o.total || 0), 0);
  statTotalOrders.textContent = totalOrders;
  statPendingOrders.textContent = pendingOrders;
  statCompletedOrders.textContent = completedOrders;
  statTotalSales.textContent = formatPrice(totalSales);
}

// ============ ORDERS ============
async function loadRecentOrders() {
  const wrap = document.getElementById('recentOrdersWrap');
  const orders = autoCompleteOrders();
  allOrders = orders;
  const recent = orders.slice(0, 5);
  renderRecentOrdersTable(recent, wrap);
}

async function loadOrders() {
  const wrap = document.getElementById('ordersTableWrap');
  const orders = autoCompleteOrders();
  allOrders = orders;
  renderOrdersTable(allOrders, wrap);
}

function renderOrders(filter) {
  const wrap = document.getElementById('ordersTableWrap');
  let filtered = allOrders;
  if (filter) {
    filtered = allOrders.filter((o) => o.payment_method === filter);
  }
  renderOrdersTable(filtered, wrap);
}

function renderOrdersTable(orders, wrap) {
  if (!orders || orders.length === 0) {
    wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">🧾</div><p>No orders found.</p></div>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Order #</th>
          <th>Customer</th>
          <th>Date</th>
          <th>Items</th>
          <th>Total</th>
          <th>Payment</th>
          <th>Payment Status</th>
          <th>Order Status</th>
        </tr>
      </thead>
      <tbody>
        ${orders.map((o) => {
          const items = typeof o.items === 'string' ? JSON.parse(o.items) : o.items;
          const itemSummary = items.map((i) => i.name + ' ×' + i.qty).join(', ');
          const date = new Date(o.created_at).toLocaleString();
          return `
            <tr>
              <td><strong>#${o.order_number.split('-')[1]}</strong></td>
              <td>${escapeHtml(o.customer_name)}</td>
              <td>${date}</td>
              <td>${escapeHtml(itemSummary)}</td>
              <td>${formatPrice(o.total)}</td>
              <td>${escapeHtml(o.payment_method)}</td>
              <td><span class="status-badge ${getStatusClass(o.payment_status)}">${escapeHtml(o.payment_status)}</span></td>
              <td>
                <select class="order-status-select" data-id="${o.id}" onchange="updateOrderStatus(this)">
                  <option value="Pending" ${o.order_status === 'Pending' ? 'selected' : ''}>Pending</option>
                  <option value="Accepted" ${o.order_status === 'Accepted' ? 'selected' : ''}>Accepted</option>
                  <option value="Completed" ${o.order_status === 'Completed' ? 'selected' : ''}>Completed</option>
                  <option value="Rejected" ${o.order_status === 'Rejected' ? 'selected' : ''}>Rejected</option>
                </select>
              </td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
}

window.updateOrderStatus = (selectEl) => {
  const id = selectEl.getAttribute('data-id');
  const newStatus = selectEl.value;
  const orders = JSON.parse(localStorage.getItem('qt_orders') || '[]');
  const order = orders.find((o) => o.id == id);
  if (!order) return;

  order.order_status = newStatus;
  order.updated_at = new Date().toISOString();
  localStorage.setItem('qt_orders', JSON.stringify(orders));

  loadStats();
  loadRecentOrders();
  if (document.getElementById('view-orders').classList.contains('active')) {
    loadOrders();
  }
};

function renderRecentOrdersTable(orders, wrap) {
  if (!orders || orders.length === 0) {
    wrap.innerHTML = '<p class="text-muted" style="padding:2rem; text-align:center;">No orders yet.</p>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Order #</th>
          <th>Customer</th>
          <th>Total</th>
          <th>Payment Status</th>
          <th>Order Status</th>
        </tr>
      </thead>
      <tbody>
        ${orders.map((o) => `
          <tr>
            <td><strong>#${o.order_number.split('-')[1]}</strong></td>
            <td>${escapeHtml(o.customer_name)}</td>
            <td>${formatPrice(o.total)}</td>
            <td><span class="status-badge ${getStatusClass(o.payment_status)}">${escapeHtml(o.payment_status)}</span></td>
            <td><span class="status-badge ${getOrderStatusClass(o.order_status)}">${escapeHtml(o.order_status)}</span></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

window.openOrderDetail = async (id) => {
  const orders = JSON.parse(localStorage.getItem('qt_orders') || '[]');
  const order = orders.find((o) => o.id == id);
  if (!order) {
    alert('Order not found.');
    return;
  }
  const items = typeof order.items === 'string' ? JSON.parse(order.items) : order.items;
  const itemList = items.map((i) => i.name + ' ×' + i.qty + ' (' + formatPrice(i.price) + ')').join(', ');
  const date = new Date(order.created_at).toLocaleString();

  const newStatus = prompt(`Update order status for #${order.order_number.split('-')[1]}\nCurrent: ${order.order_status}\nEnter: Pending, Accepted, Rejected, Completed`, order.order_status);
  if (newStatus === null) return;
  const valid = ['Pending', 'Accepted', 'Rejected', 'Completed'];
  if (!valid.includes(newStatus)) {
    alert('Invalid status.');
    return;
  }

  const updatedOrders = orders.map((o) => o.id == id ? { ...o, order_status: newStatus } : o);
  localStorage.setItem('qt_orders', JSON.stringify(updatedOrders));
  alert('Order status updated.');
  loadStats();
  loadRecentOrders();
  if (document.getElementById('view-orders').classList.contains('active')) {
    loadOrders();
  }
};

// ============ PRODUCTS ============
async function loadProducts() {
  const wrap = document.getElementById('productsTableWrap');
  const stored = localStorage.getItem('qt_products');
  if (stored) {
    allProducts = JSON.parse(stored);
  } else {
    allProducts = FALLBACK_PRODUCTS.map((p, i) => ({ ...p, id: i + 1 }));
    localStorage.setItem('qt_products', JSON.stringify(allProducts));
  }
  renderProductsTable(allProducts, wrap);
}

function renderProductsTable(products, wrap) {
  if (!products || products.length === 0) {
    wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">🥤</div><p>No products found.</p></div>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Image</th>
          <th>Name</th>
          <th>Category</th>
          <th>Price</th>
          <th>Stock Qty</th>
          <th>Available</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${products.map((p) => `
          <tr>
            <td>
              <img src="../${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;" onerror="this.style.display='none'; this.parentElement.innerHTML='<span style=font-size:1.2rem;>🥤</span>';">
            </td>
            <td>${escapeHtml(p.name)}</td>
            <td>${escapeHtml(p.category)}</td>
            <td>${formatPrice(p.price)}</td>
            <td>${p.quantity !== undefined ? p.quantity : 0}</td>
            <td>${p.available ? '<span style="color:var(--success); font-weight:600;">Yes</span>' : '<span style="color:var(--danger); font-weight:600;">No</span>'}</td>
            <td>
              <button class="btn-sm btn-edit" onclick="editProduct(${p.id}, '${escapeHtml(p.name)}', '${escapeHtml(p.category)}', ${p.price}, '${escapeHtml(p.image)}', '${escapeHtml(p.description || '')}', ${p.available}, ${p.quantity !== undefined ? p.quantity : 0})">Edit</button>
              <button class="btn-sm btn-delete" onclick="deleteProduct(${p.id})">Delete</button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

window.editProduct = (id, name, category, price, image, description, available, quantity) => {
  const newName = prompt('Product name:', name);
  if (newName === null) return;
  const newCategory = prompt('Category (Coffee, Frappes, Milk Tea, Non-Coffee):', category);
  if (newCategory === null) return;
  const newPrice = prompt('Price (₱):', price);
  if (newPrice === null) return;
  const newImage = prompt('Image path:', image);
  if (newImage === null) return;
  const newDesc = prompt('Description:', description || '');
  if (newDesc === null) return;
  const newAvailable = confirm('Is this product available?\n(Click Cancel to mark unavailable)');
  const newQty = prompt('Available quantity:', quantity !== undefined ? quantity : 0);
  if (newQty === null) return;

  const products = JSON.parse(localStorage.getItem('qt_products') || '[]');
  const idx = products.findIndex((p) => p.id === id);
  if (idx >= 0) {
    products[idx] = { ...products[idx], name: newName, category: newCategory, price: parseFloat(newPrice), image: newImage, description: newDesc, available: newAvailable, quantity: parseInt(newQty) || 0 };
    localStorage.setItem('qt_products', JSON.stringify(products));
    alert('Product updated.');
    loadProducts();
  } else {
    alert('Product not found.');
  }
};

window.deleteProduct = async (id) => {
  if (!confirm('Are you sure you want to delete this product?')) return;
  const products = JSON.parse(localStorage.getItem('qt_products') || '[]');
  const filtered = products.filter((p) => p.id !== id);
  localStorage.setItem('qt_products', JSON.stringify(filtered));
  loadProducts();
};

// ============ HELPERS ============
function formatPrice(price) {
  return '₱' + parseFloat(price).toFixed(2);
}

function escapeHtml(text) {
  if (text == null) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getStatusClass(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('paid')) return 'status-paid';
  if (s.includes('failed')) return 'status-failed';
  return 'status-pending';
}

function getOrderStatusClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'completed') return 'status-completed';
  if (s === 'rejected') return 'status-failed';
  if (s === 'accepted') return 'status-paid';
  return 'status-pending';
}
