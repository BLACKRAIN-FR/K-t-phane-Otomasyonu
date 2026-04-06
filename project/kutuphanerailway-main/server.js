const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const kitaplarRoutes = require('./routes/kitaplar');
const uyelerRoutes = require('./routes/uyeler');
const oduncRoutes = require('./routes/odunc');
const authRoutes = require('./routes/auth');
const uyeAuthRoutes = require('./routes/uye-auth');
const kategorilerRoutes = require('./routes/kategoriler');
const istatistiklerRoutes = require('./routes/istatistikler');

app.use('/api/kitaplar', kitaplarRoutes);
app.use('/api/uyeler', uyelerRoutes);
app.use('/api/odunc', oduncRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/uye', uyeAuthRoutes);
app.use('/api/kategoriler', kategorilerRoutes);
app.use('/api/istatistikler', istatistiklerRoutes);

app.get('/login', (req, res) => {
    res.render('pages/login', { pageTitle: 'Giriş - Kütüphane Yönetim Paneli' });
});

app.get('/portal', (req, res) => {
    res.render('pages/portal', { pageTitle: 'Üye Portalı - Kütüphane' });
});

app.get('/', (req, res) => {
    res.render('pages/index', { pageTitle: 'Kitap Yönetimi Paneli' });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server http://localhost:${PORT} adresinde çalışıyor`);
    console.log(`📌 Environment: ${process.env.NODE_ENV || 'development'}`);
});
