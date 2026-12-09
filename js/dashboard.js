let currentStaff = null;
let currentPage = 'dashboard';
let allOrders = [];
let allProducts = [];
let cachedStats = null;
let messageTimer = null;

const pageCopy = {
  dashboard: { title: 'Dashboard', subtitle: 'A warm overview of your café today.' },
  orders: { title: 'Orders', subtitle: 'Review and update customer orders.' },
  products: { title: 'Inventory', subtitle: 'Keep your drinks, prices, and stock up to date.' },
  customers: { title: 'Customers', subtitle: 'See the people who order from your café.' },
  reports: { title: 'Reports', subtitle: 'A clear view of your orders and best sellers.' },
  settings: { title: 'Settings', subtitle: 'Manage your café details and preferences.' }
};

const navItems = document.querySelectorAll('.nav-item[data-page]');
const views = document.querySelectorAll('.admin-view');

document.addEventListener('DOMContentLoaded', initializeDashboard);

async function initializeDashboard() {
  try {
    const session = await window.qtApiRequest('/session');
    if (!session.authenticated) {
      window.location.href = '../login.html';
      return;
    }
    currentStaff = session.staff;
    document.getElementById('staffName').textContent = currentStaff.name;
  } catch (error) {
    showMessage(error.message, 'error');
    if (error.status === 401) window.location.href = '../login.html';
    return;
  }

  navItems.forEach((item) => {
    item.addEventListener('click', (event) => {
      event.preventDefault();
      navigateTo(item.dataset.page);
    });
  });
  document.querySelectorAll('[data-open-page]').forEach((button) => {
    button.addEventListener('click', () => navigateTo(button.dataset.openPage));
  });
  document.getElementById('sidebarLogout').addEventListener('click', logout);
  document.getElementById('headerLogout').addEventListener('click', logout);
  document.getElementById('refreshViewBtn').addEventListener('click', refreshCurrentPage);

  document.getElementById('ordersSearch').addEventListener('input', renderOrders);
  document.getElementById('filterOrderStatus').addEventListener('change', renderOrders);
  document.getElementById('filterPayment').addEventListener('change', renderOrders);
  document.getElementById('ordersTableWrap').addEventListener('change', handleOrderChange);
  document.getElementById('ordersTableWrap').addEventListener('click', handleOrderClick);
  document.getElementById('recentOrdersWrap').addEventListener('click', handleOrderClick);
  document.getElementById('exportExcelBtn').addEventListener('click', exportOrdersExcel);
  document.getElementById('exportPdfBtn').addEventListener('click', exportOrdersPdf);

  document.getElementById('addProductBtn').addEventListener('click', () => openProductForm());
  document.getElementById('cancelAddProduct').addEventListener('click', closeProductForm);
  document.getElementById('cancelProductForm').addEventListener('click', closeProductForm);
  document.getElementById('productForm').addEventListener('submit', saveProduct);
  document.getElementById('productsSearch').addEventListener('input', renderProducts);
  document.getElementById('filterProductCategory').addEventListener('change', renderProducts);
  document.getElementById('productsTableWrap').addEventListener('click', handleProductClick);

  document.getElementById('settingsForm').addEventListener('submit', saveSettings);
  document.querySelectorAll('[data-settings-tab]').forEach((tab) => {
    tab.addEventListener('click', () => selectSettingsTab(tab.dataset.settingsTab));
  });
  document.getElementById('closeOrderDialog').addEventListener('click', () => {
    document.getElementById('orderDialog').close();
  });

  const initialPage = window.location.hash.slice(1);
  navigateTo(pageCopy[initialPage] ? initialPage : 'dashboard', false);
  await Promise.all([loadStats(), loadOrders()]);
}

function navigateTo(page, updateHash = true) {
  if (!pageCopy[page]) return;
  currentPage = page;
  navItems.forEach((item) => item.classList.toggle('active', item.dataset.page === page));
  views.forEach((view) => view.classList.toggle('active', view.id === `view-${page}`));
  document.getElementById('pageTitle').textContent = pageCopy[page].title;
  document.getElementById('pageSubtitle').textContent = pageCopy[page].subtitle;
  if (updateHash && window.location.hash !== `#${page}`) {
    history.replaceState(null, '', `#${page}`);
  }

  if (page === 'products') loadProducts();
  if (page === 'customers') loadCustomers();
  if (page === 'settings') loadSettings();
  if (page === 'reports') loadStats();
}

async function refreshCurrentPage() {
  if (currentPage === 'dashboard' || currentPage === 'reports') {
    await Promise.all([loadStats(), loadOrders()]);
  } else if (currentPage === 'orders') {
    await loadOrders();
  } else if (currentPage === 'products') {
    await loadProducts();
  } else if (currentPage === 'customers') {
    await loadCustomers();
  } else if (currentPage === 'settings') {
    await loadSettings();
  }
}

async function logout() {
  try {
    const result = await window.qtApiRequest('/logout', { method: 'POST' });
    window.location.href = result.redirect;
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

async function loadStats() {
  try {
    cachedStats = await window.qtApiRequest('/api/stats');
    document.getElementById('statTotalOrders').textContent = cachedStats.totalOrders;
    document.getElementById('statTotalSales').textContent = formatPrice(cachedStats.totalSales);
    document.getElementById('statPendingOrders').textContent = cachedStats.pendingOrders;
    document.getElementById('statTotalCustomers').textContent = cachedStats.totalCustomers;
    document.getElementById('reportOrders').textContent = cachedStats.totalOrders;
    document.getElementById('reportSales').textContent = formatPrice(cachedStats.totalSales);
    renderSalesChart(cachedStats.salesByMonth || []);
    renderPopularProducts(cachedStats.topProducts || []);
    renderReportProducts(cachedStats.topProducts || []);
    document.getElementById('reportTopItem').textContent = cachedStats.topProducts?.[0]?.[0] || '—';
  } catch (error) {
    showMessage(error.message, 'error');
    if (error.status === 401) window.location.href = '../login.html';
  }
}

function renderSalesChart(months) {
  const chart = document.getElementById('salesChart');
  if (months.length === 0) {
    chart.innerHTML = '<p class="empty-note">Sales will appear here after your first order.</p>';
    return;
  }
  const values = months.map(([, amount]) => Number(amount));
  const max = Math.max(1, ...values);
  const width = 640;
  const height = 220;
  const padding = { top: 20, right: 24, bottom: 42, left: 32 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const points = values.map((value, index) => {
    const x = padding.left + (months.length === 1 ? chartWidth / 2 : index * chartWidth / (months.length - 1));
    const y = padding.top + chartHeight - (value / max) * chartHeight;
    return { x, y };
  });
  const pointList = points.map((point) => `${point.x},${point.y}`).join(' ');
  const labels = months.map(([month], index) => {
    const date = new Date(`${month}-01T00:00:00`);
    const label = date.toLocaleDateString(undefined, { month: 'short' });
    return `<text x="${points[index].x}" y="${height - 12}" text-anchor="middle">${escapeHtml(label)}</text>`;
  }).join('');
  const dots = points.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="5"></circle>`).join('');
  chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Monthly sales trend">
      <line class="chart-gridline" x1="${padding.left}" y1="${padding.top + chartHeight}" x2="${width - padding.right}" y2="${padding.top + chartHeight}"></line>
      <line class="chart-gridline" x1="${padding.left}" y1="${padding.top + chartHeight / 2}" x2="${width - padding.right}" y2="${padding.top + chartHeight / 2}"></line>
      <polyline class="chart-line" points="${pointList}"></polyline>
      ${dots}${labels}
    </svg>
    <div class="chart-total">Total sales <strong>${formatPrice(values.reduce((sum, value) => sum + value, 0))}</strong></div>
  `;
}

function renderPopularProducts(products) {
  const target = document.getElementById('popularProducts');
  if (!products.length) {
    target.innerHTML = '<p class="empty-note">Popular drinks will appear after orders come in.</p>';
    return;
  }
  target.innerHTML = products.slice(0, 4).map(([name, count], index) => `
    <div class="popular-row"><span class="popular-rank">0${index + 1}</span><strong>${escapeHtml(name)}</strong><span>${count} sold</span></div>
  `).join('');
}

function renderReportProducts(products) {
  const target = document.getElementById('reportProducts');
  target.innerHTML = products.length
    ? products.map(([name, count]) => `<div class="report-product-row"><span>${escapeHtml(name)}</span><strong>${count} sold</strong></div>`).join('')
    : '<p class="empty-note">No sales data yet.</p>';
}

async function loadOrders() {
  try {
    allOrders = await window.qtApiRequest('/api/orders');
    renderOrders();
    renderRecentOrders();
  } catch (error) {
    showMessage(error.message, 'error');
    document.getElementById('ordersTableWrap').innerHTML = `<p class="empty-note">${escapeHtml(error.message)}</p>`;
    document.getElementById('recentOrdersWrap').innerHTML = `<p class="empty-note">${escapeHtml(error.message)}</p>`;
    if (error.status === 401) window.location.href = '../login.html';
  }
}

function filteredOrders() {
  const query = document.getElementById('ordersSearch').value.trim().toLowerCase();
  const status = document.getElementById('filterOrderStatus').value;
  const payment = document.getElementById('filterPayment').value;
  return allOrders.filter((order) => {
    const items = (order.items || []).map((item) => item.name).join(' ');
    const matchesText = !query || [order.order_number, order.customer_name, order.customer_email, items]
      .some((value) => String(value || '').toLowerCase().includes(query));
    return matchesText && (!status || order.order_status === status) && (!payment || order.payment_method === payment);
  });
}

function renderOrders() {
  const wrap = document.getElementById('ordersTableWrap');
  const orders = filteredOrders();
  if (!orders.length) {
    wrap.innerHTML = '<div class="empty-state"><span class="empty-icon">▤</span><p>No orders match these filters.</p></div>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${orders.map((order) => `
        <tr>
          <td><strong>${escapeHtml(order.order_number)}</strong></td>
          <td>${escapeHtml(order.customer_name)}<small class="table-subtext">${escapeHtml(order.customer_email)}</small></td>
          <td>${escapeHtml(formatDate(order.created_at))}</td>
          <td>${escapeHtml(itemSummary(order.items))}</td>
          <td>${formatPrice(order.total)}</td>
          <td>${escapeHtml(order.payment_method)}</td>
          <td>
            <select class="order-status-select status-${statusSlug(order.order_status)}" data-order-id="${order.id}" aria-label="Update status for ${escapeHtml(order.order_number)}">
              ${['Pending', 'Accepted', 'Completed', 'Rejected'].map((status) =>
                `<option${status === order.order_status ? ' selected' : ''}>${status}</option>`
              ).join('')}
            </select>
          </td>
          <td><button type="button" class="btn-sm btn-view" data-order-detail="${order.id}">View</button></td>
        </tr>`).join('')}
      </tbody>
    </table>
  `;
}

function renderRecentOrders() {
  const wrap = document.getElementById('recentOrdersWrap');
  const recent = allOrders.slice(0, 5);
  if (!recent.length) {
    wrap.innerHTML = '<p class="empty-note">No orders yet. New customer orders will show here.</p>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead>
      <tbody>${recent.map((order) => `
        <tr>
          <td><strong>${escapeHtml(order.order_number)}</strong></td>
          <td>${escapeHtml(order.customer_name)}</td>
          <td>${formatPrice(order.total)}</td>
          <td>${escapeHtml(order.payment_method)}</td>
          <td><span class="status-badge status-${statusSlug(order.order_status)}">${escapeHtml(order.order_status)}</span></td>
          <td><button type="button" class="btn-sm btn-view" data-order-detail="${order.id}">View</button></td>
        </tr>`).join('')}
      </tbody>
    </table>
  `;
}

async function handleOrderChange(event) {
  const select = event.target.closest('[data-order-id]');
  if (!select) return;
  const orderId = select.dataset.orderId;
  const newStatus = select.value;
  select.disabled = true;
  try {
    await window.qtApiRequest(`/api/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ orderStatus: newStatus })
    });
    showMessage('Order status updated.', 'success');
    await Promise.all([loadOrders(), loadStats()]);
  } catch (error) {
    showMessage(error.message, 'error');
    await loadOrders();
  } finally {
    select.disabled = false;
  }
}

function handleOrderClick(event) {
  const button = event.target.closest('[data-order-detail]');
  if (!button) return;
  const order = allOrders.find((item) => String(item.id) === button.dataset.orderDetail);
  if (!order) return;
  document.getElementById('orderDialogTitle').textContent = order.order_number;
  document.getElementById('orderDetailContent').innerHTML = `
    <dl class="order-detail-grid">
      <div><dt>Customer</dt><dd>${escapeHtml(order.customer_name)}</dd></div>
      <div><dt>Email</dt><dd>${escapeHtml(order.customer_email || '—')}</dd></div>
      <div><dt>Phone</dt><dd>${escapeHtml(order.customer_phone || '—')}</dd></div>
      <div><dt>Placed</dt><dd>${escapeHtml(formatDate(order.created_at))}</dd></div>
      <div><dt>Payment</dt><dd>${escapeHtml(order.payment_method)} · ${escapeHtml(order.payment_status)}</dd></div>
      <div><dt>Order status</dt><dd>${escapeHtml(order.order_status)}</dd></div>
    </dl>
    <div class="order-detail-items"><h3>Items</h3>${(order.items || []).map((item) => `
      <div><span>${escapeHtml(item.name)} × ${item.qty}</span><strong>${formatPrice(Number(item.price) * Number(item.qty))}</strong></div>
    `).join('')}</div>
    <p class="order-detail-total">Total <strong>${formatPrice(order.total)}</strong></p>
    ${order.notes ? `<p class="order-notes"><strong>Notes:</strong> ${escapeHtml(order.notes)}</p>` : ''}
  `;
  document.getElementById('orderDialog').showModal();
}

async function loadProducts() {
  try {
    allProducts = await window.qtApiRequest('/api/products');
    renderProducts();
  } catch (error) {
    document.getElementById('productsTableWrap').innerHTML = `<p class="empty-note">${escapeHtml(error.message)}</p>`;
    showMessage(error.message, 'error');
    if (error.status === 401) window.location.href = '../login.html';
  }
}

function renderProducts() {
  const wrap = document.getElementById('productsTableWrap');
  const query = document.getElementById('productsSearch').value.trim().toLowerCase();
  const category = document.getElementById('filterProductCategory').value;
  const products = allProducts.filter((product) =>
    `${product.name} ${product.category} ${product.description || ''}`.toLowerCase().includes(query) &&
    (!category || product.category === category)
  );
  if (!products.length) {
    wrap.innerHTML = '<div class="empty-state"><span class="empty-icon">☕</span><p>No menu items found.</p></div>';
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Drink</th><th>Category</th><th>Price</th><th>Stock</th><th>Availability</th><th>Action</th></tr></thead>
      <tbody>${products.map((product) => {
        const imagePath = window.qtCart.imageSrc(product.image);
        const src = /^(https?:|\/)/i.test(imagePath) ? imagePath : `../${imagePath}`;
        return `<tr>
          <td class="product-cell"><img src="${escapeHtml(src)}" alt="" loading="lazy"><span><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.description || '')}</small></span></td>
          <td>${escapeHtml(product.category)}</td>
          <td>${formatPrice(product.price)}</td>
          <td>${Number(product.quantity) || 0}</td>
          <td><span class="availability ${product.available ? 'is-available' : 'is-unavailable'}">${product.available ? 'Available' : 'Unavailable'}</span></td>
          <td class="table-actions"><button type="button" class="btn-sm btn-edit" data-edit-product="${product.id}">Edit</button><button type="button" class="btn-sm btn-delete" data-delete-product="${product.id}">Delete</button></td>
        </tr>`;
      }).join('')}
      </tbody>
    </table>
  `;
}

function openProductForm(product = null) {
  const panel = document.getElementById('productFormPanel');
  const form = document.getElementById('productForm');
  form.reset();
  form.elements.id.value = product ? product.id : '';
  form.elements.name.value = product ? product.name : '';
  form.elements.category.value = product ? product.category : 'Coffee';
  form.elements.price.value = product ? product.price : '';
  form.elements.quantity.value = product ? Number(product.quantity) || 0 : 0;
  form.elements.image.value = product ? product.image : '';
  form.elements.description.value = product ? product.description || '' : '';
  form.elements.available.checked = product ? Boolean(product.available) : true;
  document.getElementById('productFormTitle').textContent = product ? 'Edit menu item' : 'Add a drink';
  document.getElementById('saveProductBtn').textContent = product ? 'Save changes' : 'Save product';
  panel.hidden = false;
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  form.elements.name.focus();
}

function closeProductForm() {
  document.getElementById('productFormPanel').hidden = true;
  document.getElementById('productForm').reset();
}

async function saveProduct(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const id = form.elements.id.value;
  const product = {
    name: form.elements.name.value.trim(),
    category: form.elements.category.value,
    price: Number(form.elements.price.value),
    image: form.elements.image.value.trim(),
    description: form.elements.description.value.trim(),
    quantity: Number(form.elements.quantity.value),
    available: form.elements.available.checked
  };
  const button = document.getElementById('saveProductBtn');
  button.disabled = true;
  try {
    await window.qtApiRequest(id ? `/api/products/${id}` : '/api/products', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(product)
    });
    closeProductForm();
    showMessage(id ? 'Menu item updated.' : 'Menu item added.', 'success');
    await loadProducts();
  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

async function handleProductClick(event) {
  const editButton = event.target.closest('[data-edit-product]');
  if (editButton) {
    const product = allProducts.find((item) => String(item.id) === editButton.dataset.editProduct);
    if (product) openProductForm(product);
    return;
  }
  const deleteButton = event.target.closest('[data-delete-product]');
  if (!deleteButton) return;
  const product = allProducts.find((item) => String(item.id) === deleteButton.dataset.deleteProduct);
  if (!product || !confirm(`Remove ${product.name} from the menu?`)) return;
  try {
    await window.qtApiRequest(`/api/products/${product.id}`, { method: 'DELETE' });
    showMessage('Menu item removed.', 'success');
    await loadProducts();
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

async function loadCustomers() {
  const wrap = document.getElementById('customersTableWrap');
  try {
    const customers = await window.qtApiRequest('/api/customers');
    if (!customers.length) {
      wrap.innerHTML = '<p class="empty-note">Customer accounts will appear here when they register.</p>';
      return;
    }
    wrap.innerHTML = `
      <table><thead><tr><th>Customer</th><th>Email</th><th>Joined</th><th>Orders</th><th>Total spent</th></tr></thead>
      <tbody>${customers.map((customer) => `<tr>
        <td><strong>${escapeHtml(customer.name)}</strong></td><td>${escapeHtml(customer.email)}</td>
        <td>${escapeHtml(formatDate(customer.created_at))}</td><td>${customer.order_count}</td><td>${formatPrice(customer.total_spent)}</td>
      </tr>`).join('')}</tbody></table>
    `;
  } catch (error) {
    wrap.innerHTML = `<p class="empty-note">${escapeHtml(error.message)}</p>`;
    showMessage(error.message, 'error');
  }
}

async function loadSettings() {
  try {
    const settings = await window.qtApiRequest('/api/settings');
    const form = document.getElementById('settingsForm');
    form.elements.cafeName.value = settings.cafeName;
    form.elements.contactEmail.value = settings.contactEmail;
    form.elements.businessHours.value = settings.businessHours;
    ['gcash', 'maya', 'qrPh', 'cash'].forEach((key) => {
      form.querySelector(`[name="paymentMethods.${key}"]`).checked = Boolean(settings.paymentMethods[key]);
    });
    ['newOrders', 'lowStock', 'dailySummary'].forEach((key) => {
      form.querySelector(`[name="notifications.${key}"]`).checked = Boolean(settings.notifications[key]);
    });
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

async function saveSettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const settings = {
    cafeName: form.elements.cafeName.value.trim(),
    contactEmail: form.elements.contactEmail.value.trim(),
    businessHours: form.elements.businessHours.value.trim(),
    paymentMethods: {},
    notifications: {}
  };
  ['gcash', 'maya', 'qrPh', 'cash'].forEach((key) => {
    settings.paymentMethods[key] = form.querySelector(`[name="paymentMethods.${key}"]`).checked;
  });
  ['newOrders', 'lowStock', 'dailySummary'].forEach((key) => {
    settings.notifications[key] = form.querySelector(`[name="notifications.${key}"]`).checked;
  });
  const button = document.getElementById('saveSettingsBtn');
  button.disabled = true;
  try {
    await window.qtApiRequest('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
    showMessage('Settings saved.', 'success');
  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

function selectSettingsTab(name) {
  document.querySelectorAll('[data-settings-tab]').forEach((tab) => {
    const selected = tab.dataset.settingsTab === name;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
  });
  document.querySelectorAll('[data-settings-content]').forEach((panel) => {
    const selected = panel.dataset.settingsContent === name;
    panel.classList.toggle('active', selected);
    panel.hidden = !selected;
  });
}

function exportOrdersExcel() {
  const orders = filteredOrders();
  if (!orders.length) {
    showMessage('No orders to export.', 'error');
    return;
  }
  const rows = orders.map((order) => ({
    'Order Number': order.order_number,
    'Customer': order.customer_name,
    'Email': order.customer_email || '',
    'Date': formatDate(order.created_at),
    'Items': itemSummary(order.items),
    'Total': Number(order.total || 0),
    'Payment': order.payment_method,
    'Status': order.order_status
  }));
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');
  XLSX.writeFile(workbook, 'queue-tea-orders.xlsx');
  showMessage('Excel export downloaded.', 'success');
}

function exportOrdersPdf() {
  const orders = filteredOrders();
  if (!orders.length) {
    showMessage('No orders to export.', 'error');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(16);
  doc.text('QUEUE-TEA HEAVEN CAFÉ - Orders', 14, 16);
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 23);
  const body = orders.map((order) => [
    order.order_number,
    order.customer_name,
    formatDate(order.created_at),
    itemSummary(order.items),
    '₱' + Number(order.total || 0).toFixed(2),
    order.payment_method,
    order.order_status
  ]);
  doc.autoTable({
    head: [['Order', 'Customer', 'Date', 'Items', 'Total', 'Payment', 'Status']],
    body,
    startY: 28,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [67, 35, 19] }
  });
  doc.save('queue-tea-orders.pdf');
  showMessage('PDF export downloaded.', 'success');
}

function itemSummary(items) {
  return (items || []).map((item) => `${item.name} ×${item.qty}`).join(', ');
}

function formatPrice(value) {
  return '₱' + Number(value || 0).toFixed(2);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function statusSlug(status) {
  return String(status || 'pending').toLowerCase().replace(/[^a-z]+/g, '-');
}

function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value == null ? '' : String(value);
  return element.innerHTML;
}

function showMessage(message, type = 'success') {
  const target = document.getElementById('adminMessage');
  if (!target) return;
  target.textContent = message;
  target.className = `admin-message is-visible ${type}`;
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => {
    target.classList.remove('is-visible');
  }, 4500);
}
