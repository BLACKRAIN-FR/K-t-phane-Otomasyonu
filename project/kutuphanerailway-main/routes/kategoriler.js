const express = require('express');
const router = express.Router();
const pool = require('../db');

// Tüm kategorileri listele
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM kategoriler ORDER BY kategori_ismi ASC');
        res.json(rows);
    } catch (error) {
        console.error('Kategoriler getirilemedi:', error);
        res.status(500).json({ error: 'Kategoriler getirilemedi' });
    }
});

// Tek kategori getir
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM kategoriler WHERE kategori_id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Kategori bulunamadı' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error('Kategori getirilemedi:', error);
        res.status(500).json({ error: 'Kategori getirilemedi' });
    }
});

// Yeni kategori ekle
router.post('/', async (req, res) => {
    try {
        const { kategoriIsmi, kategoriAciklama } = req.body;

        if (!kategoriIsmi || kategoriIsmi.trim() === '') {
            return res.status(400).json({ error: 'Kategori adı zorunludur' });
        }

        const [result] = await pool.query(
            'INSERT INTO kategoriler (kategori_ismi, kategori_aciklama) VALUES (?, ?)',
            [kategoriIsmi.trim(), kategoriAciklama || null]
        );

        res.status(201).json({
            message: 'Kategori başarıyla eklendi',
            kategori_id: result.insertId
        });
    } catch (error) {
        console.error('Kategori eklenemedi:', error);
        res.status(500).json({ error: 'Kategori eklenemedi' });
    }
});

// Kategori güncelle
router.put('/:id', async (req, res) => {
    try {
        const { kategoriIsmi, kategoriAciklama } = req.body;

        if (!kategoriIsmi || kategoriIsmi.trim() === '') {
            return res.status(400).json({ error: 'Kategori adı zorunludur' });
        }

        const [result] = await pool.query(
            'UPDATE kategoriler SET kategori_ismi = ?, kategori_aciklama = ? WHERE kategori_id = ?',
            [kategoriIsmi.trim(), kategoriAciklama || null, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Kategori bulunamadı' });
        }

        res.json({ message: 'Kategori başarıyla güncellendi' });
    } catch (error) {
        console.error('Kategori güncellenemedi:', error);
        res.status(500).json({ error: 'Kategori güncellenemedi' });
    }
});

// Kategori sil
router.delete('/:id', async (req, res) => {
    try {
        // Önce bu kategoriye ait kitap var mı kontrol et
        const [kitaplar] = await pool.query(
            'SELECT COUNT(*) as count FROM kitaplar WHERE kategori_id = ?',
            [req.params.id]
        );

        if (kitaplar[0].count > 0) {
            return res.status(400).json({
                error: `Bu kategoride ${kitaplar[0].count} kitap bulunuyor. Önce kitapları başka kategoriye taşıyın.`
            });
        }

        const [result] = await pool.query('DELETE FROM kategoriler WHERE kategori_id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Kategori bulunamadı' });
        }

        res.json({ message: 'Kategori başarıyla silindi' });
    } catch (error) {
        console.error('Kategori silinemedi:', error);
        res.status(500).json({ error: 'Kategori silinemedi' });
    }
});

// Kategorideki kitap sayısını getir
router.get('/:id/kitap-sayisi', async (req, res) => {
    try {
        const [result] = await pool.query(
            'SELECT COUNT(*) as count FROM kitaplar WHERE kategori_id = ?',
            [req.params.id]
        );
        res.json({ count: result[0].count });
    } catch (error) {
        console.error('Kitap sayısı getirilemedi:', error);
        res.status(500).json({ error: 'Kitap sayısı getirilemedi' });
    }
});

module.exports = router;
