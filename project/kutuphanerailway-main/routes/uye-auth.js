const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');

function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

function generateToken() {
    return crypto.randomBytes(32).toString('hex');
}

const activeMemberTokens = new Map();

// Üye kayıt
router.post('/register', async (req, res) => {
    try {
        const { kullaniciAdi, adSoyad, email, telefon, sifre } = req.body;

        if (!kullaniciAdi || !adSoyad || !email || !sifre) {
            return res.status(400).json({
                success: false,
                message: 'Kullanıcı adı, ad soyad, e-posta ve şifre zorunludur.'
            });
        }

        if (kullaniciAdi.length < 3) {
            return res.status(400).json({
                success: false,
                message: 'Kullanıcı adı en az 3 karakter olmalıdır.'
            });
        }

        if (sifre.length < 4) {
            return res.status(400).json({
                success: false,
                message: 'Şifre en az 4 karakter olmalıdır.'
            });
        }

        // Kullanıcı adı kontrolü
        const [existingUsername] = await db.query(
            'SELECT uye_id FROM uyeler WHERE uye_kadi = ?',
            [kullaniciAdi]
        );

        if (existingUsername.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Bu kullanıcı adı zaten kullanılıyor.'
            });
        }

        // E-posta kontrolü
        const [existing] = await db.query(
            'SELECT uye_id FROM uyeler WHERE email = ?',
            [email]
        );

        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Bu e-posta adresi zaten kayıtlı.'
            });
        }

        const hashedPassword = hashPassword(sifre);

        const [result] = await db.query(
            `INSERT INTO uyeler (uye_kadi, uye_adsoyad, email, telefon, uye_sifre, durum, kayit_tarihi) 
             VALUES (?, ?, ?, ?, ?, 'beklemede', NOW())`,
            [kullaniciAdi, adSoyad, email, telefon || null, hashedPassword]
        );

        // Hareket kaydı
        await db.query(
            `INSERT INTO hareketler (uye_id, uyeAd, islem, kategori, detay) 
             VALUES (?, ?, 'Üye Kayıt Başvurusu', 'uye', ?)`,
            [result.insertId, adSoyad, JSON.stringify({ email, durum: 'beklemede' })]
        );

        res.status(201).json({
            success: true,
            message: 'Kayıt başvurunuz alındı. Yönetici onayından sonra giriş yapabilirsiniz.'
        });

    } catch (error) {
        console.error('Üye kayıt hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Kayıt sırasında bir hata oluştu.'
        });
    }
});

// Üye giriş
router.post('/login', async (req, res) => {
    try {
        const { email, sifre, kullaniciAdi } = req.body;
        const girisAdi = kullaniciAdi || email;

        if (!girisAdi || !sifre) {
            return res.status(400).json({
                success: false,
                message: 'Kullanıcı adı/e-posta ve şifre gereklidir.'
            });
        }

        const hashedPassword = hashPassword(sifre);

        // Kullanıcı adı veya e-posta ile ara
        const [rows] = await db.query(
            'SELECT uye_id, uye_adsoyad, email, uye_kadi, telefon, durum FROM uyeler WHERE (email = ? OR uye_kadi = ?) AND uye_sifre = ?',
            [girisAdi, girisAdi, hashedPassword]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'E-posta veya şifre hatalı.'
            });
        }

        const uye = rows[0];

        if (uye.durum === 'beklemede') {
            return res.status(403).json({
                success: false,
                message: 'Hesabınız henüz onaylanmadı. Yönetici onayını bekleyin.'
            });
        }

        if (uye.durum === 'reddedildi') {
            return res.status(403).json({
                success: false,
                message: 'Üyelik başvurunuz reddedildi.'
            });
        }

        const token = generateToken();

        activeMemberTokens.set(token, {
            uyeId: uye.uye_id,
            kullaniciAdi: uye.uye_kadi,
            adSoyad: uye.uye_adsoyad,
            email: uye.email,
            exp: Date.now() + (24 * 60 * 60 * 1000)
        });

        res.json({
            success: true,
            message: 'Giriş başarılı.',
            token: token,
            user: {
                id: uye.uye_id,
                kullaniciAdi: uye.uye_kadi,
                adSoyad: uye.uye_adsoyad,
                email: uye.email,
                telefon: uye.telefon
            }
        });

    } catch (error) {
        console.error('Üye giriş hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Giriş sırasında bir hata oluştu.'
        });
    }
});

// Üye profili getir
router.get('/profile', async (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Yetkilendirme gerekli.'
        });
    }

    const token = authHeader.split(' ')[1];
    const tokenData = activeMemberTokens.get(token);

    if (!tokenData || tokenData.exp < Date.now()) {
        activeMemberTokens.delete(token);
        return res.status(401).json({
            success: false,
            message: 'Oturum süresi dolmuş.'
        });
    }

    try {
        const [rows] = await db.query(
            'SELECT uye_id, uye_adsoyad, email, telefon, kayit_tarihi FROM uyeler WHERE uye_id = ?',
            [tokenData.uyeId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Üye bulunamadı.'
            });
        }

        res.json({
            success: true,
            user: rows[0]
        });

    } catch (error) {
        console.error('Profil getirme hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Profil bilgileri alınamadı.'
        });
    }
});

// Üye çıkış
router.post('/logout', (req, res) => {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        activeMemberTokens.delete(token);
    }

    res.json({
        success: true,
        message: 'Çıkış yapıldı.'
    });
});

// Üye şifre değiştir
router.post('/sifre-degistir', verifyMemberToken, async (req, res) => {
    try {
        const { mevcutSifre, yeniSifre } = req.body;
        const uyeId = req.uye.uyeId;

        if (!mevcutSifre || !yeniSifre) {
            return res.status(400).json({
                success: false,
                message: 'Mevcut şifre ve yeni şifre gereklidir.'
            });
        }

        if (yeniSifre.length < 4) {
            return res.status(400).json({
                success: false,
                message: 'Yeni şifre en az 4 karakter olmalıdır.'
            });
        }

        // Mevcut şifreyi kontrol et
        const [rows] = await db.query(
            'SELECT uye_sifre FROM uyeler WHERE uye_id = ?',
            [uyeId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Üye bulunamadı.'
            });
        }

        // SHA256 ile karşılaştır
        const hashedMevcut = hashPassword(mevcutSifre);
        if (hashedMevcut !== rows[0].uye_sifre) {
            return res.status(401).json({
                success: false,
                message: 'Mevcut şifre hatalı.'
            });
        }

        // Yeni şifreyi SHA256 ile hashle ve güncelle
        const hashedYeni = hashPassword(yeniSifre);
        await db.query(
            'UPDATE uyeler SET uye_sifre = ? WHERE uye_id = ?',
            [hashedYeni, uyeId]
        );

        res.json({
            success: true,
            message: 'Şifre başarıyla değiştirildi.'
        });

    } catch (error) {
        console.error('Şifre değiştirme hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Şifre değiştirilemedi.'
        });
    }
});

// Token doğrulama middleware
function verifyMemberToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Yetkilendirme gerekli.'
        });
    }

    const token = authHeader.split(' ')[1];
    const tokenData = activeMemberTokens.get(token);

    if (!tokenData || tokenData.exp < Date.now()) {
        activeMemberTokens.delete(token);
        return res.status(401).json({
            success: false,
            message: 'Oturum süresi dolmuş.'
        });
    }

    req.uye = tokenData;
    next();
}

// Kitap talep et
router.post('/talep', verifyMemberToken, async (req, res) => {
    try {
        const { kitapId, talepGun } = req.body;
        const uyeId = req.uye.uyeId;

        if (!kitapId) {
            return res.status(400).json({
                success: false,
                message: 'Kitap seçilmedi.'
            });
        }

        // Gün validasyonu (2-15 arası)
        const gun = Math.min(15, Math.max(2, parseInt(talepGun) || 7));

        // Kitabın mevcut olup olmadığını kontrol et
        const [kitap] = await db.query(
            'SELECT kitap_id, kitapAdi, durum FROM kitaplar WHERE kitap_id = ?',
            [kitapId]
        );

        if (kitap.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Kitap bulunamadı.'
            });
        }

        if (kitap[0].durum !== 'Rafta') {
            return res.status(400).json({
                success: false,
                message: 'Bu kitap şu anda ödünç verilemez.'
            });
        }

        // Aynı kitap için bekleyen talep var mı kontrol et
        const [mevcutTalep] = await db.query(
            "SELECT talep_id FROM kitap_talepleri WHERE uye_id = ? AND kitap_id = ? AND durum = 'beklemede'",
            [uyeId, kitapId]
        );

        if (mevcutTalep.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Bu kitap için zaten bekleyen bir talebiniz var.'
            });
        }

        // Talebi oluştur
        await db.query(
            'INSERT INTO kitap_talepleri (uye_id, kitap_id, talep_tarihi, durum, talep_gun) VALUES (?, ?, NOW(), ?, ?)',
            [uyeId, kitapId, 'beklemede', gun]
        );

        res.json({
            success: true,
            message: 'Talep başarıyla oluşturuldu.'
        });

    } catch (error) {
        console.error('Talep oluşturma hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Talep oluşturulamadı.'
        });
    }
});

// Üyenin taleplerini listele
router.get('/taleplerim', verifyMemberToken, async (req, res) => {
    try {
        const uyeId = req.uye.uyeId;

        const [talepler] = await db.query(
            `SELECT t.talep_id, t.talep_tarihi, t.durum, k.kitapAdi, k.yazar
             FROM kitap_talepleri t
             JOIN kitaplar k ON t.kitap_id = k.kitap_id
             WHERE t.uye_id = ?
             ORDER BY t.talep_tarihi DESC`,
            [uyeId]
        );

        res.json(talepler);

    } catch (error) {
        console.error('Talepler listelenemedi:', error);
        res.status(500).json({ error: 'Talepler yüklenemedi' });
    }
});

// Üyenin ödünç aldığı kitapları getir
router.get('/oduncdakiler', verifyMemberToken, async (req, res) => {
    try {
        const uyeId = req.uye.uyeId;

        const [kitaplar] = await db.query(`
            SELECT k.kitap_id, k.kitapAdi, k.yazar, k.oduncTarihi, k.teslimTarihi
            FROM kitaplar k
            WHERE k.oduncAlan = ? AND k.durum = 'Ödünç Verildi'
            ORDER BY k.oduncTarihi DESC
        `, [uyeId]);

        res.json(kitaplar);

    } catch (error) {
        console.error('Ödünçteki kitaplar getirilemedi:', error);
        res.status(500).json({ error: 'Veriler yüklenemedi' });
    }
});

// Süre uzatma talebi oluştur
router.post('/uzatma-talep', verifyMemberToken, async (req, res) => {
    try {
        const { kitapId, ekGun } = req.body;
        const uyeId = req.uye.uyeId;

        if (!kitapId || !ekGun) {
            return res.status(400).json({
                success: false,
                message: 'Kitap ve uzatma süresi gereklidir.'
            });
        }

        // Gün validasyonu (1-7 arası)
        const gun = Math.min(7, Math.max(1, parseInt(ekGun)));

        // Kitabın bu üyeye ait olup olmadığını kontrol et
        const [kitap] = await db.query(
            'SELECT kitap_id, kitapAdi FROM kitaplar WHERE kitap_id = ? AND oduncAlan = ?',
            [kitapId, uyeId]
        );

        if (kitap.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Kitap bulunamadı veya size ait değil.'
            });
        }

        // Aynı kitap için bekleyen uzatma talebi var mı kontrol et
        const [mevcutTalep] = await db.query(
            "SELECT uzatma_id FROM uzatma_talepleri WHERE uye_id = ? AND kitap_id = ? AND durum = 'beklemede'",
            [uyeId, kitapId]
        );

        if (mevcutTalep.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Bu kitap için zaten bekleyen bir uzatma talebiniz var.'
            });
        }

        // Uzatma talebini oluştur
        await db.query(
            'INSERT INTO uzatma_talepleri (kitap_id, uye_id, ek_gun, talep_tarihi, durum) VALUES (?, ?, ?, NOW(), ?)',
            [kitapId, uyeId, gun, 'beklemede']
        );

        res.json({
            success: true,
            message: 'Uzatma talebi başarıyla oluşturuldu.'
        });

    } catch (error) {
        console.error('Uzatma talebi hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Uzatma talebi oluşturulamadı.'
        });
    }
});

module.exports = router;

