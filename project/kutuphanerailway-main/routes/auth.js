const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');

function generateToken() {
    return crypto.randomBytes(32).toString('hex');
}

function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

const activeTokens = new Map();

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Kullanıcı adı ve şifre gereklidir.'
            });
        }

        const hashedPassword = hashPassword(password);

        const [rows] = await db.query(
            'SELECT admin_id, kullanici_adi, ad_soyad, email FROM adminler WHERE kullanici_adi = ? AND sifre = ? AND aktif = 1',
            [username, hashedPassword]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Kullanıcı adı veya şifre hatalı.'
            });
        }

        const admin = rows[0];
        const token = generateToken();

        activeTokens.set(token, {
            adminId: admin.admin_id,
            username: admin.kullanici_adi,
            adSoyad: admin.ad_soyad,
            exp: Date.now() + (24 * 60 * 60 * 1000)
        });

        await db.query(
            'UPDATE adminler SET son_giris = NOW() WHERE admin_id = ?',
            [admin.admin_id]
        );

        res.json({
            success: true,
            message: 'Giriş başarılı.',
            token: token,
            user: {
                id: admin.admin_id,
                username: admin.kullanici_adi,
                adSoyad: admin.ad_soyad,
                email: admin.email
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Sunucu hatası oluştu.'
        });
    }
});

router.get('/verify', (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Token bulunamadı.'
        });
    }

    const token = authHeader.split(' ')[1];
    const tokenData = activeTokens.get(token);

    if (!tokenData) {
        return res.status(401).json({
            success: false,
            message: 'Geçersiz token.'
        });
    }

    if (tokenData.exp < Date.now()) {
        activeTokens.delete(token);
        return res.status(401).json({
            success: false,
            message: 'Token süresi dolmuş.'
        });
    }

    res.json({
        success: true,
        user: {
            id: tokenData.adminId,
            username: tokenData.username,
            adSoyad: tokenData.adSoyad
        }
    });
});

router.post('/logout', (req, res) => {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        activeTokens.delete(token);
    }

    res.json({
        success: true,
        message: 'Çıkış yapıldı.'
    });
});

// Profil güncelleme
router.put('/profile', async (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Yetkilendirme gerekli.'
        });
    }

    const token = authHeader.split(' ')[1];
    const tokenData = activeTokens.get(token);

    if (!tokenData || tokenData.exp < Date.now()) {
        activeTokens.delete(token);
        return res.status(401).json({
            success: false,
            message: 'Oturum süresi dolmuş.'
        });
    }

    const { adSoyad, email, currentPassword, newPassword } = req.body;

    if (!adSoyad) {
        return res.status(400).json({
            success: false,
            message: 'Ad Soyad gerekli.'
        });
    }

    try {
        // Şifre değişikliği varsa mevcut şifreyi kontrol et
        if (newPassword && currentPassword) {
            const [users] = await db.query(
                'SELECT sifre FROM adminler WHERE admin_id = ?',
                [tokenData.adminId]
            );

            if (users.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Kullanıcı bulunamadı.'
                });
            }

            const hashedCurrentPassword = hashPassword(currentPassword);
            if (users[0].sifre !== hashedCurrentPassword) {
                return res.status(400).json({
                    success: false,
                    message: 'Mevcut şifre hatalı.'
                });
            }

            // Şifreyi ve ad_soyad güncelle (kullanici_adi değişmez)
            const hashedNewPassword = hashPassword(newPassword);
            await db.query(
                'UPDATE adminler SET ad_soyad = ?, email = ?, sifre = ? WHERE admin_id = ?',
                [adSoyad, email || null, hashedNewPassword, tokenData.adminId]
            );
        } else {
            // Sadece ad_soyad ve email güncelle (kullanici_adi değişmez)
            await db.query(
                'UPDATE adminler SET ad_soyad = ?, email = ? WHERE admin_id = ?',
                [adSoyad, email || null, tokenData.adminId]
            );
        }

        // Token'daki bilgileri güncelle
        tokenData.adSoyad = adSoyad;
        tokenData.email = email;
        activeTokens.set(token, tokenData);

        res.json({
            success: true,
            message: 'Profil güncellendi.',
            user: {
                id: tokenData.adminId,
                username: tokenData.username,
                adSoyad: adSoyad,
                email: email
            }
        });
    } catch (error) {
        console.error('Profil güncelleme hatası:', error);
        res.status(500).json({
            success: false,
            message: 'Profil güncellenirken bir hata oluştu.'
        });
    }
});

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Yetkilendirme gerekli.'
        });
    }

    const token = authHeader.split(' ')[1];
    const tokenData = activeTokens.get(token);

    if (!tokenData || tokenData.exp < Date.now()) {
        activeTokens.delete(token);
        return res.status(401).json({
            success: false,
            message: 'Oturum süresi dolmuş. Lütfen tekrar giriş yapın.'
        });
    }

    req.admin = tokenData;
    next();
};

router.hashPassword = hashPassword;

module.exports = router;
module.exports.verifyToken = verifyToken;
