const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Load .env manually since we are not in Next.js environment
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split('\n').forEach(line => {
        const [key, value] = line.split('=');
        if (key && value) {
            process.env[key.trim()] = value.trim();
        }
    });
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Fallback if DATABASE_URL is not set but other vars are
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'perpustakaan',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function updatePassword() {
    const username = 'member1';
    const password = 'member123';

    console.log(`Updating password for user: ${username}`);

    try {
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);

        const res = await pool.query(
            'UPDATE users SET password = $1 WHERE username = $2 RETURNING *',
            [hash, username]
        );

        if (res.rowCount > 0) {
            console.log('Success! Password updated.');
            console.log('User:', res.rows[0].username);
            console.log('New Hash:', res.rows[0].password);
        } else {
            console.log('User not found!');
        }
    } catch (err) {
        console.error('Error updating password:', err);
    } finally {
        await pool.end();
    }
}

updatePassword();
