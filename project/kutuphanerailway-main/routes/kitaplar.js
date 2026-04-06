const express = require('express');
const router = express.Router();
const pool = require('../db');

router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT k.*, kat.kategori_ismi 
            FROM kitaplar k 
            LEFT JOIN kategoriler kat ON k.kategori_id = kat.kategori_id 
            ORDER BY k.kitap_id DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error('Kitaplar getirilemedi:', error);
        res.status(500).json({ error: 'Kitaplar getirilemedi' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM kitaplar WHERE kitap_id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Kitap bulunamadı' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error('Kitap getirilemedi:', error);
        res.status(500).json({ error: 'Kitap getirilemedi' });
    }
});

router.post('/', async (req, res) => {
    try {
        const { kitapAdi, yazar, yayinEvi, basimYili, isbn, sayfaSayisi, kategori_id } = req.body;

        if (!kitapAdi || !yazar) {
            return res.status(400).json({ error: 'Kitap adı ve yazar zorunludur' });
        }

        const [result] = await pool.query(
            `INSERT INTO kitaplar (kitapAdi, yazar, yayinEvi, basimYili, isbn, sayfaSayisi, kategori_id, durum) 
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Rafta')`,
            [kitapAdi, yazar, yayinEvi || null, basimYili || null, isbn || null, sayfaSayisi || null, kategori_id || null]
        );

        await pool.query(
            `INSERT INTO hareketler (kitap_id, kitapAd, islem, kategori, detay) 
             VALUES (?, ?, 'Kitap Ekleme', 'kitap', ?)`,
            [result.insertId, kitapAdi, JSON.stringify({ yazar, yayinEvi, isbn })]
        );

        res.status(201).json({
            message: 'Kitap başarıyla eklendi',
            kitap_id: result.insertId
        });
    } catch (error) {
        console.error('Kitap eklenemedi:', error);
        res.status(500).json({ error: 'Kitap eklenemedi' });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const { kitapAdi, yazar, yayinEvi, basimYili, isbn, sayfaSayisi, kategori_id } = req.body;

        const [result] = await pool.query(
            `UPDATE kitaplar SET 
                kitapAdi = ?, yazar = ?, yayinEvi = ?, basimYili = ?, isbn = ?, sayfaSayisi = ?, kategori_id = ?
             WHERE kitap_id = ?`,
            [kitapAdi, yazar, yayinEvi, basimYili, isbn, sayfaSayisi, kategori_id || null, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Kitap bulunamadı' });
        }

        await pool.query(
            `INSERT INTO hareketler (kitap_id, kitapAd, islem, kategori, detay) 
             VALUES (?, ?, 'Kitap Düzenleme', 'kitap', ?)`,
            [req.params.id, kitapAdi, JSON.stringify({ yazar, yayinEvi })]
        );

        res.json({ message: 'Kitap başarıyla güncellendi' });
    } catch (error) {
        console.error('Kitap güncellenemedi:', error);
        res.status(500).json({ error: 'Kitap güncellenemedi' });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const [kitap] = await pool.query('SELECT kitapAdi, yazar FROM kitaplar WHERE kitap_id = ?', [req.params.id]);

        const [result] = await pool.query('DELETE FROM kitaplar WHERE kitap_id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Kitap bulunamadı' });
        }

        if (kitap.length > 0) {
            await pool.query(
                `INSERT INTO hareketler (kitapAd, islem, kategori, detay) 
                 VALUES (?, 'Kitap Silme', 'kitap', ?)`,
                [kitap[0].kitapAdi, JSON.stringify({ yazar: kitap[0].yazar })]
            );
        }

        res.json({ message: 'Kitap başarıyla silindi' });
    } catch (error) {
        console.error('Kitap silinemedi:', error);
        res.status(500).json({ error: 'Kitap silinemedi' });
    }
});

module.exports = router;
