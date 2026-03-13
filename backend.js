/**
 * HOTEL & ROOM BOOKING SYSTEM — BACKEND
 * Node.js + Express + MySQL (mysql2)
 *
 * Setup:
 *   npm install express cors mysql2
 *
 * Create DB in MySQL first:
 *   CREATE DATABASE grandeur_hotel;
 *
 * Config your credentials below or use env vars:
 *   DB_HOST, DB_USER, DB_PASS, DB_NAME
 *
 * Run:
 *   node backend.js
 *   Open: http://localhost:6000
 */

const express  = require('express');
const cors     = require('cors');
const mysql    = require('mysql2/promise');
const path     = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

/* ─────────────────────────────────────────
   DB CONNECTION POOL
───────────────────────────────────────── */
const pool = mysql.createPool({
  host:     process.env.DB_HOST || 'localhost',
  user:     process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',       // ← change to your MySQL password
  database: process.env.DB_NAME || 'grandeur_hotel',
  waitForConnections: true,
  connectionLimit: 10,
});

/* ─────────────────────────────────────────
   SETUP TABLES + SEED
───────────────────────────────────────── */
async function setupDB() {
  const db = await pool.getConnection();
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS room_types (
        type_id         INT AUTO_INCREMENT PRIMARY KEY,
        name            VARCHAR(50) NOT NULL UNIQUE,
        description     TEXT,
        price_per_night DECIMAL(10,2) NOT NULL,
        max_guests      INT DEFAULT 2,
        amenities       TEXT
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS rooms (
        room_id  INT AUTO_INCREMENT PRIMARY KEY,
        room_no  VARCHAR(10) NOT NULL UNIQUE,
        type_id  INT,
        floor    INT DEFAULT 1,
        status   ENUM('Available','Occupied','Maintenance') DEFAULT 'Available',
        FOREIGN KEY (type_id) REFERENCES room_types(type_id)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS guests (
        guest_id   INT AUTO_INCREMENT PRIMARY KEY,
        name       VARCHAR(100) NOT NULL,
        email      VARCHAR(100) UNIQUE,
        phone      VARCHAR(20),
        id_proof   VARCHAR(100),
        address    TEXT,
        registered DATE DEFAULT NULL
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        booking_id   INT AUTO_INCREMENT PRIMARY KEY,
        guest_id     INT,
        room_id      INT,
        check_in     DATE NOT NULL,
        check_out    DATE NOT NULL,
        guests_count INT DEFAULT 1,
        total_amount DECIMAL(10,2),
        status       ENUM('Confirmed','Checked-In','Checked-Out','Cancelled') DEFAULT 'Confirmed',
        special_req  TEXT,
        booked_on    DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (guest_id) REFERENCES guests(guest_id),
        FOREIGN KEY (room_id)  REFERENCES rooms(room_id)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS payments (
        payment_id INT AUTO_INCREMENT PRIMARY KEY,
        booking_id INT,
        amount     DECIMAL(10,2) NOT NULL,
        method     ENUM('Cash','Card','UPI','Online') DEFAULT 'Cash',
        paid_on    DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS service_orders (
        order_id   INT AUTO_INCREMENT PRIMARY KEY,
        booking_id INT,
        total      DECIMAL(10,2) NOT NULL,
        notes      TEXT,
        status     ENUM('Pending','Preparing','Delivered','Cancelled') DEFAULT 'Pending',
        ordered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id         INT AUTO_INCREMENT PRIMARY KEY,
        order_id   INT,
        item_id    INT,
        name       VARCHAR(100),
        qty        INT NOT NULL,
        unit_price DECIMAL(10,2) NOT NULL,
        FOREIGN KEY (order_id) REFERENCES service_orders(order_id)
      )
    `);

    // Seed only if empty
    const [[{ cnt }]] = await db.query('SELECT COUNT(*) AS cnt FROM room_types');
    if (cnt > 0) { console.log('DB ready (data exists, skipping seed)'); return; }

    console.log('Seeding database...');

    await db.query(`
      INSERT INTO room_types (name, price_per_night, max_guests, amenities) VALUES
      ('Standard',  1800, 2, 'TV, AC, WiFi'),
      ('Deluxe',    3200, 2, 'TV, AC, WiFi, Mini-bar'),
      ('Suite',     6500, 3, 'TV, AC, WiFi, Mini-bar, Jacuzzi'),
      ('Family',    4200, 4, 'TV, AC, WiFi, Extra Beds'),
      ('Executive', 5000, 2, 'TV, AC, WiFi, Work Desk, Lounge')
    `);

    await db.query(`
      INSERT INTO rooms (room_no, type_id, floor, status) VALUES
      ('101', 1, 1, 'Available'),
      ('102', 1, 1, 'Occupied'),
      ('103', 1, 1, 'Available'),
      ('201', 2, 2, 'Available'),
      ('202', 2, 2, 'Occupied'),
      ('203', 2, 2, 'Maintenance'),
      ('301', 3, 3, 'Available'),
      ('302', 3, 3, 'Occupied'),
      ('401', 4, 4, 'Available'),
      ('501', 5, 5, 'Available'),
      ('502', 5, 5, 'Occupied')
    `);

    await db.query(`
      INSERT INTO guests (name, email, phone, id_proof, address, registered) VALUES
      ('Arjun Kapoor', 'arjun@mail.com', '9876500001', 'Aadhar-1234',  'Mumbai',    '2026-01-10'),
      ('Meera Pillai', 'meera@mail.com', '9876500002', 'Passport-A99', 'Bangalore', '2026-01-15'),
      ('Rohit Sharma', 'rohit@mail.com', '9876500003', 'Aadhar-5678',  'Delhi',     '2026-02-01'),
      ('Kavya Nair',   'kavya@mail.com', '9876500004', 'License-K01',  'Chennai',   '2026-02-10'),
      ('Sunil Mehta',  'sunil@mail.com', '9876500005', 'Passport-B77', 'Hyderabad', '2026-02-20')
    `);

    await db.query(`
      INSERT INTO bookings (guest_id, room_id, check_in, check_out, guests_count, total_amount, status, special_req) VALUES
      (1, 2,  '2026-03-10', '2026-03-14', 1, 7200,  'Checked-In',  'Non-smoking'),
      (2, 5,  '2026-03-11', '2026-03-13', 2, 6400,  'Checked-In',  'Early check-in'),
      (3, 8,  '2026-03-12', '2026-03-15', 2, 19500, 'Confirmed',   'Airport pickup'),
      (4, 1,  '2026-03-08', '2026-03-10', 1, 3600,  'Checked-Out', ''),
      (5, 11, '2026-03-09', '2026-03-12', 2, 15000, 'Checked-Out', 'Late checkout')
    `);

    await db.query(`
      INSERT INTO payments (booking_id, amount, method, paid_on) VALUES
      (1, 7200,  'Card',   '2026-03-10'),
      (2, 6400,  'UPI',    '2026-03-11'),
      (4, 3600,  'Cash',   '2026-03-10'),
      (5, 15000, 'Online', '2026-03-12')
    `);

    console.log('Seed data inserted ✓');
  } finally {
    db.release();
  }
}

/* ─────────────────────────────────────────
   STATS
───────────────────────────────────────── */
app.get('/api/stats', async (req, res) => {
  try {
    const [[totals]] = await pool.query(`
      SELECT
        COUNT(*) AS totalRooms,
        SUM(status = 'Available') AS availableRooms,
        SUM(status = 'Occupied')  AS occupiedRooms
      FROM rooms
    `);
    const [[rev]] = await pool.query(`SELECT COALESCE(SUM(amount),0) AS totalRevenue FROM payments`);
    res.json({ ...totals, totalRevenue: Number(rev.totalRevenue) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   ROOM TYPES
───────────────────────────────────────── */
app.get('/api/room-types', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM room_types ORDER BY price_per_night');
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/room-types', async (req, res) => {
  try {
    const { name, price_per_night, max_guests, amenities } = req.body;
    const [result] = await pool.query(
      'INSERT INTO room_types (name, price_per_night, max_guests, amenities) VALUES (?,?,?,?)',
      [name, price_per_night, max_guests || 2, amenities || '']
    );
    res.json({ type_id: result.insertId, name, price_per_night, max_guests, amenities });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   ROOMS
───────────────────────────────────────── */
app.get('/api/rooms', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT r.room_id, r.room_no, r.floor, r.status, r.type_id,
             t.name AS type_name, t.price_per_night, t.max_guests, t.amenities
      FROM rooms r
      JOIN room_types t ON r.type_id = t.type_id
      ORDER BY r.room_no
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/rooms', async (req, res) => {
  try {
    const { room_no, type_id, floor } = req.body;
    const [result] = await pool.query(
      'INSERT INTO rooms (room_no, type_id, floor) VALUES (?,?,?)',
      [room_no, type_id, floor || 1]
    );
    const [[room]] = await pool.query(`
      SELECT r.*, t.name AS type_name, t.price_per_night, t.max_guests, t.amenities
      FROM rooms r JOIN room_types t ON r.type_id=t.type_id WHERE r.room_id=?
    `, [result.insertId]);
    res.json(room);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/rooms/:id/status', async (req, res) => {
  try {
    await pool.query('UPDATE rooms SET status=? WHERE room_id=?', [req.body.status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/rooms/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM rooms WHERE room_id=?', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   GUESTS
───────────────────────────────────────── */
app.get('/api/guests', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM guests ORDER BY registered DESC');
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/guests', async (req, res) => {
  try {
    const { name, email, phone, id_proof, address } = req.body;
    const [result] = await pool.query(
      'INSERT INTO guests (name, email, phone, id_proof, address) VALUES (?,?,?,?,?)',
      [name, email || null, phone || null, id_proof || null, address || null]
    );
    res.json({ guest_id: result.insertId, name, email, phone, id_proof, address,
               registered: new Date().toISOString().split('T')[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


app.put("/api/guests/:id", async (req, res) => {
  try {
    const { name, email, phone, id_proof, address } = req.body;
    await pool.query(
      "UPDATE guests SET name=?, email=?, phone=?, id_proof=?, address=? WHERE guest_id=?",
      [name, email||null, phone||null, id_proof||null, address||null, req.params.id]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/guests/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM guests WHERE guest_id=?', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   BOOKINGS
───────────────────────────────────────── */
app.get('/api/bookings', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT b.*,
             g.name  AS guest_name, g.phone AS guest_phone,
             r.room_no,
             t.name  AS room_type,
             DATEDIFF(b.check_out, b.check_in) AS nights
      FROM bookings b
      JOIN guests     g ON b.guest_id = g.guest_id
      JOIN rooms      r ON b.room_id  = r.room_id
      JOIN room_types t ON r.type_id  = t.type_id
      ORDER BY b.booked_on DESC
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/bookings', async (req, res) => {
  try {
    const { guest_id, room_id, check_in, check_out, guests_count, special_req } = req.body;
    const [[room]] = await pool.query(
      'SELECT t.price_per_night FROM rooms r JOIN room_types t ON r.type_id=t.type_id WHERE r.room_id=?',
      [room_id]
    );
    const nights = Math.round((new Date(check_out) - new Date(check_in)) / 86400000);
    const total  = nights * room.price_per_night;
    const [result] = await pool.query(
      'INSERT INTO bookings (guest_id, room_id, check_in, check_out, guests_count, total_amount, special_req) VALUES (?,?,?,?,?,?,?)',
      [guest_id, room_id, check_in, check_out, guests_count || 1, total, special_req || '']
    );
    await pool.query("UPDATE rooms SET status='Occupied' WHERE room_id=?", [room_id]);
    const [[booking]] = await pool.query(`
      SELECT b.*, g.name AS guest_name, r.room_no, t.name AS room_type,
             DATEDIFF(b.check_out, b.check_in) AS nights
      FROM bookings b
      JOIN guests g ON b.guest_id=g.guest_id
      JOIN rooms  r ON b.room_id=r.room_id
      JOIN room_types t ON r.type_id=t.type_id
      WHERE b.booking_id=?
    `, [result.insertId]);
    res.json(booking);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/bookings/:id/checkin', async (req, res) => {
  try {
    const [[b]] = await pool.query('SELECT room_id FROM bookings WHERE booking_id=?', [req.params.id]);
    await pool.query("UPDATE bookings SET status='Checked-In' WHERE booking_id=?", [req.params.id]);
    await pool.query("UPDATE rooms SET status='Occupied' WHERE room_id=?", [b.room_id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/bookings/:id/checkout', async (req, res) => {
  try {
    const [[b]] = await pool.query('SELECT room_id FROM bookings WHERE booking_id=?', [req.params.id]);
    await pool.query("UPDATE bookings SET status='Checked-Out' WHERE booking_id=?", [req.params.id]);
    await pool.query("UPDATE rooms SET status='Available' WHERE room_id=?", [b.room_id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/bookings/:id/cancel', async (req, res) => {
  try {
    const [[b]] = await pool.query('SELECT room_id FROM bookings WHERE booking_id=?', [req.params.id]);
    await pool.query("UPDATE bookings SET status='Cancelled' WHERE booking_id=?", [req.params.id]);
    await pool.query("UPDATE rooms SET status='Available' WHERE room_id=?", [b.room_id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   PAYMENTS
───────────────────────────────────────── */
app.get('/api/payments', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, g.name AS guest_name, r.room_no, b.check_in, b.check_out
      FROM payments p
      JOIN bookings b ON p.booking_id = b.booking_id
      JOIN guests   g ON b.guest_id   = g.guest_id
      JOIN rooms    r ON b.room_id    = r.room_id
      ORDER BY p.paid_on DESC
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/payments', async (req, res) => {
  try {
    const { booking_id, amount, method } = req.body;
    const [result] = await pool.query(
      'INSERT INTO payments (booking_id, amount, method) VALUES (?,?,?)',
      [booking_id, amount, method || 'Cash']
    );
    res.json({ payment_id: result.insertId, booking_id, amount, method });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   SERVICE ORDERS
───────────────────────────────────────── */
app.get('/api/service-orders', async (req, res) => {
  try {
    const { status } = req.query;
    const where  = status ? 'WHERE so.status=?' : '';
    const params = status ? [status] : [];
    const [orders] = await pool.query(`
      SELECT so.*, g.name AS guest_name, r.room_no
      FROM service_orders so
      JOIN bookings b ON so.booking_id = b.booking_id
      JOIN guests   g ON b.guest_id    = g.guest_id
      JOIN rooms    r ON b.room_id     = r.room_id
      ${where}
      ORDER BY so.ordered_at DESC
    `, params);
    for (const order of orders) {
      const [items] = await pool.query('SELECT * FROM order_items WHERE order_id=?', [order.order_id]);
      order.items = items;
    }
    res.json(orders);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/service-orders', async (req, res) => {
  try {
    const { booking_id, items, notes } = req.body;
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const [result] = await pool.query(
      'INSERT INTO service_orders (booking_id, total, notes) VALUES (?,?,?)',
      [booking_id, total, notes || '']
    );
    const orderId = result.insertId;
    for (const i of items) {
      await pool.query(
        'INSERT INTO order_items (order_id, item_id, name, qty, unit_price) VALUES (?,?,?,?,?)',
        [orderId, i.id, i.name, i.qty, i.price]
      );
    }
    const [[order]] = await pool.query('SELECT * FROM service_orders WHERE order_id=?', [orderId]);
    const [orderItems] = await pool.query('SELECT * FROM order_items WHERE order_id=?', [orderId]);
    res.json({ ...order, items: orderItems });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/service-orders/:id/status', async (req, res) => {
  try {
    await pool.query('UPDATE service_orders SET status=? WHERE order_id=?', [req.body.status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ─────────────────────────────────────────
   START
───────────────────────────────────────── */
setupDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`\n🏨  Grandeur Hotel Backend`);
      console.log(`   Server → http://localhost:${PORT}`);
      console.log(`   DB     → MySQL (${process.env.DB_NAME || 'grandeur_hotel'})\n`);
    });
  })
  .catch(err => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
