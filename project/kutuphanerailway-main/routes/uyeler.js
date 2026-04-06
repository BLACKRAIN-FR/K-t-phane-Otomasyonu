const express = require('express');
const router = express.Router();
const pool = require('../db');

// Tüm üyeleri getir (sadece onaylanmış olanlar, admin için hepsi)
router.get('/', async (req, res) => {
    try {
        const showAll = req.query.all === 'true';
        let query = 'SELECT * FROM uyeler';

        if (!showAll) {
            query += " WHERE durum = 'onaylandi'";
        }

        query += ' ORDER BY uye_id DESC';

        const [rows] = await pool.query(query);
        res.json(rows);
    } catch (error) {
        console.error('Üyeler getirilemedi:', error);
        res.status(500).json({ error: 'Üyeler getirilemedi' });
    }
});

// Beklemedeki üyeleri getir (admin için)
router.get('/beklemede', async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT * FROM uyeler WHERE durum = 'beklemede' ORDER BY kayit_tarihi DESC"
        );
        res.json(rows);
    } catch (error) {
        console.error('Beklemedeki üyeler getirilemedi:', error);
        res.status(500).json({ error: 'Beklemedeki üyeler getirilemedi' });
    }
});

// Üyeyi onayla
router.put('/:id/onayla', async (req, res) => {
    try {
        const uyeId = req.params.id;

        const [uye] = await pool.query(
            'SELECT uye_adsoyad, email FROM uyeler WHERE uye_id = ?',
            [uyeId]
        );

        if (uye.length === 0) {
            return res.status(404).json({ error: 'Üye bulunamadı' });
        }

        await pool.query(
            "UPDATE uyeler SET durum = 'onaylandi' WHERE uye_id = ?",
            [uyeId]
        );

        // Hareket kaydı
        await pool.query(
            `INSERT INTO hareketler (uye_id, uyeAd, islem, kategori, detay) 
             VALUES (?, ?, 'Üye Onaylandı', 'uye', ?)`,
            [uyeId, uye[0].uye_adsoyad, JSON.stringify({ email: uye[0].email })]
        );

        res.json({
            success: true,
            message: 'Üye başarıyla onaylandı'
        });
    } catch (error) {
        console.error('Üye onaylanamadı:', error);
        res.status(500).json({ error: 'Üye onaylanamadı' });
    }
});

// Üyeyi reddet
router.put('/:id/reddet', async (req, res) => {
    try {
        const uyeId = req.params.id;

        const [uye] = await pool.query(
            'SELECT uye_adsoyad, email FROM uyeler WHERE uye_id = ?',
            [uyeId]
        );

        if (uye.length === 0) {
            return res.status(404).json({ error: 'Üye bulunamadı' });
        }

        await pool.query(
            "UPDATE uyeler SET durum = 'reddedildi' WHERE uye_id = ?",
            [uyeId]
        );

        // Hareket kaydı
        await pool.query(
            `INSERT INTO hareketler (uye_id, uyeAd, islem, kategori, detay) 
             VALUES (?, ?, 'Üye Reddedildi', 'uye', ?)`,
            [uyeId, uye[0].uye_adsoyad, JSON.stringify({ email: uye[0].email })]
        );

        res.json({
            success: true,
            message: 'Üye başvurusu reddedildi'
        });
    } catch (error) {
        console.error('Üye reddedilemedi:', error);
        res.status(500).json({ error: 'Üye reddedilemedi' });
    }
});

// Tek üye getir

router.get('/:id', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM uyeler WHERE uye_id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Üye bulunamadı' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error('Üye getirilemedi:', error);
        res.status(500).json({ error: 'Üye getirilemedi' });
    }
});

router.post('/', async (req, res) => {
    try {
        const { adSoyad, telefon, eposta } = req.body;

        if (!adSoyad) {
            return res.status(400).json({ error: 'Ad soyad zorunludur' });
        }

        const [result] = await pool.query(
            `INSERT INTO uyeler (uye_adsoyad, telefon, email) VALUES (?, ?, ?)`,
            [adSoyad, telefon || null, eposta || null]
        );

        await pool.query(
            `INSERT INTO hareketler (uye_id, uyeAd, islem, kategori, detay) 
             VALUES (?, ?, 'Üye Ekleme', 'uye', ?)`,
            [result.insertId, adSoyad, JSON.stringify({ telefon, eposta })]
        );

        res.status(201).json({
            message: 'Üye başarıyla eklendi',
            uye_id: result.insertId
        });
    } catch (error) {
        console.error('Üye eklenemedi:', error);
        res.status(500).json({ error: 'Üye eklenemedi' });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const { adSoyad, telefon, eposta } = req.body;

        const [result] = await pool.query(
            `UPDATE uyeler SET uye_adsoyad = ?, telefon = ?, email = ? WHERE uye_id = ?`,
            [adSoyad, telefon, eposta, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Üye bulunamadı' });
        }

        await pool.query(
            `INSERT INTO hareketler (uye_id, uyeAd, islem, kategori, detay) 
             VALUES (?, ?, 'Üye Düzenleme', 'uye', ?)`,
            [req.params.id, adSoyad, JSON.stringify({ telefon, eposta })]
        );

        res.json({ message: 'Üye başarıyla güncellendi' });
    } catch (error) {
        console.error('Üye güncellenemedi:', error);
        res.status(500).json({ error: 'Üye güncellenemedi' });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const [uye] = await pool.query('SELECT uye_adsoyad, telefon FROM uyeler WHERE uye_id = ?', [req.params.id]);

        const [result] = await pool.query('DELETE FROM uyeler WHERE uye_id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Üye bulunamadı' });
        }

        if (uye.length > 0) {
            await pool.query(
                `INSERT INTO hareketler (uyeAd, islem, kategori, detay) 
                 VALUES (?, 'Üye Silme', 'uye', ?)`,
                [uye[0].uye_adsoyad, JSON.stringify({ telefon: uye[0].telefon })]
            );
        }

        res.json({ message: 'Üye başarıyla silindi' });
    } catch (error) {
        console.error('Üye silinemedi:', error);
        res.status(500).json({ error: 'Üye silinemedi' });
    }
});

module.exports = router;
