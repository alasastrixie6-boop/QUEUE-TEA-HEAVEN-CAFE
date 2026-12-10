// Shared API base
// Set this to your deployed backend URL (e.g., 'https://your-backend.onrender.com') for production
const API_BASE = 'https://queue-tea-heaven-cafe.onrender.com';

async function apiRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'same-origin'
    });
  } catch (error) {
    error.isNetworkError = true;
    throw error;
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return result;
}

window.qtApiRequest = apiRequest;

// Cart state (stored in localStorage for persistence across pages)
let cart = JSON.parse(localStorage.getItem('qt_cart')) || [];

const PRODUCT_IMAGE_ALIASES = {
  'COFFE SERIES/CAFE.jpg': 'assets/drinks/cafe-latte.jpg',
  'COFFE SERIES/CARAMEL.jpg': 'assets/drinks/caramel-macchiato.png',
  'COFFE SERIES/MOCHA.jpg': 'assets/drinks/mocha.jpg',
  'COFFE SERIES/SPANISH.jpg': 'assets/drinks/spanish.jpg',
  'FRAPPES SERIES/Chocolate.jpg': 'assets/drinks/chocolate-frappe.jpg',
  'FRAPPES SERIES/Cookies and Cream.jpg': 'assets/drinks/cookies-and-cream.jpg',
  'FRAPPES SERIES/Java Chip.jpg': 'assets/drinks/java-chip.jpg',
  'FRAPPES SERIES/Matcha.jpg': 'assets/drinks/matcha-frappe.jpg',
  'MILKTEA SERIES/Brown sugar pearl.jpg': 'assets/drinks/brown-sugar-pearl.jpg',
  'MILKTEA SERIES/Classic.jpg': 'assets/drinks/classic-milk-tea.jpg',
  'MILKTEA SERIES/Okinawa.jpg': 'assets/drinks/okinawa-milk-tea.jpg',
  'MILKTEA SERIES/Taro.jpg': 'assets/drinks/taro-milk-tea.jpg',
  'MILKTEA SERIES/wintermelon.jpg': 'assets/drinks/wintermelon-milk-tea.jpg',
  'NON-COFFEE DRINKS/Blue Lemonade.jpg': 'assets/drinks/blue-lemonade.jpg',
  'NON-COFFEE DRINKS/Chocolate Drink.jpg': 'assets/drinks/chocolate-drink.jpg',
  'NON-COFFEE DRINKS/Iced Peach Tea.jpg': 'assets/drinks/iced-peach-tea.jpg',
  'NON-COFFEE DRINKS/Matcha Latte.jpg': 'assets/drinks/matcha-latte.jpg',
  'NON-COFFEE DRINKS/Starwberry Yakult.jpg': 'assets/drinks/strawberry-yakult.jpg'
};

function getProductImageUrl(image) {
  const source = String(image || '').replace(/\\/g, '/').replace(/^\.\//, '');
  return PRODUCT_IMAGE_ALIASES[source] || image;
}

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

function setCartItemQuantity(productId, quantity) {
  const item = cart.find((c) => c.id === productId);
  if (!item) return false;
  item.qty = quantity;
  localStorage.setItem('qt_cart', JSON.stringify(cart));
  updateCartBadge();
  return true;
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
  const hash = window.location.hash.slice(1);
  if (hash === 'login') openLoginModal();
  const hashTarget = hash && document.getElementById(hash);
  if (hashTarget) {
    const pageSection = hashTarget.matches('.page-section') ? hashTarget : hashTarget.closest('.page-section');
    if (pageSection) {
      showSection(pageSection.id);
      if (hashTarget !== pageSection) {
        window.setTimeout(() => hashTarget.scrollIntoView({ block: 'center' }), 100);
      }
    }
  }

  const homeSearchForm = document.getElementById('homeSearchForm');
  if (homeSearchForm) {
    homeSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = document.getElementById('homeSearchInput').value.trim();
      showSection('menu');
      const menuSearch = document.getElementById('menuSearch');
      if (menuSearch) {
        menuSearch.value = query;
        menuSearch.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }

  document.addEventListener('click', (event) => {
    const sectionLink = event.target.closest('[data-section-link]');
    if (sectionLink) {
      event.preventDefault();
      showSection(sectionLink.dataset.sectionLink);
      return;
    }
    if (event.target.closest('[data-open-login]')) {
      event.preventDefault();
      openLoginModal();
      return;
    }
    if (event.target.closest('[data-close-login]')) {
      closeLoginModal();
      return;
    }
    if (event.target.closest('#mobileMenuBtn')) toggleMobileMenu();
  });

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

  document.querySelectorAll('.qh-update-form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const email = form.querySelector('input').value.trim();
      const subject = encodeURIComponent('Queue-Tea Heaven Café newsletter signup');
      const body = encodeURIComponent(`Please add ${email} to the Queue-Tea Heaven Café newsletter.`);
      window.location.href = `mailto:queue-tea@gmail.com?subject=${subject}&body=${body}`;
    });
  });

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
window.qtCart = { cart, addToCart, removeFromCart, setCartItemQuantity, getCartTotal, clearCart, updateCartBadge, formatPrice, imageSrc: getProductImageUrl };

// Staff login
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  const loginBtn = document.getElementById('loginBtn');
  const loginMsg = document.getElementById('loginMsg');
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    loginBtn.textContent = 'Signing in...';
    loginBtn.disabled = true;
    loginMsg.textContent = '';

    try {
      const result = await apiRequest('/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      window.location.href = result.redirect;
    } catch (error) {
      loginMsg.textContent = error.message;
      loginMsg.className = 'form-msg error';
    } finally {
      loginBtn.textContent = 'Sign In';
      loginBtn.disabled = false;
    }
  });
}

// Customer login page handling
const customerLoginForm = document.getElementById('customerLoginForm');
if (customerLoginForm) {
  const customerLoginBtn = document.getElementById('customerLoginBtn');
  const customerLoginMsg = document.getElementById('customerLoginMsg');
  apiRequest('/api/customer/session')
    .then((result) => {
      if (result.authenticated) {
        localStorage.setItem('qt_customer', JSON.stringify(result.customer));
        window.location.href = 'customer-orders.html';
      }
    })
    .catch((error) => {
      if (error.isNetworkError) customerLoginMsg.textContent = 'Unable to reach the café server. Please try again.';
    });

  customerLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('customerEmail').value.trim();
    const password = document.getElementById('customerPassword').value;
    customerLoginBtn.textContent = 'Signing in...';
    customerLoginBtn.disabled = true;
    customerLoginMsg.textContent = '';

    try {
      const result = await apiRequest('/api/customer/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      localStorage.setItem('qt_customer', JSON.stringify(result.customer));
      window.location.href = 'customer-orders.html';
    } catch (error) {
      customerLoginMsg.textContent = error.message;
      customerLoginMsg.className = 'form-msg error';
    } finally {
      customerLoginBtn.textContent = 'Sign In';
      customerLoginBtn.disabled = false;
    }
  });
}

// Customer registration
const customerRegisterForm = document.getElementById('customerRegisterForm');
if (customerRegisterForm) {
  const customerRegisterBtn = document.getElementById('customerRegisterBtn');
  const customerRegisterMsg = document.getElementById('customerRegisterMsg');

  customerRegisterForm.addEventListener('submit', async (e) => {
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

    try {
      const result = await apiRequest('/api/customer/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password })
      });
      localStorage.setItem('qt_customer', JSON.stringify(result.customer));
      window.location.href = 'customer-orders.html';
    } catch (error) {
      customerRegisterMsg.textContent = error.message;
      customerRegisterMsg.className = 'form-msg error';
    } finally {
      customerRegisterBtn.textContent = 'Create Account';
      customerRegisterBtn.disabled = false;
    }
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
  const activeLink = document.querySelector(`.nav-link[data-section-link="${sectionId}"]`);
  if (activeLink) activeLink.classList.add('active');

  // Close mobile menu if open
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    navLinks.classList.remove('is-open');
    const menuButton = document.getElementById('mobileMenuBtn');
    if (menuButton) menuButton.setAttribute('aria-expanded', 'false');
  }
}

function focusMenuSearch() {
  window.setTimeout(() => document.getElementById('menuSearch')?.focus(), 100);
}

function setMenuCategory(category) {
  const filter = [...document.querySelectorAll('.filter-btn')]
    .find((button) => button.getAttribute('data-category') === category);
  filter?.click();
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
    const isOpen = navLinks.classList.toggle('is-open');
    const menuButton = document.getElementById('mobileMenuBtn');
    if (menuButton) menuButton.setAttribute('aria-expanded', String(isOpen));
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
