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
  const successPanel = document.getElementById('successPanel');
  const txnRefEl = document.getElementById('txnRef');
  const orderNumEl = document.getElementById('orderNum');
  const orderTotalEl = document.getElementById('orderTotal');
  const orderPaymentEl = document.getElementById('orderPayment');
  const qrCodeEl = document.getElementById('qrCode');
  const paymentMethodRadios = document.querySelectorAll('input[name="paymentMethod"]');
  const paymentPreview = document.getElementById('paymentPreview');

  // Pre-fill checkout with logged-in customer info
  const customerJson = localStorage.getItem('qt_customer');
  if (customerJson && checkoutForm) {
    try {
      const customer = JSON.parse(customerJson);
      const nameInput = checkoutForm.querySelector('input[name="customerName"]');
      const emailInput = checkoutForm.querySelector('input[name="customerEmail"]');
      if (nameInput && customer.name) nameInput.value = customer.name;
      if (emailInput && customer.email) emailInput.value = customer.email;
    } catch (err) {}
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
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" onerror="this.style.display='none'; this.parentElement.innerHTML='<div style=\\'width:100%;height:100%;background:var(--cream);display:flex;align-items:center;justify-content:center;font-size:2rem;\\'>🥤</div>';">
        </div>
          <div class="cart-item-info">
          <h4>${escapeHtml(item.name)}</h4>
          <p>${escapeHtml(item.category)}</p>
          <div class="cart-item-qty">Qty: ${item.qty} × ${formatPrice(item.price)}</div>
          ${item.sugarLevel ? `<div class="cart-item-sugar">Sugar: ${escapeHtml(item.sugarLevel)}</div>` : ''}
        </div>
        <button class="cart-item-remove" data-id="${item.id}">&times;</button>
      `;
      cartList.appendChild(itemEl);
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
  }

  // Checkout button - requires customer login
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      const customerJson = localStorage.getItem('qt_customer');
      if (!customerJson) {
        alert('Please login or register before proceeding to checkout.');
        window.location.href = 'customer-login.html';
        return;
      }
      showMopModal();
    });
  }

  function showMopModal() {
    const overlay = document.getElementById('mopModalOverlay');
    const card = document.getElementById('mopModalCard');
    const optionsEl = document.getElementById('mopOptions');
    const confirmBtn = document.getElementById('mopConfirmBtn');
    const mopOrderTotal = document.getElementById('mopOrderTotal');
    const paymentMethods = [
      { key: 'GCash', icon: '📱', label: 'GCash' },
      { key: 'Maya', icon: '📱', label: 'Maya' },
      { key: 'QR Ph', icon: '📷', label: 'QR Ph' },
      { key: 'Cash', icon: '💵', label: 'Cash' }
    ];
    let selected = paymentMethods[0].key;
    optionsEl.innerHTML = paymentMethods.map((m) => `
      <button type="button" class="btn btn-primary mop-option-btn ${m.key === selected ? 'selected' : ''}" onclick="selectMop('${m.key}')" data-method="${m.key}">
        <span class="mop-icon-sm">${m.icon}</span>${m.label}
      </button>
    `).join('');
    // Update total amount in modal
    if (mopOrderTotal) {
      mopOrderTotal.textContent = formatPrice(window.qtCart.getCartTotal());
    }
    confirmBtn.disabled = true;
    overlay.classList.add('show');
    // Click outside to close
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeMopModal();
    }, { once: true });
    window.selectMop = (key) => {
      selected = key;
      optionsEl.querySelectorAll('.mop-option-btn').forEach((btn) => {
        btn.classList.toggle('selected', btn.dataset.method === key);
      });
      confirmBtn.disabled = false;
    };
    confirmBtn.onclick = () => {
      // Set the selected payment method in the form
      const radio = document.querySelector(`input[name="paymentMethod"][value="${selected}"]`);
      if (radio) radio.checked = true;
      closeMopModal();
      // Go directly to receipt/success panel
      showReceiptDirectly(selected);
    };
  }

  function closeMopModal() {
    document.getElementById('mopModalOverlay').classList.remove('show');
  }
  window.closeMopModal = closeMopModal;

  function showReceiptDirectly(paymentMethod) {
    const formData = new FormData(checkoutForm);
    const customerName = formData.get('customerName');
    const customerEmail = formData.get('customerEmail');
    const customerPhone = formData.get('customerPhone');
    const notes = formData.get('notes');

    if (!customerPhone || customerPhone.trim() === '') {
      alert('Please enter your phone number before proceeding to checkout.');
      return;
    }
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      alert('Phone number must be at least 10 digits.');
      return;
    }

    const items = window.qtCart.cart.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      price: parseFloat(i.price),
      qty: i.qty,
      sugarLevel: i.sugarLevel || '50%'
    }));
    const total = window.qtCart.getCartTotal();

    // Estimated delivery time: min 1 min, max 1 min 30 sec (60 to 90 seconds)
    const estSeconds = Math.floor(Math.random() * 31) + 60;
    const estMinutes = Math.floor(estSeconds / 60);
    const estSecs = estSeconds % 60;
    const estTimeText = estMinutes + ' min ' + estSecs + ' sec';

    const transactionRef = 'QT-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
    const orderNumber = transactionRef;
    const paymentStatus = 'Paid';
    const orderStatus = 'Pending';
    const orderId = Date.now();

    const orderObj = {
      id: orderId,
      order_number: transactionRef,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      items: items,
      total: total,
      payment_method: paymentMethod,
      transaction_reference: transactionRef,
      payment_status: paymentStatus,
      order_status: orderStatus,
      notes: notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      estimated_time: estTimeText,
      estimated_completed_at: new Date(Date.now() + estSeconds * 1000).toISOString()
    };

    // Save to localStorage
    const storedOrders = JSON.parse(localStorage.getItem('qt_orders') || '[]');
    storedOrders.push(orderObj);
    localStorage.setItem('qt_orders', JSON.stringify(storedOrders));

    // Deduct product quantities
    const products = JSON.parse(localStorage.getItem('qt_products') || '[]');
    items.forEach((item) => {
      const p = products.find((p) => p.id === item.id);
      if (p && p.quantity !== undefined) {
        p.quantity = Math.max(0, p.quantity - item.qty);
      }
    });
    localStorage.setItem('qt_products', JSON.stringify(products));

    // Show success panel with smooth animation
    cartFilled.style.display = 'none';
    checkoutFormPanel.style.display = 'none';
    successPanel.classList.add('show');
    successPanel.style.opacity = '0';
    successPanel.style.transition = 'opacity 0.4s ease';
    requestAnimationFrame(() => {
      successPanel.style.opacity = '1';
    });
    successPanel.scrollIntoView({ behavior: 'smooth' });

    txnRefEl.textContent = transactionRef;
    orderNumEl.textContent = '#' + orderNumber.split('-').pop();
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
    badge.className = 'status-badge status-paid';

    document.getElementById('orderEstTime').textContent = estTimeText + ' to receive your order';

    window.qtCart.clearCart();

    
  }
  paymentMethodRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      const val = radio.value;
      if (val === 'Cash') {
        paymentPreview.style.display = 'none';
      } else {
        paymentPreview.style.display = 'block';
      }
    });
  });

  // Confirm payment (form submit - fallback if user presses Enter)
  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = checkoutForm.querySelector('button[type="submit"]');
    const original = btn.textContent;
    btn.textContent = 'Processing...';
    btn.disabled = true;

    const formData = new FormData(checkoutForm);
    const customerName = formData.get('customerName');
    const customerEmail = formData.get('customerEmail');
    const customerPhone = formData.get('customerPhone');
    const notes = formData.get('notes');
    // Get payment method from MOP modal (stored in radio)
    const paymentMethodRadio = document.querySelector('input[name="paymentMethod"]:checked');
    const paymentMethod = paymentMethodRadio ? paymentMethodRadio.value : 'Cash';

    if (!customerPhone || customerPhone.trim() === '') {
      alert('Please enter your phone number before proceeding to checkout.');
      btn.textContent = original;
      btn.disabled = false;
      return;
    }
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      alert('Phone number must be at least 10 digits.');
      btn.textContent = original;
      btn.disabled = false;
      return;
    }

    const items = window.qtCart.cart.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      price: parseFloat(i.price),
      qty: i.qty,
      sugarLevel: i.sugarLevel || '50%'
    }));
    const total = window.qtCart.getCartTotal();

    // Payment processing delay
    await new Promise((r) => setTimeout(r, 1500));
    const paymentSuccess = Math.random() < 0.9;
    const transactionRef = 'QT-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
    const paymentStatus = paymentSuccess ? 'Paid' : 'Failed';
    const orderStatus = paymentSuccess ? 'Pending' : 'Cancelled';

    let orderNumber = transactionRef;

    // Prepare order object for localStorage
    const orderId = Date.now();
    // Estimated delivery time: min 1 min, max 1 min 30 sec (60 to 90 seconds)
    const estSeconds = Math.floor(Math.random() * 31) + 60;
    const estMinutes = Math.floor(estSeconds / 60);
    const estSecs = estSeconds % 60;
    const estTimeText = estMinutes + ' min ' + estSecs + ' sec';

    const orderObj = {
      id: orderId,
      order_number: transactionRef,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      items: items,
      total: total,
      payment_method: paymentMethod,
      transaction_reference: transactionRef,
      payment_status: paymentStatus,
      order_status: orderStatus,
      notes: notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      estimated_time: estTimeText,
      estimated_completed_at: new Date(Date.now() + estSeconds * 1000).toISOString()
    };

    // Always save to localStorage for dashboard
    const storedOrders = JSON.parse(localStorage.getItem('qt_orders') || '[]');
    storedOrders.push(orderObj);
    localStorage.setItem('qt_orders', JSON.stringify(storedOrders));

    // Deduct product quantities from menu
    const products = JSON.parse(localStorage.getItem('qt_products') || '[]');
    items.forEach((item) => {
      const p = products.find((p) => p.id === item.id);
      if (p && p.quantity !== undefined) {
        p.quantity = Math.max(0, p.quantity - item.qty);
      }
    });
    localStorage.setItem('qt_products', JSON.stringify(products));

    // Show success/failure panel
    cartFilled.style.display = 'none';
    checkoutFormPanel.style.display = 'none';
    successPanel.style.display = 'block';
    successPanel.scrollIntoView({ behavior: 'smooth' });

    txnRefEl.textContent = transactionRef;
    orderNumEl.textContent = '#' + orderNumber.split('-').pop();
    orderTotalEl.textContent = formatPrice(total);
    orderPaymentEl.textContent = paymentMethod;

    // Payment method icon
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
    badge.className = 'status-badge ' + (paymentSuccess ? 'status-paid' : 'status-failed');

    document.getElementById('orderEstTime').textContent = orderObj.estimated_time + ' to receive your order';

    if (paymentSuccess) {
      window.qtCart.clearCart();
    }


  });

  window.printReceipt = function() {
    const orderDetails = document.getElementById('orderDetails').innerHTML;
    const win = window.open('', '', 'width=600,height=800');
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
            <p><strong>Order #:</strong> <span id="rOrderNum">-</span></p>
            <p><strong>Customer:</strong> <span id="rCustomerName">-</span></p>
            <p><strong>Phone:</strong> <span id="rCustomerPhone">-</span></p>
            <p><strong>Date:</strong> <span id="rDate">-</span></p>
            <p><strong>Payment:</strong> <span id="rPayment">-</span></p>
            <p><strong>Status:</strong> <span id="rStatus">-</span></p>
          </div>
          <div class="items">
            <h3>Items</h3>
            <div id="rItems"></div>
          </div>
          <div class="total">
            <span>Total:</span> <span id="rTotal">-</span>
          </div>
          <div class="footer">
            <p>Thank you for your order!</p>
          </div>
        </div>
        <script>
          document.getElementById('rOrderNum').textContent = '${orderNumber.split('-')[1]}';
          document.getElementById('rCustomerName').textContent = '${escapeHtml(customerName)}';
          document.getElementById('rCustomerPhone').textContent = '${escapeHtml(customerPhone)}';
          document.getElementById('rDate').textContent = new Date().toLocaleString();
          document.getElementById('rPayment').textContent = '${escapeHtml(paymentMethod)}';
          document.getElementById('rStatus').textContent = '${escapeHtml(paymentStatus)}';
          document.getElementById('rTotal').textContent = '${formatPrice(total)}';
          const items = ${JSON.stringify(items)};
          const itemsEl = document.getElementById('rItems');
          items.forEach(i => {
            const p = document.createElement('p');
            p.textContent = i.name + ' ×' + i.qty + '  ₱' + parseFloat(i.price).toFixed(2);
            itemsEl.appendChild(p);
          });
          window.print();
        </script>
      </body>
      </html>
    `);
    win.document.close();
  };

  renderCart();
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
