document.addEventListener('DOMContentLoaded', () => {
  const cartEmpty = document.getElementById('cartEmpty');
  const cartFilled = document.getElementById('cartFilled');
  const cartList = document.getElementById('cartList');
  const itemCountEl = document.getElementById('itemCount');
  const subtotalEl = document.getElementById('cartSubtotal');
  const totalEl = document.getElementById('cartTotal');
  const checkoutBtn = document.getElementById('checkoutBtn');
  const checkoutFormPanel = document.getElementById('checkoutFormPanel');
  const checkoutForm = document.getElementById('checkoutForm');
  const formMsg = document.getElementById('formMsg');
  const paymentMsg = document.getElementById('mopError');
  const successPanel = document.getElementById('successPanel');
  const txnRefEl = document.getElementById('txnRef');
  const orderNumEl = document.getElementById('orderNum');
  const orderTotalEl = document.getElementById('orderTotal');
  const orderPaymentEl = document.getElementById('orderPayment');
  let latestReceipt = null;

  // Pre-fill checkout with logged-in customer info
  const customerJson = localStorage.getItem('qt_customer');
  if (customerJson && checkoutForm) {
    try {
      const customer = JSON.parse(customerJson);
      const nameInput = checkoutForm.querySelector('input[name="customerName"]');
      const emailInput = checkoutForm.querySelector('input[name="customerEmail"]');
      if (nameInput && customer.name) nameInput.value = customer.name;
      if (emailInput && customer.email) emailInput.value = customer.email;
    } catch (error) {
      localStorage.removeItem('qt_customer');
      console.error('Could not read the saved customer profile.', error);
    }
  }

  function renderCart() {
    const { cart } = window.qtCart;
    if (!cart || cart.length === 0) {
      cartEmpty.style.display = 'block';
      cartFilled.style.display = 'none';
      checkoutFormPanel.style.display = 'none';
      return;
    }
    cartEmpty.style.display = 'none';
    cartFilled.style.display = 'block';
    checkoutFormPanel.style.display = 'block';

    itemCountEl.textContent = cart.reduce((sum, i) => sum + i.qty, 0) + ' items';

    cartList.innerHTML = '';
    let subtotal = 0;
    cart.forEach((item) => {
      subtotal += parseFloat(item.price) * item.qty;
      const itemEl = document.createElement('div');
      itemEl.className = 'cart-item';
      itemEl.innerHTML = `
        <div class="cart-item-img">
          <img src="${escapeHtml(window.qtCart.imageSrc(item.image))}" alt="${escapeHtml(item.name)}">
        </div>
          <div class="cart-item-info">
          <h4>${escapeHtml(item.name)}</h4>
          <p>${escapeHtml(item.category)}</p>
          <div class="cart-qty-control" role="group" aria-label="Quantity for ${escapeHtml(item.name)}">
            <button type="button" class="cart-qty-change" data-id="${item.id}" data-change="-1" aria-label="Decrease quantity of ${escapeHtml(item.name)}" ${item.qty <= 1 ? 'disabled' : ''}>−</button>
            <span>${item.qty}</span>
            <button type="button" class="cart-qty-change" data-id="${item.id}" data-change="1" aria-label="Increase quantity of ${escapeHtml(item.name)}">+</button>
          </div>
          <p class="cart-item-qty">${formatPrice(item.price)} each</p>
          ${item.sugarLevel ? `<div class="cart-item-sugar">Sugar: ${escapeHtml(item.sugarLevel)}</div>` : ''}
        </div>
        <button class="cart-item-remove" data-id="${item.id}">&times;</button>
      `;
      cartList.appendChild(itemEl);
      itemEl.querySelector('img').addEventListener('error', (event) => {
        const placeholder = document.createElement('div');
        placeholder.className = 'image-fallback';
        placeholder.textContent = '🥤';
        event.currentTarget.replaceWith(placeholder);
      }, { once: true });
    });

    subtotalEl.textContent = formatPrice(subtotal);
    totalEl.textContent = formatPrice(subtotal);

    cartList.querySelectorAll('.cart-item-remove').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.getAttribute('data-id'));
        window.qtCart.removeFromCart(id);
        renderCart();
      });
    });

    cartList.querySelectorAll('.cart-qty-change').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.getAttribute('data-id'));
        const change = parseInt(btn.getAttribute('data-change'));
        const item = window.qtCart.cart.find((cartItem) => cartItem.id === id);
        if (!item || (change !== 1 && change !== -1)) return;

        if (change > 0) {
          const available = Number(item.quantity);
          if (Number.isFinite(available) && item.qty >= available) {
            alert(`Only ${available} of this drink are available.`);
            return;
          }
          window.qtCart.setCartItemQuantity(id, item.qty + 1);
        } else if (item.qty > 1) {
          window.qtCart.setCartItemQuantity(id, item.qty - 1);
        }

        renderCart();
      });
    });
  }

  // Checkout button - requires customer login
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', async () => {
      try {
        const session = await window.qtApiRequest('/api/customer/session');
        if (!session.authenticated) {
          localStorage.removeItem('qt_customer');
          alert('Please login or register before proceeding to checkout.');
          window.location.href = 'customer-login.html';
          return;
        }
        localStorage.setItem('qt_customer', JSON.stringify(session.customer));
        await showMopModal();
      } catch (error) {
        formMsg.textContent = error.message;
        formMsg.className = 'form-msg error';
      }
    });
  }

  async function showMopModal() {
    const overlay = document.getElementById('mopModalOverlay');
    const optionsEl = document.getElementById('mopOptions');
    const confirmBtn = document.getElementById('mopConfirmBtn');
    const mopOrderTotal = document.getElementById('mopOrderTotal');
    paymentMsg.textContent = '';
    const enabledMethods = await window.qtApiRequest('/api/payment-methods');
    const paymentMethods = [
      { key: 'GCash', icon: '📱', label: 'GCash' },
      { key: 'Maya', icon: '📱', label: 'Maya' },
      { key: 'QR Ph', icon: '📷', label: 'QR Ph' },
      { key: 'Cash', icon: '💵', label: 'Cash' }
    ].filter((method) => enabledMethods[method.key === 'QR Ph' ? 'qrPh' : method.key.toLowerCase()]);
    if (paymentMethods.length === 0) throw new Error('No payment methods are currently available.');
    let selected = paymentMethods[0].key;
    optionsEl.innerHTML = paymentMethods.map((m) => `
      <button type="button" class="btn btn-primary mop-option-btn ${m.key === selected ? 'selected' : ''}" data-method="${m.key}">
        <span class="mop-icon-sm">${m.icon}</span>${m.label}
      </button>
    `).join('');
    optionsEl.onclick = (event) => {
      const option = event.target.closest('[data-method]');
      if (!option) return;
      selected = option.dataset.method;
      optionsEl.querySelectorAll('.mop-option-btn').forEach((button) => {
        button.classList.toggle('selected', button.dataset.method === selected);
      });
    };
    // Update total amount in modal
    if (mopOrderTotal) {
      mopOrderTotal.textContent = formatPrice(window.qtCart.getCartTotal());
    }
    confirmBtn.disabled = false;
    overlay.classList.add('show');
    // Click outside to close
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeMopModal();
    }, { once: true });
    confirmBtn.onclick = async () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Placing order...';
      paymentMsg.textContent = '';
      try {
        const placed = await showReceiptDirectly(selected);
        if (placed) closeMopModal();
      } catch (error) {
        paymentMsg.textContent = error.message;
      } finally {
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Confirm Order';
      }
    };
  }

  function closeMopModal() {
    document.getElementById('mopModalOverlay').classList.remove('show');
  }
  document.getElementById('mopCancelBtn').addEventListener('click', closeMopModal);

  async function showReceiptDirectly(paymentMethod) {
    const formData = new FormData(checkoutForm);
    const customerName = formData.get('customerName');
    const customerPhone = formData.get('customerPhone');
    const notes = formData.get('notes');

    if (!customerPhone || customerPhone.trim() === '') {
      throw new Error('Please enter your phone number before proceeding to checkout.');
    }
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      throw new Error('Phone number must contain at least 10 digits.');
    }

    const items = window.qtCart.cart.map((i) => ({
      id: i.id,
      qty: i.qty,
      sugarLevel: i.sugarLevel || '50%'
    }));
    const order = await window.qtApiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ customerPhone, items, paymentMethod, notes })
    });
    const transactionRef = order.transactionReference;
    const orderNumber = order.orderNumber;
    const paymentStatus = order.paymentStatus;
    const total = order.total;

    // Show success panel with smooth animation
    cartFilled.style.display = 'none';
    checkoutFormPanel.style.display = 'none';
    successPanel.style.display = 'block';
    successPanel.classList.add('show');
    successPanel.style.opacity = '0';
    successPanel.style.transition = 'opacity 0.4s ease';
    requestAnimationFrame(() => {
      successPanel.style.opacity = '1';
    });
    successPanel.scrollIntoView({ behavior: 'smooth' });

    txnRefEl.textContent = transactionRef;
    orderNumEl.textContent = orderNumber;
    orderTotalEl.textContent = formatPrice(total);
    orderPaymentEl.textContent = paymentMethod;

    const paymentIcons = {
      'GCash': '📱',
      'Maya': '📱',
      'QR Ph': '📷',
      'Cash': '💵'
    };
    const paymentIconEl = document.getElementById('orderPaymentIcon');
    if (paymentIconEl) {
      paymentIconEl.textContent = paymentIcons[paymentMethod] || '💳';
    }

    const badge = successPanel.querySelector('.status-badge');
    badge.textContent = paymentStatus;
    const paymentStatusClass = paymentStatus === 'Paid'
      ? 'status-paid'
      : paymentStatus === 'Failed' ? 'status-failed' : 'status-pending';
    badge.className = `status-badge ${paymentStatusClass}`;

    document.getElementById('orderEstTime').textContent = 'The café will confirm your pickup time.';

    latestReceipt = {
      orderNumber,
      customerName,
      customerPhone,
      paymentMethod,
      paymentStatus,
      total,
      items: window.qtCart.cart.map((item) => ({ name: item.name, qty: item.qty, price: item.price })),
      createdAt: new Date().toLocaleString()
    };
    window.qtCart.clearCart();
    return true;
  }
  checkoutForm.addEventListener('submit', (event) => {
    event.preventDefault();
    checkoutBtn.click();
  });

  window.printReceipt = function() {
    if (!latestReceipt) return;
    const win = window.open('', '', 'width=600,height=800');
    if (!win) {
      alert('Allow pop-ups to print your receipt.');
      return;
    }
    const receiptItems = latestReceipt.items.map((item) =>
      `<p>${escapeHtml(item.name)} ×${item.qty} &nbsp; ${formatPrice(item.price)}</p>`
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
            <p><strong>Order #:</strong> <span>${escapeHtml(latestReceipt.orderNumber)}</span></p>
            <p><strong>Customer:</strong> <span>${escapeHtml(latestReceipt.customerName)}</span></p>
            <p><strong>Phone:</strong> <span>${escapeHtml(latestReceipt.customerPhone)}</span></p>
            <p><strong>Date:</strong> <span>${escapeHtml(latestReceipt.createdAt)}</span></p>
            <p><strong>Payment:</strong> <span>${escapeHtml(latestReceipt.paymentMethod)}</span></p>
            <p><strong>Status:</strong> <span>${escapeHtml(latestReceipt.paymentStatus)}</span></p>
          </div>
          <div class="items">
            <h3>Items</h3>
            ${receiptItems}
          </div>
          <div class="total">
            <span>Total:</span> <span>${formatPrice(latestReceipt.total)}</span>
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
  };

  renderCart();
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
