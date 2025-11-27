const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Load .env manually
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
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'perpustakaan',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function fixSchema() {
    try {
        console.log('Checking schema...');

        // Check if is_approved column exists in buku table
        const res = await pool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'buku' AND column_name = 'is_approved'
        `);

        if (res.rows.length === 0) {
            console.log('Column is_approved missing in buku table. Adding it...');
            await pool.query(`
                ALTER TABLE buku 
                ADD COLUMN is_approved BOOLEAN NOT NULL DEFAULT true
            `);
            console.log('Column added successfully.');
        } else {
            console.log('Column is_approved already exists.');
        }

    } catch (err) {
        console.error('Error fixing schema:', err);
    } finally {
        await pool.end();
    }
}

fixSchema();
