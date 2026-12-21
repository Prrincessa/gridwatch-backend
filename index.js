require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ================= MIDDLEWARE =================

// Is the user logged in? Reads the token from the request header
function verifyToken(req, res, next) {
    const header = req.headers.authorization;
    if (!header) return res.status(401).json({ error: 'No token provided' });

    const token = header.split(' ')[1];
    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

// Is the user an admin? Use after verifyToken
function requireAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admins only' });
    }
    next();
}

// ================= AUTH =================

app.post('/api/auth/register', async (req, res) => {
    const { name, email, password, city, neighborhood, backup_setup } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    try {
        const hash = await bcrypt.hash(password, 10);
        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash, city, neighborhood, backup_setup)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id, name, email, role, city, neighborhood, backup_setup;`,
            [name, email, hash, city || null, neighborhood || null, backup_setup || 'none']
        );
        res.status(201).json({ message: 'Account created successfully', user: result.rows[0] });
    } catch (error) {
        if (error.code === '23505') return res.status(409).json({ error: 'Email already registered' });
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1;', [email]);
        const user = result.rows[0];
        if (!user) return res.status(401).json({ error: 'Invalid email or password' });

        const match = await bcrypt.compare(password, user.password_hash);
        if (!match) return res.status(401).json({ error: 'Invalid email or password' });

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );
        delete user.password_hash;
        res.status(200).json({ message: 'Login successful', token: token, user: user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================= PROFILE =================

app.get('/api/users/me', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, email, role, city, neighborhood, backup_setup, created_at
             FROM users WHERE id = $1;`,
            [req.user.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        res.status(200).json({ user: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/users/me', verifyToken, async (req, res) => {
    const { name, city, neighborhood, backup_setup } = req.body;
    const validSetups = ['inverter', 'solar', 'power_bank', 'generator', 'none'];

    if (!name || !city || !neighborhood || !backup_setup) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    if (!validSetups.includes(backup_setup)) {
        return res.status(400).json({ error: 'Invalid backup setup' });
    }

    try {
        const result = await pool.query(
            `UPDATE users SET name = $1, city = $2, neighborhood = $3, backup_setup = $4
             WHERE id = $5
             RETURNING id, name, email, role, city, neighborhood, backup_setup;`,
            [name, city, neighborhood, backup_setup, req.user.id]
        );
        res.status(200).json({ message: 'Profile updated successfully', user: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================= OUTAGE FEED =================

app.post('/api/reports', verifyToken, async (req, res) => {
    const { city, area, status, duration, notes } = req.body;
    const validStatuses = ['power_on', 'outage', 'low_voltage'];

    if (!city || !area || !status) {
        return res.status(400).json({ error: 'City, area and status are required' });
    }
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
    }

    try {
        const result = await pool.query(
            `INSERT INTO reports (user_id, city, area, status, duration, notes)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *;`,
            [req.user.id, city, area, status, duration || null, notes || null]
        );
        res.status(201).json({ message: 'Report posted successfully', report: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Feed with optional filters: ?area=  ?status=  ?recent=(hours)
app.get('/api/reports', async (req, res) => {
    const { area, status, recent } = req.query;

    let query = `
        SELECT r.*, u.name AS posted_by,
               (SELECT COUNT(*) FROM report_confirmations c WHERE c.report_id = r.id)::int AS confirmations
        FROM reports r
        JOIN users u ON r.user_id = u.id
        WHERE 1=1`;
    const values = [];

    if (area) {
        values.push(`%${area}%`);
        query += ` AND (r.area ILIKE $${values.length} OR r.city ILIKE $${values.length})`;
    }
    if (status) {
        values.push(status);
        query += ` AND r.status = $${values.length}`;
    }
    if (recent && !isNaN(Number(recent))) {
        values.push(Number(recent));
        query += ` AND r.created_at > NOW() - ($${values.length} * INTERVAL '1 hour')`;
    }

    query += ' ORDER BY r.created_at DESC LIMIT 100;';

    try {
        const result = await pool.query(query, values);
        res.status(200).json({ reports: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Summary of the last 24 hours for one area
app.get('/api/reports/summary', async (req, res) => {
    const { area } = req.query;
    if (!area) return res.status(400).json({ error: 'Area is required' });

    try {
        const result = await pool.query(
            `SELECT status, COUNT(*)::int AS count
             FROM reports
             WHERE (area ILIKE $1 OR city ILIKE $1)
               AND created_at > NOW() - INTERVAL '24 hours'
             GROUP BY status;`,
            [`%${area}%`]
        );
        res.status(200).json({ area: area, last24Hours: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Confirm / upvote a report (one per user per report)
app.post('/api/reports/:id/confirm', verifyToken, async (req, res) => {
    try {
        await pool.query(
            'INSERT INTO report_confirmations (user_id, report_id) VALUES ($1, $2);',
            [req.user.id, req.params.id]
        );
        res.status(201).json({ message: 'Report confirmed' });
    } catch (error) {
        if (error.code === '23505') return res.status(409).json({ error: 'You already confirmed this report' });
        if (error.code === '23503') return res.status(404).json({ error: 'Report not found' });
        res.status(500).json({ error: error.message });
    }
});

// ================= TIPS & BOOKMARKS =================

app.get('/api/tips', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM tips WHERE ($1::text IS NULL OR category = $1) ORDER BY created_at DESC;',
            [req.query.category || null]
        );
        res.status(200).json({ tips: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/tips/bookmarks/me', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT t.* FROM tips t
             JOIN tip_bookmarks b ON b.tip_id = t.id
             WHERE b.user_id = $1;`,
            [req.user.id]
        );
        res.status(200).json({ tips: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/tips/:id/bookmark', verifyToken, async (req, res) => {
    try {
        await pool.query(
            'INSERT INTO tip_bookmarks (user_id, tip_id) VALUES ($1, $2);',
            [req.user.id, req.params.id]
        );
        res.status(201).json({ message: 'Tip bookmarked' });
    } catch (error) {
        if (error.code === '23505') return res.status(409).json({ error: 'Already bookmarked' });
        if (error.code === '23503') return res.status(404).json({ error: 'Tip not found' });
        res.status(500).json({ error: error.message });
    }
});

// ================= ADVISORIES =================

app.get('/api/advisories', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM advisories ORDER BY created_at DESC;');
        res.status(200).json({ advisories: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/admin/advisories', verifyToken, requireAdmin, async (req, res) => {
    const { title, body } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'Title and body are required' });

    try {
        const result = await pool.query(
            'INSERT INTO advisories (admin_id, title, body) VALUES ($1, $2, $3) RETURNING *;',
            [req.user.id, title, body]
        );
        res.status(201).json({ message: 'Advisory published', advisory: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/admin/advisories/:id', verifyToken, requireAdmin, async (req, res) => {
    const { title, body } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'Title and body are required' });

    try {
        const result = await pool.query(
            'UPDATE advisories SET title = $1, body = $2, updated_at = NOW() WHERE id = $3 RETURNING *;',
            [title, body, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Advisory not found' });
        res.status(200).json({ message: 'Advisory updated', advisory: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================= ADMIN: MODERATION & METRICS =================

app.put('/api/admin/reports/:id/verify', verifyToken, requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            'UPDATE reports SET verified = TRUE WHERE id = $1 RETURNING *;',
            [req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Report not found' });
        res.status(200).json({ message: 'Report verified', report: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/admin/reports/:id', verifyToken, requireAdmin, async (req, res) => {
    try {
        const result = await pool.query('DELETE FROM reports WHERE id = $1 RETURNING *;', [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Report not found' });
        res.status(200).json({ message: 'Report removed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/stats', verifyToken, requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                (SELECT COUNT(*) FROM reports)::int AS "totalReports",
                (SELECT COUNT(*) FROM users)::int AS "registeredUsers",
                (SELECT COUNT(DISTINCT area) FROM reports
                 WHERE status = 'outage' AND created_at > NOW() - INTERVAL '24 hours')::int AS "activeOutageAreas";`
        );
        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================= ADMIN: MANAGE USERS =================

// List all users (passwords are never sent)
app.get('/api/admin/users', verifyToken, requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, email, role, city, neighborhood, created_at
             FROM users ORDER BY created_at DESC;`
        );
        res.status(200).json({ users: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete a user (their reports, confirmations and bookmarks are deleted too)
app.delete('/api/admin/users/:id', verifyToken, requireAdmin, async (req, res) => {
    if (String(req.params.id) === String(req.user.id)) {
        return res.status(400).json({ error: 'You cannot delete your own account' });
    }

    try {
        const target = await pool.query('SELECT role FROM users WHERE id = $1;', [req.params.id]);
        if (target.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        if (target.rows[0].role === 'admin') {
            return res.status(403).json({ error: 'Admin accounts cannot be deleted' });
        }

        await pool.query('DELETE FROM users WHERE id = $1;', [req.params.id]);
        res.status(200).json({ message: 'User deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================= START SERVER =================
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});