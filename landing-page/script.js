/* ===== Mobile Menu Toggle ===== */
const navToggle = document.getElementById('navToggle');
const navList = document.querySelector('.nav-list');
const navLinks = document.querySelectorAll('.nav-link');

navToggle.addEventListener('click', () => {
  const isOpen = navList.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', isOpen);
});

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    navList.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
  });
});

/* ===== Header scroll shadow ===== */
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  if (window.scrollY > 20) {
    header.classList.add('scrolled');
  } else {
    header.classList.remove('scrolled');
  }
});

/* ===== Reveal on scroll ===== */
const observerOptions = {
  threshold: 0.12,
  rootMargin: '0px 0px -80px 0px',
};

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, observerOptions);

document.querySelectorAll('.reveal').forEach((el) => {
  revealObserver.observe(el);
});

/* Mark category cards and product cards as reveal items */
document.querySelectorAll('.category-card, .product-card').forEach((el) => {
  el.classList.add('reveal');
});

/* Reveal major sections on scroll (except hero, visible immediately) */
document.querySelectorAll('.categories, .best-sellers, .promo, .about').forEach((el) => {
  el.classList.add('reveal');
});
