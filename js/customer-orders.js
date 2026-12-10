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
    const customerName = document.getElementById('customerName');
    if (customerName) customerName.textContent = session.customer.name || session.customer.email;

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
    const sidebarLogout = document.getElementById('sidebarLogout');
    if (sidebarLogout) sidebarLogout.addEventListener('click', logout);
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
            <th>Payment</th><th>Payment Status</th><th>Order Status</th><th>Receipt</th>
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
              <td><button type="button" class="btn-sm btn-view" data-print-receipt="${order.id}">Print</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;

    wrap.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-print-receipt]');
      if (!btn) return;
      const order = orders.find((o) => String(o.id) === btn.dataset.printReceipt);
      if (order) printCustomerReceipt(order);
    });
  } catch (error) {
    wrap.innerHTML = `<p class="text-muted">${escapeHtml(error.message)}</p>`;
  }
});

function printCustomerReceipt(order) {
  const win = window.open('', '', 'width=600,height=800');
  if (!win) {
    alert('Allow pop-ups to print your receipt.');
    return;
  }
  const items = (order.items || []).map((item) =>
    `<p>${escapeHtml(item.name)} ×${item.qty} &nbsp; ${formatPrice(Number(item.price) * Number(item.qty))}</p>`
  ).join('');
  win.document.write(`
    <html>
    <head><title>Receipt - QUEUE-TEA HEAVEN CAFÉ</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
      .receipt { max-width: 400px; margin: 0 auto; border: 2px solid #8b5a2b; border-radius: 10px; padding: 20px; background: #fff; }
      .header { text-align: center; border-bottom: 2px solid #8b5a2b; padding-bottom: 10px; margin-bottom: 20px; }
      .header h1 { color: #8b5a2b; margin: 0; font-size: 24px; }
      .header p { margin: 5px 0; font-size: 14px; }
      .details { margin-bottom: 20px; }
      .details p { margin: 5px 0; font-size: 14px; display: flex; justify-content: space-between; }
      .items { border-top: 1px solid #ddd; padding-top: 10px; margin-bottom: 20px; }
      .items p { margin: 5px 0; font-size: 14px; }
      .total { font-size: 18px; font-weight: bold; text-align: right; border-top: 2px solid #8b5a2b; padding-top: 10px; }
      .footer { text-align: center; font-size: 12px; color: #666; margin-top: 20px; }
      @media print { body { padding: 0; } .receipt { border: none; box-shadow: none; } }
    </style>
    </head>
    <body>
      <div class="receipt">
        <div class="header">
          <h1>QUEUE-TEA HEAVEN CAFÉ</h1>
          <p>Happiness in every sip</p>
        </div>
        <div class="details">
          <p><strong>Order #:</strong> <span>${escapeHtml(order.order_number)}</span></p>
          <p><strong>Customer:</strong> <span>${escapeHtml(order.customer_name || '')}</span></p>
          <p><strong>Date:</strong> <span>${escapeHtml(new Date(order.created_at).toLocaleString())}</span></p>
          <p><strong>Payment:</strong> <span>${escapeHtml(order.payment_method)}</span></p>
          <p><strong>Status:</strong> <span>${escapeHtml(order.order_status)}</span></p>
        </div>
        <div class="items">
          <h3>Items</h3>
          ${items}
        </div>
        <div class="total">
          <span>Total:</span> <span>${formatPrice(order.total)}</span>
        </div>
        <div class="footer">
          <p>Thank you for your order!</p>
        </div>
      </div>
    </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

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
