document.addEventListener('DOMContentLoaded', async () => {
  const wrap = document.getElementById('ordersTableWrap');
  const noOrdersMsg = document.getElementById('noOrdersMsg');
  try {
    const session = await window.qtApiRequest('/api/customer/session');
    if (!session.authenticated) {
      localStorage.removeItem('qt_customer');
      window.location.href = 'customer-login.html';
      return;
    }
    localStorage.setItem('qt_customer', JSON.stringify(session.customer));
    document.getElementById('customerName').textContent = session.customer.name || session.customer.email;

    const logout = async (event) => {
      event.preventDefault();
      try {
        await window.qtApiRequest('/api/customer/logout', { method: 'POST' });
      } catch (error) {
        alert(error.message);
        return;
      }
      localStorage.removeItem('qt_customer');
      window.location.href = 'customer-login.html';
    };
    document.getElementById('sidebarLogout').addEventListener('click', logout);
    document.getElementById('headerLogout').addEventListener('click', logout);

    const orders = await window.qtApiRequest('/api/customer/orders');
    if (orders.length === 0) {
      wrap.innerHTML = '';
      noOrdersMsg.style.display = 'block';
      return;
    }
    noOrdersMsg.style.display = 'none';
    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Order #</th><th>Date</th><th>Items</th><th>Total</th>
            <th>Payment</th><th>Payment Status</th><th>Order Status</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map((order) => {
            const itemSummary = order.items.map((item) => `${item.name} ×${item.qty}`).join(', ');
            const date = new Date(order.created_at).toLocaleString();
            return `<tr>
              <td><strong>${escapeHtml(order.order_number)}</strong></td>
              <td>${escapeHtml(date)}</td>
              <td>${escapeHtml(itemSummary)}</td>
              <td>${formatPrice(order.total)}</td>
              <td>${escapeHtml(order.payment_method)}</td>
              <td><span class="status-badge ${getStatusClass(order.payment_status)}">${escapeHtml(order.payment_status)}</span></td>
              <td><span class="status-badge ${getOrderStatusClass(order.order_status)}">${escapeHtml(order.order_status)}</span></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;
  } catch (error) {
    wrap.innerHTML = `<p class="text-muted">${escapeHtml(error.message)}</p>`;
  }
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : text;
  return div.innerHTML;
}

function formatPrice(price) {
  return '₱' + Number(price).toFixed(2);
}

function getStatusClass(status) {
  return status === 'Paid' ? 'status-paid' : status === 'Failed' ? 'status-failed' : 'status-pending';
}

function getOrderStatusClass(status) {
  return status === 'Completed' || status === 'Accepted'
    ? 'status-completed'
    : status === 'Rejected' ? 'status-failed' : 'status-pending';
}
