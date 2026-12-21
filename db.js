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
// Stops the server from crashing if the database drops an idle connection
pool.on('error', (err) => {
    console.log('Unexpected database error:', err.message);
});
module.exports = pool;