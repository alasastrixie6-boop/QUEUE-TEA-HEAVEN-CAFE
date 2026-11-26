const db = require('./database');
const bcrypt = require('bcryptjs');

// Staff usernames and passwords (hashed on seed)
const STAFF_ACCOUNTS = [
  { name: 'Kirstine Baraqquias', username: 'kirstine', password: 'Barraquias123' },
  { name: 'Gladys Alboro', username: 'gladys', password: 'Alboro123' },
  { name: 'Trixie Alas-as', username: 'trixie', password: 'Alasas123' },
];

function hashPassword(plain) {
  return bcrypt.hashSync(plain, 10);
}

function comparePassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

function findStaffByUsername(username) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM staff WHERE username = ?', [username], (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function validateStaff(username, password) {
  return new Promise(async (resolve, reject) => {
    try {
      const staff = await findStaffByUsername(username);
      if (!staff) return resolve(null);
      const match = await comparePassword(password, staff.password);
      resolve(match ? staff : null);
    } catch (err) {
      reject(err);
    }
  });
}

function seedStaff() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.get('SELECT COUNT(*) AS count FROM staff', [], (err, row) => {
        if (err) return reject(err);
        if (row.count > 0) return resolve('Staff already seeded');

        const stmt = db.prepare('INSERT INTO staff (name, username, password, role) VALUES (?, ?, ?, ?)');
        let completed = 0;
        STAFF_ACCOUNTS.forEach((acc) => {
          stmt.run(acc.name, acc.username, hashPassword(acc.password), 'staff', (err) => {
            if (err) return reject(err);
            completed += 1;
            if (completed === STAFF_ACCOUNTS.length) {
              stmt.finalize();
              resolve('Staff accounts seeded');
            }
          });
        });
      });
    });
  });
}

module.exports = { hashPassword, comparePassword, findStaffByUsername, validateStaff, seedStaff };
