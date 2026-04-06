const express = require('express');
const router = express.Router();
const pool = require('../db');

router.post('/ver', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { kitap_id, uye_id, teslimTarihi } = req.body;

        if (!kitap_id || !uye_id) {
            return res.status(400).json({ error: 'Kitap ve üye seçimi zorunludur' });
        }

        let finalTeslimTarihi = teslimTarihi;
        if (!finalTeslimTarihi) {
            const tarih = new Date();
            tarih.setDate(tarih.getDate() + 15);
            finalTeslimTarihi = tarih.toISOString().split('T')[0];
        }

        await connection.beginTransaction();

        // Kitabın durumunu kontrol et (FOR UPDATE ile kilitle - race condition önleme)
        const [kitapDurum] = await connection.query(
            'SELECT durum, kitapAdi FROM kitaplar WHERE kitap_id = ? FOR UPDATE',
            [kitap_id]
        );

        if (kitapDurum.length === 0) {
            await connection.rollback();
            connection.release();
            return res.status(404).json({ error: 'Kitap bulunamadı' });
        }

        if (kitapDurum[0].durum !== 'Rafta') {
            await connection.rollback();
            connection.release();
            return res.status(400).json({ error: 'Bu kitap zaten ödünç verilmiş!' });
        }

        await connection.query(
            `UPDATE kitaplar SET durum = 'Ödünç Verildi', oduncAlan = ?, oduncTarihi = NOW(), teslimTarihi = ? 
             WHERE kitap_id = ?`,
            [uye_id, finalTeslimTarihi, kitap_id]
        );

        await connection.query(
            `INSERT INTO oduncislemleri (kitap_id, uye_id, alisTarihi, teslimTarihi, durum) 
             VALUES (?, ?, NOW(), ?, 'Active')`,
            [kitap_id, uye_id, finalTeslimTarihi]
        );

        const [kitap] = await connection.query('SELECT kitapAdi FROM kitaplar WHERE kitap_id = ?', [kitap_id]);
        const [uye] = await connection.query('SELECT uye_adsoyad FROM uyeler WHERE uye_id = ?', [uye_id]);

        await connection.query(
            `INSERT INTO hareketler (kitap_id, uye_id, kitapAd, uyeAd, islem, tarih) 
             VALUES (?, ?, ?, ?, 'Ödünç Verme', NOW())`,
            [kitap_id, uye_id, kitap[0]?.kitapAdi, uye[0]?.uye_adsoyad]
        );

        await connection.commit();
        res.json({ message: 'Ödünç verme işlemi başarılı' });
    } catch (error) {
        await connection.rollback();
        console.error('Ödünç verme hatası:', error);
        res.status(500).json({ error: 'Ödünç verme işlemi başarısız' });
    } finally {
        connection.release();
    }
});

router.post('/iade/:kitap_id', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { kitap_id } = req.params;

        await connection.beginTransaction();

        const [kitap] = await connection.query(
            'SELECT kitapAdi, oduncAlan FROM kitaplar WHERE kitap_id = ?',
            [kitap_id]
        );

        if (kitap.length === 0) {
            return res.status(404).json({ error: 'Kitap bulunamadı' });
        }

        const uye_id = kitap[0].oduncAlan;
        const [uye] = await connection.query('SELECT uye_adsoyad FROM uyeler WHERE uye_id = ?', [uye_id]);

        await connection.query(
            `UPDATE kitaplar SET durum = 'Rafta', oduncAlan = NULL, oduncTarihi = NULL, teslimTarihi = NULL 
             WHERE kitap_id = ?`,
            [kitap_id]
        );

        await connection.query(
            `UPDATE oduncislemleri SET iadeTarihi = NOW(), durum = 'Completed' 
             WHERE kitap_id = ? AND durum = 'Active'`,
            [kitap_id]
        );

        await connection.query(
            `INSERT INTO hareketler (kitap_id, uye_id, kitapAd, uyeAd, islem, tarih) 
             VALUES (?, ?, ?, ?, 'İade', NOW())`,
            [kitap_id, uye_id, kitap[0]?.kitapAdi, uye[0]?.uye_adsoyad]
        );

        await connection.commit();
        res.json({ message: 'İade işlemi başarılı' });
    } catch (error) {
        await connection.rollback();
        console.error('İade hatası:', error);
        res.status(500).json({ error: 'İade işlemi başarısız' });
    } finally {
        connection.release();
    }
});

// Teslim tarihini değiştir
router.put('/tarih-degistir/:kitap_id', async (req, res) => {
    try {
        const { kitap_id } = req.params;
        const { yeniTarih } = req.body;

        if (!yeniTarih) {
            return res.status(400).json({ error: 'Yeni tarih gerekli' });
        }

        const [result] = await pool.query(
            'UPDATE kitaplar SET teslimTarihi = ? WHERE kitap_id = ?',
            [yeniTarih, kitap_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Kitap bulunamadı' });
        }

        res.json({ message: 'Teslim tarihi güncellendi' });

    } catch (error) {
        console.error('Tarih değiştirme hatası:', error);
        res.status(500).json({ error: 'Tarih değiştirilemedi' });
    }
});

router.get('/odunctekiler', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT k.*, u.uye_adsoyad as oduncAlanAd
            FROM kitaplar k
            LEFT JOIN uyeler u ON k.oduncAlan = u.uye_id
            WHERE k.durum = 'Ödünç Verildi'
            ORDER BY k.oduncTarihi DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error('Ödünçteki kitaplar getirilemedi:', error);
        res.status(500).json({ error: 'Ödünçteki kitaplar getirilemedi' });
    }
});

router.get('/hareketler', async (req, res) => {
    try {
        const { kategori } = req.query;
        let query = 'SELECT * FROM hareketler';
        let params = [];

        if (kategori && kategori !== 'tumu') {
            query += ' WHERE kategori = ?';
            params.push(kategori);
        }

        query += ' ORDER BY tarih DESC LIMIT 100';

        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Hareketler getirilemedi:', error);
        res.status(500).json({ error: 'Hareketler getirilemedi' });
    }
});

// Bekleyen kitap taleplerini listele
router.get('/talepler', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT t.*, k.kitapAdi, k.yazar, k.durum as kitapDurum, u.uye_adsoyad, u.email
            FROM kitap_talepleri t
            JOIN kitaplar k ON t.kitap_id = k.kitap_id
            JOIN uyeler u ON t.uye_id = u.uye_id
            ORDER BY t.talep_tarihi DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error('Talepler getirilemedi:', error);
        res.status(500).json({ error: 'Talepler getirilemedi' });
    }
});

// Bekleyen talep sayısı
router.get('/talepler/sayisi', async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT COUNT(*) as count FROM kitap_talepleri WHERE durum = 'beklemede'"
        );
        res.json({ count: rows[0].count });
    } catch (error) {
        res.status(500).json({ error: 'Talep sayısı alınamadı' });
    }
});

// Talebi onayla ve kitabı ödünç ver
router.put('/talepler/:id/onayla', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { id } = req.params;

        await connection.beginTransaction();

        // Talebi bul
        const [talep] = await connection.query(
            'SELECT * FROM kitap_talepleri WHERE talep_id = ?',
            [id]
        );

        if (talep.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Talep bulunamadı' });
        }

        const { kitap_id, uye_id, talep_gun } = talep[0];

        // Kitabın durumunu kontrol et
        const [kitap] = await connection.query(
            'SELECT durum, kitapAdi FROM kitaplar WHERE kitap_id = ?',
            [kitap_id]
        );

        // Teslim tarihi (talep edilen gün sayısı kadar)
        const teslimTarihi = new Date();
        teslimTarihi.setDate(teslimTarihi.getDate() + (talep_gun || 15));

        // Kitabı ödünç ver
        await connection.query(
            `UPDATE kitaplar SET durum = 'Ödünç Verildi', oduncAlan = ?, oduncTarihi = NOW(), teslimTarihi = ? 
             WHERE kitap_id = ?`,
            [uye_id, teslimTarihi.toISOString().split('T')[0], kitap_id]
        );

        // Ödünç işlemi kaydı
        await connection.query(
            `INSERT INTO oduncislemleri (kitap_id, uye_id, alisTarihi, teslimTarihi, durum) 
             VALUES (?, ?, NOW(), ?, 'Active')`,
            [kitap_id, uye_id, teslimTarihi.toISOString().split('T')[0]]
        );

        // Talebi onayla
        await connection.query(
            "UPDATE kitap_talepleri SET durum = 'onaylandi' WHERE talep_id = ?",
            [id]
        );

        // Hareket kaydı
        const [uye] = await connection.query('SELECT uye_adsoyad FROM uyeler WHERE uye_id = ?', [uye_id]);
        await connection.query(
            `INSERT INTO hareketler (kitap_id, uye_id, kitapAd, uyeAd, islem, tarih) 
             VALUES (?, ?, ?, ?, 'Talep Onaylandı - Ödünç Verildi', NOW())`,
            [kitap_id, uye_id, kitap[0].kitapAdi, uye[0]?.uye_adsoyad]
        );

        await connection.commit();
        res.json({ success: true, message: 'Talep onaylandı ve kitap ödünç verildi' });

    } catch (error) {
        await connection.rollback();
        console.error('Talep onaylama hatası:', error);
        res.status(500).json({ error: 'Talep onaylama başarısız' });
    } finally {
        connection.release();
    }
});

// Talebi reddet
router.put('/talepler/:id/reddet', async (req, res) => {
    try {
        const { id } = req.params;

        const [talep] = await pool.query(
            'SELECT t.*, k.kitapAdi, u.uye_adsoyad FROM kitap_talepleri t JOIN kitaplar k ON t.kitap_id = k.kitap_id JOIN uyeler u ON t.uye_id = u.uye_id WHERE talep_id = ?',
            [id]
        );

        if (talep.length === 0) {
            return res.status(404).json({ error: 'Talep bulunamadı' });
        }

        await pool.query(
            "UPDATE kitap_talepleri SET durum = 'reddedildi' WHERE talep_id = ?",
            [id]
        );

        // Hareket kaydı
        await pool.query(
            `INSERT INTO hareketler (kitap_id, uye_id, kitapAd, uyeAd, islem, tarih) 
             VALUES (?, ?, ?, ?, 'Talep Reddedildi', NOW())`,
            [talep[0].kitap_id, talep[0].uye_id, talep[0].kitapAdi, talep[0].uye_adsoyad]
        );

        res.json({ success: true, message: 'Talep reddedildi' });

    } catch (error) {
        console.error('Talep reddetme hatası:', error);
        res.status(500).json({ error: 'Talep reddetme başarısız' });
    }
});

// ==================== UZATMA TALEPLERİ ====================

// Uzatma taleplerini listele
router.get('/uzatmalar', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT u.*, k.kitapAdi, k.yazar, k.teslimTarihi, m.uye_adsoyad, m.email
            FROM uzatma_talepleri u
            JOIN kitaplar k ON u.kitap_id = k.kitap_id
            JOIN uyeler m ON u.uye_id = m.uye_id
            ORDER BY u.talep_tarihi DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error('Uzatma talepleri getirilemedi:', error);
        res.status(500).json({ error: 'Uzatma talepleri getirilemedi' });
    }
});

// Bekleyen uzatma sayısı
router.get('/uzatmalar/sayisi', async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT COUNT(*) as count FROM uzatma_talepleri WHERE durum = 'beklemede'"
        );
        res.json({ count: rows[0].count });
    } catch (error) {
        res.status(500).json({ error: 'Uzatma sayısı alınamadı' });
    }
});

// Uzatma talebini onayla
router.put('/uzatmalar/:id/onayla', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { id } = req.params;

        await connection.beginTransaction();

        // Talebi bul
        const [talep] = await connection.query(
            'SELECT * FROM uzatma_talepleri WHERE uzatma_id = ?',
            [id]
        );

        if (talep.length === 0 || talep[0].durum !== 'beklemede') {
            await connection.rollback();
            return res.status(404).json({ error: 'Talep bulunamadı veya zaten işlendi' });
        }

        const { kitap_id, ek_gun } = talep[0];

        // Kitabın teslim tarihini uzat
        await connection.query(
            'UPDATE kitaplar SET teslimTarihi = DATE_ADD(teslimTarihi, INTERVAL ? DAY) WHERE kitap_id = ?',
            [ek_gun, kitap_id]
        );

        // Talebi onayla
        await connection.query(
            "UPDATE uzatma_talepleri SET durum = 'onaylandi' WHERE uzatma_id = ?",
            [id]
        );

        await connection.commit();
        res.json({ success: true, message: `Süre ${ek_gun} gün uzatıldı` });

    } catch (error) {
        await connection.rollback();
        console.error('Uzatma onaylama hatası:', error);
        res.status(500).json({ error: 'Uzatma onaylama başarısız' });
    } finally {
        connection.release();
    }
});

// Uzatma talebini reddet
router.put('/uzatmalar/:id/reddet', async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await pool.query(
            "UPDATE uzatma_talepleri SET durum = 'reddedildi' WHERE uzatma_id = ? AND durum = 'beklemede'",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Talep bulunamadı veya zaten işlendi' });
        }

        res.json({ success: true, message: 'Uzatma talebi reddedildi' });

    } catch (error) {
        console.error('Uzatma reddetme hatası:', error);
        res.status(500).json({ error: 'Uzatma reddetme başarısız' });
    }
});

// Uzatma talebini farklı süre ile onayla
router.put('/uzatmalar/:id/onayla-ozel', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { id } = req.params;
        const { ekGun } = req.body;

        if (!ekGun || ekGun < 1 || ekGun > 7) {
            return res.status(400).json({ error: 'Geçersiz gün sayısı (1-7)' });
        }

        await connection.beginTransaction();

        // Talebi bul
        const [talep] = await connection.query(
            'SELECT * FROM uzatma_talepleri WHERE uzatma_id = ?',
            [id]
        );

        if (talep.length === 0 || talep[0].durum !== 'beklemede') {
            await connection.rollback();
            return res.status(404).json({ error: 'Talep bulunamadı veya zaten işlendi' });
        }

        const { kitap_id } = talep[0];

        // Kitabın teslim tarihini uzat (özel gün ile)
        await connection.query(
            'UPDATE kitaplar SET teslimTarihi = DATE_ADD(teslimTarihi, INTERVAL ? DAY) WHERE kitap_id = ?',
            [ekGun, kitap_id]
        );

        // Talebi onayla
        await connection.query(
            "UPDATE uzatma_talepleri SET durum = 'onaylandi' WHERE uzatma_id = ?",
            [id]
        );

        await connection.commit();
        res.json({ success: true, message: `Süre ${ekGun} gün uzatıldı (özel)` });

    } catch (error) {
        await connection.rollback();
        console.error('Uzatma özel onaylama hatası:', error);
        res.status(500).json({ error: 'Uzatma onaylama başarısız' });
    } finally {
        connection.release();
    }
});

module.exports = router;
