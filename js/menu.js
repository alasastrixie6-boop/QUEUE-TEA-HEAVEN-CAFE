// Fallback product data (used when the backend server is not running)
const FALLBACK_PRODUCTS = [
  { id: 1, name: 'Cafe', category: 'Coffee', price: 95, image: 'COFFE SERIES/CAFE.jpg', description: 'Rich brewed coffee', quantity: 50, available: true },
  { id: 2, name: 'Java Chip', category: 'Frappes', price: 135, image: 'FRAPPES SERIES/Java Chip.jpg', description: 'Coffee frappe with chocolate chips', quantity: 50, available: true },
  { id: 3, name: 'Iced Peach Tea', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Iced Peach Tea.jpg', description: 'Iced peach tea', quantity: 50, available: true },
  { id: 4, name: 'Mocha', category: 'Coffee', price: 120, image: 'COFFE SERIES/MOCHA.jpg', description: 'Coffee blended with chocolate', quantity: 50, available: true },
  { id: 5, name: 'Caramel Macchiato', category: 'Coffee', price: 115, image: 'COFFE SERIES/CARAMEL.jpg', description: 'Espresso, chilled milk, and a rich caramel drizzle', quantity: 50, available: true },
  { id: 6, name: 'Cookies and Cream', category: 'Frappes', price: 130, image: 'FRAPPES SERIES/Cookies and Cream.jpg', description: 'Cookies and cream frappe', quantity: 50, available: true },
  { id: 7, name: 'Matcha', category: 'Frappes', price: 130, image: 'FRAPPES SERIES/Matcha.jpg', description: 'Matcha frappe', quantity: 50, available: true },
  { id: 8, name: 'Brown Sugar Pearl', category: 'Milk Tea', price: 120, image: 'MILKTEA SERIES/Brown sugar pearl.jpg', description: 'Milk tea with brown sugar pearls', quantity: 50, available: true },
  { id: 9, name: 'Classic', category: 'Milk Tea', price: 95, image: 'MILKTEA SERIES/Classic.jpg', description: 'Classic milk tea', quantity: 50, available: true },
  { id: 10, name: 'Okinawa', category: 'Milk Tea', price: 120, image: 'MILKTEA SERIES/Okinawa.jpg', description: 'Okinawa milk tea', quantity: 50, available: true },
  { id: 11, name: 'Taro', category: 'Milk Tea', price: 115, image: 'MILKTEA SERIES/Taro.jpg', description: 'Taro milk tea', quantity: 50, available: true },
  { id: 12, name: 'Wintermelon', category: 'Milk Tea', price: 110, image: 'MILKTEA SERIES/wintermelon.jpg', description: 'Wintermelon milk tea', quantity: 50, available: true },
  { id: 13, name: 'Blue Lemonade', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Blue Lemonade.jpg', description: 'Blue lemonade', quantity: 50, available: true },
  { id: 14, name: 'Chocolate Drink', category: 'Non-Coffee', price: 100, image: 'NON-COFFEE DRINKS/Chocolate Drink.jpg', description: 'Chocolate drink', quantity: 50, available: true },
  { id: 15, name: 'Matcha Latte', category: 'Non-Coffee', price: 115, image: 'NON-COFFEE DRINKS/Matcha Latte.jpg', description: 'Matcha latte', quantity: 50, available: true },
  { id: 16, name: 'Strawberry Yakult', category: 'Non-Coffee', price: 105, image: 'NON-COFFEE DRINKS/Starwberry Yakult.jpg', description: 'Strawberry Yakult', quantity: 50, available: true }
];

document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('menuGrid');
  const featuredGrid = document.getElementById('featuredGrid');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const searchInput = document.getElementById('menuSearch');
  let activeCategory = 'all';

  let products;
  try {
    products = await window.qtApiRequest('/api/products');
    if (!Array.isArray(products)) throw new Error('The menu response was not valid.');
  } catch (error) {
    if (error.status !== 404 && !error.isNetworkError) {
      grid.innerHTML = `<p class="menu-load-error">Unable to load the menu: ${escapeHtml(error.message)}</p>`;
      return;
    }
    products = FALLBACK_PRODUCTS.map((product) => ({ ...product }));
  }
  products = products.map((product) => ({
    ...product,
    available: product.available === 0 ? false : product.available !== false
  }));

  renderProducts('all', false);
  renderFeatured(products);

  function renderFeatured(products) {
    if (!featuredGrid) return;
    
    const featured = products.slice(0, 3);
    featuredGrid.innerHTML = '';
    
    featured.forEach((product, index) => {
      const card = document.createElement('div');
      card.className = 'featured-card';
      card.style.animationDelay = (index * 0.1) + 's';
      card.innerHTML = `
        <div class="featured-image">
          <img src="${escapeHtml(window.qtCart.imageSrc(product.image))}" alt="${escapeHtml(product.name)}" loading="lazy">
          <div class="featured-badge">Featured</div>
        </div>
        <div class="featured-info">
          <span class="featured-category">${escapeHtml(product.category)}</span>
          <h3 class="featured-name">${escapeHtml(product.name)}</h3>
          <span class="featured-price">${formatPrice(product.price)}</span>
        </div>
      `;
      featuredGrid.appendChild(card);
      addImageFallback(card.querySelector('img'));
    });
  }

  function renderProducts(category, fromServer) {
    activeCategory = category;
    grid.innerHTML = '';
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const filtered = products.filter((product) => {
      const matchesCategory = category === 'all' || product.category === category;
      const searchableText = `${product.name} ${product.category} ${product.description || ''}`.toLowerCase();
      return matchesCategory && searchableText.includes(query);
    });

    if (filtered.length === 0) {
      grid.innerHTML = '<p style="text-align:center; padding:2rem; color:var(--text-light);">No products found.</p>';
      return;
    }

    filtered.forEach((product, index) => {
      const card = document.createElement('div');
      card.className = 'product-card' + (product.available === false ? ' unavailable' : '');
      card.style.animationDelay = (index * 0.08) + 's';
      const isAvailable = product.available !== false;
      card.innerHTML = `
        <div class="product-image">
          <img src="${escapeHtml(window.qtCart.imageSrc(product.image))}" alt="${escapeHtml(product.name)}" loading="lazy">
          <div class="product-price-badge">${formatPrice(product.price)}</div>
          ${!isAvailable ? '<div class="unavailable-badge">Unavailable</div>' : ''}
        </div>
        <div class="product-info">
          <span class="product-category">${escapeHtml(product.category)}</span>
          <h3>${escapeHtml(product.name)}</h3>
          <div class="product-actions">
            <div class="qty-control" ${!isAvailable ? 'style="opacity:0.5;pointer-events:none;"' : ''}>
              <button class="qty-btn qty-minus" data-id="${product.id}" ${!isAvailable ? 'disabled' : ''}>−</button>
              <span class="qty-display" id="qty-display-${product.id}">1</span>
              <button class="qty-btn qty-plus" data-id="${product.id}" ${!isAvailable ? 'disabled' : ''}>+</button>
              <input type="hidden" class="qty-input" id="qty-${product.id}" value="1">
            </div>
            <select class="sugar-select sugar-${product.id}" id="sugar-${product.id}" ${!isAvailable ? 'disabled' : ''}>
              <option value="25%">25% Sugar</option>
              <option value="50%" selected>50% Sugar</option>
              <option value="75%">75% Sugar</option>
              <option value="100%">100% Sugar</option>
              <option value="0%">0% Sugar</option>
            </select>
            <button class="btn btn-primary btn-add" data-id="${product.id}" ${!isAvailable ? 'disabled' : ''}>${isAvailable ? 'Add to Cart' : 'Unavailable'}</button>
          </div>
        </div>
      `;
      grid.appendChild(card);
      addImageFallback(card.querySelector('img'));
    });

    grid.querySelectorAll('.btn-add').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.getAttribute('data-id'));
        const qtyInput = document.getElementById(`qty-${id}`);
        const sugarSelect = document.getElementById(`sugar-${id}`);
        const qty = parseInt(qtyInput ? qtyInput.value : 1);
        const sugar = sugarSelect ? sugarSelect.value : '50%';
        const product = products.find((p) => p.id === id);
        if (product) {
          // Check if product is available
          if (product.available === false) {
            btn.textContent = 'Not Available';
            btn.style.background = 'var(--danger)';
            setTimeout(() => {
              btn.textContent = 'Unavailable';
              btn.style.background = '';
            }, 1500);
            return;
          }
          const availableQty = product.quantity !== undefined ? product.quantity : 999;
          if (qty > availableQty) {
            btn.textContent = 'Out of Stock!';
            btn.style.background = 'var(--danger)';
            setTimeout(() => {
              btn.textContent = 'Add to Cart';
              btn.style.background = '';
            }, 1500);
            return;
          }
          const itemWithSugar = { ...product, sugarLevel: sugar };
          window.qtCart.addToCart(itemWithSugar, qty);
          btn.textContent = 'Added!';
          btn.style.background = 'var(--success)';
          setTimeout(() => {
            btn.textContent = 'Add to Cart';
            btn.style.background = '';
          }, 1000);
        }
      });
    });

    // Quantity minus/plus buttons
    grid.querySelectorAll('.qty-minus').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const display = document.getElementById(`qty-display-${id}`);
        const input = document.getElementById(`qty-${id}`);
        const sugar = document.getElementById(`sugar-${id}`);
        let val = parseInt(input ? input.value : 1);
        if (val > 1) {
          val -= 1;
          input.value = val;
          display.textContent = val;
        }
        if (sugar) sugar.style.display = 'block';
      });
    });

    grid.querySelectorAll('.qty-plus').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const display = document.getElementById(`qty-display-${id}`);
        const input = document.getElementById(`qty-${id}`);
        const sugar = document.getElementById(`sugar-${id}`);
        let val = parseInt(input ? input.value : 1);
        val += 1;
        input.value = val;
        display.textContent = val;
        if (sugar) sugar.style.display = 'block';
      });
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderProducts(btn.getAttribute('data-category'));
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => renderProducts(activeCategory));
  }
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function addImageFallback(image) {
  image.addEventListener('error', (event) => {
    const placeholder = document.createElement('div');
    placeholder.className = 'image-fallback';
    placeholder.textContent = '🥤';
    event.currentTarget.replaceWith(placeholder);
  }, { once: true });
}
