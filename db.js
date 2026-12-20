const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.log('Database connection failed!', err.message); //adding an error messageit tells why it failed
    } else {
        console.log('Database connection successful!');
    }
});

module.exports = pool;