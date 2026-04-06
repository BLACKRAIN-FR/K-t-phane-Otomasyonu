const express = require('express');
const router = express.Router();
const pool = require('../db');

router.get('/', async (req, res) => {
    try {
        const [kitaplar] = await pool.query('SELECT COUNT(*) as total FROM kitaplar');
        const [uyeler] = await pool.query('SELECT COUNT(*) as total FROM uyeler');
        const [oduncteki] = await pool.query("SELECT COUNT(*) as total FROM kitaplar WHERE durum = 'Ödünç Verildi'");
        const [kategoriler] = await pool.query('SELECT COUNT(*) as total FROM kategoriler');

        const [gecikmis] = await pool.query(`
            SELECT COUNT(*) as total FROM kitaplar 
            WHERE durum = 'Ödünç Verildi' AND teslimTarihi < CURDATE()
        `);

        const [buAyIslem] = await pool.query(`
            SELECT COUNT(*) as total FROM hareketler 
            WHERE MONTH(tarih) = MONTH(CURDATE()) AND YEAR(tarih) = YEAR(CURDATE())
        `);

        const [enCokOdunc] = await pool.query(`
            SELECT k.kitapAdi, k.yazar, COUNT(h.hareket_id) as oduncSayisi
            FROM hareketler h
            JOIN kitaplar k ON h.kitap_id = k.kitap_id
            WHERE h.islem = 'Ödünç Verme'
            GROUP BY h.kitap_id
            ORDER BY oduncSayisi DESC
            LIMIT 5
        `);

        const [sonIslemler] = await pool.query(`
            SELECT islem, kitapAd, uyeAd, tarih
            FROM hareketler
            ORDER BY tarih DESC
            LIMIT 5
        `);

        res.json({
            toplamKitap: kitaplar[0].total,
            toplamUye: uyeler[0].total,
            odunctekiKitap: oduncteki[0].total,
            gecikmisKitap: gecikmis[0].total,
            kategoriSayisi: kategoriler[0].total,
            buAyIslem: buAyIslem[0].total,
            enCokOdunc: enCokOdunc,
            sonIslemler: sonIslemler
        });
    } catch (error) {
        console.error('İstatistikler alınamadı:', error);
        res.status(500).json({ error: 'İstatistikler alınamadı' });
    }
});

module.exports = router;
