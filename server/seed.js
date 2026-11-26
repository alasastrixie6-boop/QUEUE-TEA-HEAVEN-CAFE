const path = require('path');
const fs = require('fs');
const { seedStaff } = require('./auth');

function seed() {
  const products = [
    // COFFEE SERIES (folder: COFFE SERIES)
    { name: 'Cafe', category: 'Coffee', price: 95, image: 'COFFE SERIES/CAFE.jpg', description: 'Rich brewed coffee', quantity: 50 },
    { name: 'Caramel', category: 'Coffee', price: 115, image: 'COFFE SERIES/CARAMEL.jpg', description: 'Coffee with caramel swirl', quantity: 50 },
    { name: 'Mocha', category: 'Coffee', price: 120, image: 'COFFE SERIES/MOCHA.jpg', description: 'Coffee blended with chocolate', quantity: 50 },
    // FRAPPES SERIES
    { name: 'Chocolate', category: 'Frappes', price: 125, image: 'FRAPPES SERIES/Chocolate.jpg', description: 'Chocolate frappe', quantity: 50 },
    { name: 'Cookies and Cream', category: 'Frappes', price: 130, image: 'FRAPPES SERIES/Cookies and Cream.jpg', description: 'Cookies and cream frappe', quantity: 50 },
    { name: 'Java Chip', category: 'Frappes', price: 135, image: 'FRAPPES SERIES/Java Chip.jpg', description: 'Coffee frappe with chocolate chips', quantity: 50 },
    { name: 'Matcha', category: 'Frappes', price: 130, image: 'FRAPPES SERIES/Matcha.jpg', description: 'Matcha frappe', quantity: 50 },
    // MILKTEA SERIES
    { name: 'Brown Sugar Pearl', category: 'Milk Tea', price: 120, image: 'MILKTEA SERIES/Brown sugar pearl.jpg', description: 'Milk tea with brown sugar pearls', quantity: 50 },
    { name: 'Classic', category: 'Milk Tea', price: 95, image: 'MILKTEA SERIES/Classic.jpg', description: 'Classic milk tea', quantity: 50 },
    { name: 'Okinawa', category: 'Milk Tea', price: 120, image: 'MILKTEA SERIES/Okinawa.jpg', description: 'Okinawa milk tea', quantity: 50 },
    { name: 'Taro', category: 'Milk Tea', price: 115, image: 'MILKTEA SERIES/Taro.jpg', description: 'Taro milk tea', quantity: 50 },
    { name: 'Wintermelon', category: 'Milk Tea', price: 110, image: 'MILKTEA SERIES/wintermelon.jpg', description: 'Wintermelon milk tea', quantity: 50 },
    // NON-COFFEE DRINKS
    { name: 'Blue Lemonade', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Blue Lemonade.jpg', description: 'Blue lemonade', quantity: 50 },
    { name: 'Chocolate Drink', category: 'Non-Coffee', price: 100, image: 'NON-COFFEE DRINKS/Chocolate Drink.jpg', description: 'Chocolate drink', quantity: 50 },
    { name: 'Iced Peach Tea', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Iced Peach Tea.jpg', description: 'Iced peach tea', quantity: 50 },
    { name: 'Blue Lemonade', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Blue Lemonade.jpg', description: 'Blue lemonade', quantity: 50 },
    { name: 'Chocolate Drink', category: 'Non-Coffee', price: 100, image: 'NON-COFFEE DRINKS/Chocolate Drink.jpg', description: 'Chocolate drink', quantity: 50 },
    { name: 'Iced Peach Tea', category: 'Non-Coffee', price: 95, image: 'NON-COFFEE DRINKS/Iced Peach Tea.jpg', description: 'Iced peach tea', quantity: 50 },
    { name: 'Matcha Latte', category: 'Non-Coffee', price: 115, image: 'NON-COFFEE DRINKS/Matcha Latte.jpg', description: 'Matcha latte', quantity: 50 },
    { name: 'Strawberry Yakult', category: 'Non-Coffee', price: 105, image: 'NON-COFFEE DRINKS/Starwberry Yakult.jpg', description: 'Strawberry Yakult', quantity: 50 },
  ];

  return new Promise((resolve, reject) => {
    const db = require('./database');
    db.serialize(() => {
      db.get('SELECT COUNT(*) AS count FROM products', [], (err, row) => {
        if (err) return reject(err);
        if (row.count > 0) {
          console.log('Products already seeded');
          return seedStaff().then(resolve).catch(reject);
        }
        const stmt = db.prepare('INSERT INTO products (name, category, price, image, description, quantity) VALUES (?, ?, ?, ?, ?, ?)');
        let completed = 0;
        products.forEach((p) => {
          stmt.run(p.name, p.category, p.price, p.image, p.description, p.quantity, (err) => {
            if (err) return reject(err);
            completed += 1;
            if (completed === products.length) {
              stmt.finalize();
              seedStaff().then(resolve).catch(reject);
            }
          });
        });
      });
    });
  });
}

seed()
  .then((msg) => console.log('[SEED]', msg))
  .catch((err) => console.error('[SEED ERROR]', err));
