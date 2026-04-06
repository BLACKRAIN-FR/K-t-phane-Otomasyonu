const mysql = require('mysql2/promise');
require('dotenv').config();

const createPool = () => {
    const dbUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;

    if (dbUrl) {
        console.log('🚀 Railway MySQL URL detected, using connection string');
        return mysql.createPool({
            uri: dbUrl,
            waitForConnections: true,
            connectionLimit: 5,
            queueLimit: 0,
            enableKeepAlive: true,
            keepAliveInitialDelay: 10000
        });
    }

    console.log('📦 Using local MySQL configuration');
    return mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'kutuphane',
        port: parseInt(process.env.DB_PORT) || 3306,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });
};

const pool = createPool();

pool.getConnection()
    .then(conn => {
        console.log('✅ Database bağlantısı başarılı');
        conn.release();
    })
    .catch(err => {
        console.error('❌ Database bağlantı hatası:', err.message);
    });

module.exports = pool;
