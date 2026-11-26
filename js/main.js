// Shared API base
const API_BASE = '';

// Cart state (stored in localStorage for persistence across pages)
let cart = JSON.parse(localStorage.getItem('qt_cart')) || [];

// Update cart badge count
function updateCartBadge() {
  const countEl = document.getElementById('cart-count');
  if (!countEl) return;
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  countEl.textContent = totalQty;
  if (totalQty > 0) {
    countEl.classList.add('visible');
  } else {
    countEl.classList.remove('visible');
  }
}

// Add item to cart
function addToCart(product, qty = 1) {
  const existing = cart.find((c) => c.id === product.id);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ ...product, qty });
  }
  localStorage.setItem('qt_cart', JSON.stringify(cart));
  updateCartBadge();
  return cart;
}

// Remove item from cart
function removeFromCart(productId) {
  cart = cart.filter((c) => c.id !== productId);
  window.qtCart.cart = cart;
  localStorage.setItem('qt_cart', JSON.stringify(cart));
  updateCartBadge();
  return cart;
}

// Get cart total
function getCartTotal() {
  return cart.reduce((sum, item) => sum + parseFloat(item.price) * item.qty, 0);
}

// Clear cart
function clearCart() {
  cart = [];
  window.qtCart.cart = cart;
  localStorage.setItem('qt_cart', JSON.stringify(cart));
  updateCartBadge();
}

// Currency formatter
function formatPrice(price) {
  return '₱' + parseFloat(price).toFixed(2);
}

// Initialize on all pages
document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  animateStats();

  // Open directly to a section when URL hash is present (e.g. index.html#about)
  const hash = window.location.hash.replace('#', '');
  if (hash && document.getElementById(hash)) {
    showSection(hash);
  }

  // Contact form
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = contactForm.querySelector('button[type="submit"]');
      const formData = new FormData(contactForm);
      const message = {
        id: Date.now(),
        name: formData.get('name'),
        email: formData.get('email'),
        message: formData.get('message'),
        created_at: new Date().toISOString()
      };
      const stored = JSON.parse(localStorage.getItem('qt_contacts') || '[]');
      stored.push(message);
      localStorage.setItem('qt_contacts', JSON.stringify(stored));
      btn.textContent = 'Sending...';
      setTimeout(() => {
        btn.textContent = 'Send Message';
        contactForm.reset();
        alert('Message sent successfully! We will get back to you soon.');
      }, 1000);
    });
  }

  // Order Now button on homepage redirects to menu
  const orderNowBtn = document.getElementById('orderNowBtn');
  if (orderNowBtn) {
    orderNowBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = 'menu.html';
    });
  }
});

// Export for other modules
window.qtCart = { cart, addToCart, removeFromCart, getCartTotal, clearCart, updateCartBadge, formatPrice };

// Login page handling (frontend-only staff authentication)
const STAFF_ACCOUNTS = [
  { name: 'Kirstine Baraqquias', username: 'kirstine', password: 'Barraquias123' },
  { name: 'Gladys Alboro', username: 'gladys', password: 'Alboro123' },
  { name: 'Trixie Alas-as', username: 'trixie', password: 'Alasas123' },
];

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  const loginBtn = document.getElementById('loginBtn');
  const loginMsg = document.getElementById('loginMsg');
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    loginBtn.textContent = 'Signing in...';
    loginBtn.disabled = true;
    loginMsg.textContent = '';

    const staff = STAFF_ACCOUNTS.find((s) => s.username === username && s.password === password);
    if (staff) {
      sessionStorage.setItem('qt_staff', JSON.stringify({ id: 1, name: staff.name, username: staff.username, role: 'staff' }));
      window.location.href = 'admin/dashboard.html';
    } else {
      loginMsg.textContent = 'Invalid username or password';
      loginMsg.className = 'form-msg error';
    }
    loginBtn.textContent = 'Sign In';
    loginBtn.disabled = false;
  });
}

// Customer login page handling
const customerLoginForm = document.getElementById('customerLoginForm');
if (customerLoginForm) {
  // Redirect if already logged in
  const existingCustomer = localStorage.getItem('qt_customer');
  if (existingCustomer) {
    window.location.href = 'customer-orders.html';
  }

  const customerLoginBtn = document.getElementById('customerLoginBtn');
  const customerLoginMsg = document.getElementById('customerLoginMsg');
  customerLoginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('customerEmail').value.trim();
    const password = document.getElementById('customerPassword').value;
    customerLoginBtn.textContent = 'Signing in...';
    customerLoginBtn.disabled = true;
    customerLoginMsg.textContent = '';

    // Validate against registered customers (localStorage only)
    const customers = JSON.parse(localStorage.getItem('qt_customers') || '[]');
    const customer = customers.find((c) => c.email === email && c.password === password);

    if (customer) {
      localStorage.setItem('qt_customer', JSON.stringify({ id: customer.id, name: customer.name, email: customer.email }));
      customerLoginMsg.textContent = '';
      window.location.href = 'customer-orders.html';
    } else {
      customerLoginMsg.textContent = 'Invalid email or password';
      customerLoginMsg.className = 'form-msg error';
    }
    customerLoginBtn.textContent = 'Sign In';
    customerLoginBtn.disabled = false;
  });
}

// Customer registration
const customerRegisterForm = document.getElementById('customerRegisterForm');
if (customerRegisterForm) {
  const customerRegisterBtn = document.getElementById('customerRegisterBtn');
  const customerRegisterMsg = document.getElementById('customerRegisterMsg');

  customerRegisterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regCustomerName').value.trim();
    const email = document.getElementById('regCustomerEmail').value.trim();
    const password = document.getElementById('regCustomerPassword').value;
    const confirmPassword = document.getElementById('regCustomerConfirmPassword').value;

    customerRegisterBtn.textContent = 'Creating account...';
    customerRegisterBtn.disabled = true;
    customerRegisterMsg.textContent = '';

    if (password !== confirmPassword) {
      customerRegisterMsg.textContent = 'Passwords do not match';
      customerRegisterMsg.className = 'form-msg error';
      customerRegisterBtn.textContent = 'Create Account';
      customerRegisterBtn.disabled = false;
      return;
    }

    // Register without server (localStorage only)
    const existing = JSON.parse(localStorage.getItem('qt_customers') || '[]');
    if (existing.find((c) => c.email === email)) {
      customerRegisterMsg.textContent = 'Email already registered';
      customerRegisterMsg.className = 'form-msg error';
      customerRegisterBtn.textContent = 'Create Account';
      customerRegisterBtn.disabled = false;
      return;
    }
    const newCustomer = { id: Date.now(), name, email, password, created_at: new Date().toISOString() };
    existing.push(newCustomer);
    localStorage.setItem('qt_customers', JSON.stringify(existing));
    localStorage.setItem('qt_customer', JSON.stringify({ id: newCustomer.id, name, email }));
    customerRegisterMsg.textContent = '';
    customerRegisterMsg.className = 'form-msg';
    window.location.href = 'customer-orders.html';

    customerRegisterBtn.textContent = 'Create Account';
    customerRegisterBtn.disabled = false;
  });
}

// Auth tab switching
const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const customerLoginFormEl = document.getElementById('customerLoginForm');
const customerRegisterFormEl = document.getElementById('customerRegisterForm');
const customerLoginMsg = document.getElementById('customerLoginMsg');
const customerRegisterMsg = document.getElementById('customerRegisterMsg');
const showRegister = document.getElementById('showRegister');
const showLogin = document.getElementById('showLogin');

if (tabLogin && tabRegister) {
  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    customerLoginFormEl.style.display = 'block';
    customerRegisterFormEl.style.display = 'none';
    customerLoginMsg.textContent = '';
    customerRegisterMsg.textContent = '';
  });
  tabRegister.addEventListener('click', () => {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    customerRegisterFormEl.style.display = 'block';
    customerLoginFormEl.style.display = 'none';
    customerLoginMsg.textContent = '';
    customerRegisterMsg.textContent = '';
  });
}
if (showRegister) {
  showRegister.addEventListener('click', () => {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    customerRegisterFormEl.style.display = 'block';
    customerLoginFormEl.style.display = 'none';
  });
}
if (showLogin) {
  showLogin.addEventListener('click', () => {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    customerLoginFormEl.style.display = 'block';
    customerRegisterFormEl.style.display = 'none';
  });
}

// Single-page section navigation
function showSection(sectionId) {
  const sections = document.querySelectorAll('.page-section');
  const links = document.querySelectorAll('.nav-link');

  // Show target section first (cross-fade)
  const target = document.getElementById(sectionId);
  if (target) {
    target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (sectionId === 'home') animateStats();
  }

  // Then remove active from all other sections
  sections.forEach((s) => {
    if (s.id !== sectionId) s.classList.remove('active');
  });

  // Update active nav link
  links.forEach((l) => l.classList.remove('active'));
  const activeLink = document.querySelector(`[onclick="showSection('${sectionId}')"]`);
  if (activeLink) activeLink.classList.add('active');

  // Close mobile menu if open
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    navLinks.style.display = '';
  }
}

// Stats counter animation
function animateStats() {
  const numbers = document.querySelectorAll('.stat-number');
  numbers.forEach((num) => {
    const target = parseInt(num.getAttribute('data-target'));
    let current = 0;
    const increment = target / 50;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        num.textContent = target;
        clearInterval(timer);
      } else {
        num.textContent = Math.floor(current);
      }
    }, 40);
  });
}

function toggleMobileMenu() {
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    const isOpen = navLinks.style.display === 'flex';
    navLinks.style.display = isOpen ? 'none' : 'flex';
    navLinks.style.flexDirection = 'column';
    navLinks.style.position = 'absolute';
    navLinks.style.top = '70px';
    navLinks.style.left = '0';
    navLinks.style.right = '0';
    navLinks.style.background = 'var(--foam)';
    navLinks.style.padding = '1rem';
    navLinks.style.borderTop = '1px solid var(--cream-dark)';
    navLinks.style.gap = '1rem';
    navLinks.style.zIndex = '1000';
  }
}

// Login Modal
function openLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) {
    modal.classList.add('active');
    document.body.classList.add('modal-open');
  }
}

function closeLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) {
    modal.classList.remove('active');
    document.body.classList.remove('modal-open');
  }
}

// Close modal when clicking outside
document.addEventListener('click', (e) => {
  const modal = document.getElementById('loginModal');
  if (modal && modal.classList.contains('active')) {
    if (e.target === modal) {
      closeLoginModal();
    }
  }
});
