const API_URL = '';

// ==================== UTILITY FUNCTIONS ====================

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

// ==================== DARK MODE ====================

// Sayfa yüklendiğinde tema tercihini uygula
(function () {
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
    } else if (prefersDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
})();

// Tema ikonunu güncelle
function updateThemeIcon() {
    const themeIcon = document.getElementById('themeIcon');
    if (!themeIcon) return;

    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const isLight = currentTheme === 'light';
    themeIcon.textContent = isLight ? 'dark_mode' : 'light_mode';
}

// Dark mode toggle - açık/koyu arasında geçiş yapar
// Koyu tema olarak seçeneklerde seçili temayı kullanır
function toggleDarkMode() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme') || 'light';

    // Koyu tema mı kontrol et (dark, amoled, midnight hepsi koyu)
    const isDarkTheme = currentTheme !== 'light';

    if (isDarkTheme) {
        // Koyu temadaysak → açık temaya geç
        html.setAttribute('data-theme', 'light');
        localStorage.setItem('theme', 'light');
        showToast('Aydınlık mod aktif', 'info');
    } else {
        // Açık temadaysak → tercih edilen koyu temaya geç
        const preferredDark = localStorage.getItem('preferredDarkTheme') || 'dark';
        html.setAttribute('data-theme', preferredDark);
        localStorage.setItem('theme', preferredDark);
        showToast('Karanlık mod aktif', 'info');
    }

    updateThemeIcon();
}

// Sayfa yüklendiğinde ikonu güncelle
document.addEventListener('DOMContentLoaded', function () {
    updateThemeIcon();
});

// Sistem tema değişikliğini dinle
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem('theme')) {
        document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
        updateThemeIcon();
    }
});

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = {
        success: 'check_circle',
        error: 'error',
        warning: 'warning',
        info: 'info'
    };

    const colors = {
        success: '#16a34a',
        error: '#dc2626',
        warning: '#ca8a04',
        info: '#2563eb'
    };

    const bgColors = {
        success: '#dcfce7',
        error: '#fee2e2',
        warning: '#fef9c3',
        info: '#dbeafe'
    };

    const toastId = 'toast-' + Date.now();
    const toastHtml = `
        <div id="${toastId}" class="toast align-items-center border-0 show" role="alert" 
             style="background-color: ${bgColors[type]}; min-width: 300px;">
            <div class="d-flex">
                <div class="toast-body d-flex align-items-center gap-2">
                    <span class="material-symbols-outlined" style="color: ${colors[type]}; font-size: 20px;">${icons[type]}</span>
                    <span style="color: ${colors[type]}; font-weight: 500;">${message}</span>
                </div>
                <button type="button" class="btn-close me-2 m-auto" onclick="document.getElementById('${toastId}').remove()"></button>
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', toastHtml);

    setTimeout(() => {
        const toast = document.getElementById(toastId);
        if (toast) {
            toast.classList.add('hiding');
            setTimeout(() => toast.remove(), 300);
        }
    }, 3000);
}

let confirmModal = null;
let confirmCallback = null;

function showConfirm(message, callback, options = {}) {
    const title = options.title || 'Onay';
    const icon = options.icon || 'help';
    const iconColor = options.danger ? '#dc2626' : 'var(--primary-color)';
    const okText = options.okText || 'Tamam';
    const okClass = options.danger ? 'btn-danger' : 'btn-primary-custom';

    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmIcon').textContent = icon;
    document.getElementById('confirmIcon').style.color = iconColor;

    const okBtn = document.getElementById('confirmOkBtn');
    okBtn.textContent = okText;
    okBtn.className = `btn ${okClass} px-4`;

    confirmCallback = callback;

    if (!confirmModal) {
        confirmModal = new bootstrap.Modal(document.getElementById('confirmModal'));

        document.getElementById('confirmOkBtn').addEventListener('click', function () {
            confirmModal.hide();
            if (confirmCallback) {
                confirmCallback(true);
                confirmCallback = null;
            }
        });
    }

    confirmModal.show();
}

function checkAuth() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = '/login';
        return false;
    }
    return true;
}

if (!localStorage.getItem('authToken')) {
    window.location.href = '/login';
}

async function cikisYap() {
    try {
        const token = localStorage.getItem('authToken');
        await fetch('/api/auth/logout', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
    } catch (e) {
    }
    localStorage.removeItem('authToken');
    localStorage.removeItem('adminUser');
    window.location.href = '/login';
}

// ==================== PROFIL YÖNETİMİ ====================

// Kullanıcı bilgilerini sidebar ve profile modal'a yükle
function kullaniciBilgileriniYukle() {
    try {
        const adminUser = JSON.parse(localStorage.getItem('adminUser') || '{}');
        // adSoyad (görüntü adı) öncelikli, yoksa username kullan
        const displayName = adminUser.adSoyad || adminUser.username || 'Kullanıcı';

        // Sidebar'a yükle
        const sidebarName = document.getElementById('sidebarUserName');
        if (sidebarName) {
            sidebarName.textContent = displayName;
        }

        // Modal açıldığında form alanlarını doldur (her açılışta güncel veri çek)
        document.getElementById('profilModal')?.addEventListener('show.bs.modal', function () {
            // Her açılışta güncel veriyi localStorage'dan al
            const currentUser = JSON.parse(localStorage.getItem('adminUser') || '{}');
            const currentDisplayName = currentUser.adSoyad || currentUser.username || 'Kullanıcı';

            document.getElementById('profilAdSoyad').textContent = currentDisplayName;
            document.getElementById('profilAdSoyadInput').value = currentDisplayName;
            document.getElementById('profilEmailInput').value = currentUser.email || '';

            // Şifre alanlarını temizle
            document.getElementById('profilMevcutSifre').value = '';
            document.getElementById('profilYeniSifre').value = '';
            document.getElementById('profilYeniSifreTekrar').value = '';
        });
    } catch (e) {
        console.error('Kullanıcı bilgileri yüklenemedi:', e);
    }
}

// Profil bilgilerini kaydet
async function profilBilgileriniKaydet() {
    const adSoyad = document.getElementById('profilAdSoyadInput').value.trim();
    const email = document.getElementById('profilEmailInput').value.trim();
    const mevcutSifre = document.getElementById('profilMevcutSifre').value;
    const yeniSifre = document.getElementById('profilYeniSifre').value;
    const yeniSifreTekrar = document.getElementById('profilYeniSifreTekrar').value;

    // Validasyonlar
    if (!adSoyad) {
        showToast('Ad Soyad alanı boş olamaz', 'warning');
        return;
    }

    // Şifre değişikliği kontrolü
    if (yeniSifre || yeniSifreTekrar || mevcutSifre) {
        if (!mevcutSifre) {
            showToast('Mevcut şifrenizi girmelisiniz', 'warning');
            return;
        }
        if (yeniSifre !== yeniSifreTekrar) {
            showToast('Yeni şifreler eşleşmiyor', 'error');
            return;
        }
        if (yeniSifre.length < 4) {
            showToast('Yeni şifre en az 4 karakter olmalı', 'warning');
            return;
        }
    }

    try {
        const token = localStorage.getItem('authToken');
        const body = {
            adSoyad: adSoyad,
            email: email
        };

        // Şifre değişikliği varsa ekle
        if (yeniSifre && mevcutSifre) {
            body.currentPassword = mevcutSifre;
            body.newPassword = yeniSifre;
        }

        const response = await fetch('/api/auth/profile', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // localStorage'ı güncelle
            const adminUser = JSON.parse(localStorage.getItem('adminUser') || '{}');
            adminUser.adSoyad = adSoyad;
            adminUser.email = email;
            localStorage.setItem('adminUser', JSON.stringify(adminUser));

            // Sidebar'ı güncelle
            document.getElementById('sidebarUserName').textContent = adSoyad;

            // Modal'ı kapat
            bootstrap.Modal.getInstance(document.getElementById('profilModal'))?.hide();

            showToast('Profil bilgileri güncellendi', 'success');
        } else {
            showToast(data.message || 'Profil güncellenemedi', 'error');
        }
    } catch (error) {
        console.error('Profil güncelleme hatası:', error);
        showToast('Bir hata oluştu', 'error');
    }
}

let ekleModal, duzenleModal, uyeEkleModal, uyeDuzenleModal;

let secilenUye = null;
let secilenKitap = null;


document.addEventListener('DOMContentLoaded', function () {
    ekleModal = new bootstrap.Modal(document.getElementById('ekleModal'));
    duzenleModal = new bootstrap.Modal(document.getElementById('duzenleModal'));
    uyeEkleModal = new bootstrap.Modal(document.getElementById('uyeEkleModal'));
    uyeDuzenleModal = new bootstrap.Modal(document.getElementById('uyeDuzenleModal'));

    kitaplariListele();
    uyeleriListele();
    hareketleriListele();
    odunctekileriListele();
    kategoriFiltreDoldur();

    var kayitliSekme = localStorage.getItem('aktifSekme') || 'kitaplar';
    bolumDegistir(kayitliSekme);

    var bugun = new Date();
    bugun.setDate(bugun.getDate() + 15);
    document.getElementById('yeniOduncTarih').valueAsDate = bugun;

    document.addEventListener('click', function (e) {
        var uyeContainer = document.getElementById('uyeSecimInput')?.closest('.position-relative');
        var kitapContainer = document.getElementById('kitapSecimInput')?.closest('.position-relative');

        if (uyeContainer && !uyeContainer.contains(e.target)) {
            document.getElementById('uyeOnerileri').classList.remove('show');
        }

        if (kitapContainer && !kitapContainer.contains(e.target)) {
            document.getElementById('kitapOnerileri').classList.remove('show');
        }
    });

    // Sayfa yüklendiğinde kullanıcı bilgilerini yükle
    kullaniciBilgileriniYukle();

    // Sayfa yüklendiğinde dashboard'u göster
    dashboardYukle();

    // Bekleyen üye sayısını güncelle
    bekleyenSayisiGuncelle();

    // Bekleyen talep sayısını güncelle
    talepSayisiGuncelle();

    // Bekleyen uzatma sayısını güncelle
    uzatmaSayisiGuncelle();

    // === GELIŞMIŞ FİLTRE EVENT LISTENERS ===

    // Debounced arama (300ms gecikme)
    const debouncedArama = debounce(() => kitaplariFiltrele(), 300);
    document.getElementById('aramaInput').addEventListener('input', debouncedArama);

    // Dropdown filtreler için anlık güncelleme
    ['durumFiltre', 'kategoriFiltre', 'sirala'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', kitaplariFiltrele);
    });

    // Yıl filtreleri için debounced güncelleme
    const debouncedYilFiltre = debounce(() => kitaplariFiltrele(), 500);
    ['minYilFiltre', 'maxYilFiltre'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', debouncedYilFiltre);
    });

    // Gecikmiş checkbox
    document.getElementById('sadeceGecikmisler')?.addEventListener('change', kitaplariFiltrele);

    // Kaydedilmiş filtre durumunu yükle
    yukleFiltreDurumu();
});

// ==================== DASHBOARD ====================

async function dashboardYukle() {
    try {
        const response = await fetch(`${API_URL}/api/istatistikler`);
        const data = await response.json();

        document.getElementById('statToplamKitap').textContent = data.toplamKitap;
        document.getElementById('statToplamUye').textContent = data.toplamUye;
        document.getElementById('statOduncteki').textContent = data.odunctekiKitap;
        document.getElementById('statGecikmis').textContent = data.gecikmisKitap;
        document.getElementById('statKategori').textContent = data.kategoriSayisi;
        document.getElementById('statBuAy').textContent = data.buAyIslem;

        // En çok ödünç alınan kitaplar
        var enCokListesi = document.getElementById('enCokOduncListesi');
        if (data.enCokOdunc && data.enCokOdunc.length > 0) {
            var html = '<div class="list-group list-group-flush">';
            data.enCokOdunc.forEach(function (kitap, index) {
                html += `
                    <div class="list-group-item d-flex align-items-center gap-3 px-0">
                        <span class="badge rounded-pill" style="background: var(--primary-color); min-width: 28px;">${index + 1}</span>
                        <div class="flex-grow-1">
                            <div class="fw-medium">${kitap.kitapAdi}</div>
                            <div class="small text-muted">${kitap.yazar}</div>
                        </div>
                        <span class="badge bg-light text-dark">${kitap.oduncSayisi} kez</span>
                    </div>
                `;
            });
            html += '</div>';
            enCokListesi.innerHTML = html;
        } else {
            enCokListesi.innerHTML = '<div class="text-center text-muted py-3">Henüz ödünç verilen kitap yok</div>';
        }

        // Son işlemler
        var sonIslemler = document.getElementById('sonIslemlerListesi');
        if (data.sonIslemler && data.sonIslemler.length > 0) {
            var html = '<div class="list-group list-group-flush">';
            data.sonIslemler.forEach(function (islem) {
                var badgeClass = islem.islem === 'Ödünç Verme' ? 'bg-warning text-dark' :
                    islem.islem === 'İade' ? 'bg-success' : 'bg-secondary';
                html += `
                    <div class="list-group-item d-flex align-items-center gap-3 px-0">
                        <span class="badge ${badgeClass}">${islem.islem}</span>
                        <div class="flex-grow-1">
                            <div class="fw-medium">${islem.kitapAd || '-'}</div>
                            <div class="small text-muted">${islem.uyeAd || '-'}</div>
                        </div>
                        <span class="small text-muted">${formatTarih(islem.tarih)}</span>
                    </div>
                `;
            });
            html += '</div>';
            sonIslemler.innerHTML = html;
        } else {
            sonIslemler.innerHTML = '<div class="text-center text-muted py-3">Henüz işlem yapılmadı</div>';
        }
    } catch (error) {
        console.error('Dashboard yüklenemedi:', error);
    }
}

function bolumDegistir(bolumAdi) {
    localStorage.setItem('aktifSekme', bolumAdi);

    document.getElementById('dashboard-bolumu').classList.add('d-none');
    document.getElementById('kitaplar-bolumu').classList.add('d-none');
    document.getElementById('uyeler-bolumu').classList.add('d-none');
    document.getElementById('odunc-bolumu')?.classList.add('d-none');
    document.getElementById('iade-bolumu')?.classList.add('d-none');
    document.getElementById('talepler-bolumu')?.classList.add('d-none');
    document.getElementById('uzatmalar-bolumu')?.classList.add('d-none');
    document.getElementById('hareketler-bolumu').classList.add('d-none');
    document.getElementById('kategoriler-bolumu').classList.add('d-none');
    document.getElementById('secenekler-bolumu').classList.add('d-none');

    document.getElementById('nav-dashboard').classList.remove('active');
    document.getElementById('nav-kitaplar').classList.remove('active');
    document.getElementById('nav-uyeler').classList.remove('active');
    document.getElementById('nav-odunc').classList.remove('active');
    document.getElementById('nav-iade')?.classList.remove('active');
    document.getElementById('nav-talepler')?.classList.remove('active');
    document.getElementById('nav-uzatmalar')?.classList.remove('active');
    document.getElementById('nav-hareketler').classList.remove('active');
    document.getElementById('nav-kategoriler').classList.remove('active');
    document.getElementById('nav-secenekler').classList.remove('active');

    if (bolumAdi === 'dashboard') {
        document.getElementById('dashboard-bolumu').classList.remove('d-none');
        document.getElementById('nav-dashboard').classList.add('active');
        dashboardYukle();
    } else if (bolumAdi === 'kitaplar') {
        document.getElementById('kitaplar-bolumu').classList.remove('d-none');
        document.getElementById('nav-kitaplar').classList.add('active');
        kitaplariListele();
    } else if (bolumAdi === 'uyeler') {
        document.getElementById('uyeler-bolumu').classList.remove('d-none');
        document.getElementById('nav-uyeler').classList.add('active');
        uyeleriListele();
    } else if (bolumAdi === 'odunc') {
        document.getElementById('odunc-bolumu')?.classList.remove('d-none');
        document.getElementById('nav-odunc').classList.add('active');
    } else if (bolumAdi === 'iade') {
        document.getElementById('iade-bolumu')?.classList.remove('d-none');
        document.getElementById('nav-iade')?.classList.add('active');
        odunctekileriListele();
    } else if (bolumAdi === 'talepler') {
        document.getElementById('talepler-bolumu')?.classList.remove('d-none');
        document.getElementById('nav-talepler')?.classList.add('active');
        talepleriListele();
        talepSayisiGuncelle();
    } else if (bolumAdi === 'uzatmalar') {
        document.getElementById('uzatmalar-bolumu')?.classList.remove('d-none');
        document.getElementById('nav-uzatmalar')?.classList.add('active');
        uzatmalariListele();
        uzatmaSayisiGuncelle();
    } else if (bolumAdi === 'hareketler') {
        document.getElementById('hareketler-bolumu').classList.remove('d-none');
        document.getElementById('nav-hareketler').classList.add('active');
        hareketleriListele();
    } else if (bolumAdi === 'kategoriler') {
        document.getElementById('kategoriler-bolumu').classList.remove('d-none');
        document.getElementById('nav-kategoriler').classList.add('active');
        kategorileriListele();
    } else if (bolumAdi === 'secenekler') {
        document.getElementById('secenekler-bolumu').classList.remove('d-none');
        document.getElementById('nav-secenekler').classList.add('active');
        temaSecimKartlariniGuncelle();
    }
}

// ==================== TEMA SEÇİMİ ====================

function temaSecimDegistir(tema) {
    document.documentElement.setAttribute('data-theme', tema);
    localStorage.setItem('theme', tema);

    // Koyu tema seçildiyse tercih edilen koyu tema olarak kaydet
    if (tema !== 'light') {
        localStorage.setItem('preferredDarkTheme', tema);
    }

    temaSecimKartlariniGuncelle();
    updateThemeIcon();

    const temaIsimleri = {
        'light': 'Açık Tema',
        'dark': 'Koyu Tema',
        'amoled': 'AMOLED',
        'midnight': 'Gece Mavisi'
    };
    showToast(`${temaIsimleri[tema]} uygulandı`, 'success');
}

function temaSecimKartlariniGuncelle() {
    const mevcutTema = document.documentElement.getAttribute('data-theme') || 'light';
    const kartlar = document.querySelectorAll('.theme-card');

    kartlar.forEach(kart => {
        if (kart.dataset.themeValue === mevcutTema) {
            kart.classList.add('active');
        } else {
            kart.classList.remove('active');
        }
    });
}

// ==================== ACCENT RENGİ ====================

const accentRenkler = {
    green: { primary: '#13ec37', hover: '#0fd630', light: 'rgba(19, 236, 55, 0.2)' },
    blue: { primary: '#3b82f6', hover: '#2563eb', light: 'rgba(59, 130, 246, 0.2)' },
    purple: { primary: '#8b5cf6', hover: '#7c3aed', light: 'rgba(139, 92, 246, 0.2)' },
    orange: { primary: '#f97316', hover: '#ea580c', light: 'rgba(249, 115, 22, 0.2)' },
    pink: { primary: '#ec4899', hover: '#db2777', light: 'rgba(236, 72, 153, 0.2)' },
    cyan: { primary: '#06b6d4', hover: '#0891b2', light: 'rgba(6, 182, 212, 0.2)' }
};

function accentRenkDegistir(renk) {
    const renkler = accentRenkler[renk];
    if (!renkler) return;

    document.documentElement.style.setProperty('--primary-color', renkler.primary);
    document.documentElement.style.setProperty('--primary-hover', renkler.hover);
    document.documentElement.style.setProperty('--primary-light', renkler.light);

    localStorage.setItem('accentColor', renk);
    accentKartlariniGuncelle();

    const renkIsimleri = {
        green: 'Yeşil', blue: 'Mavi', purple: 'Mor',
        orange: 'Turuncu', pink: 'Pembe', cyan: 'Cyan'
    };
    showToast(`${renkIsimleri[renk]} accent rengi uygulandı`, 'success');
}

function accentKartlariniGuncelle() {
    const mevcutRenk = localStorage.getItem('accentColor') || 'green';
    const kartlar = document.querySelectorAll('.accent-card');

    kartlar.forEach(kart => {
        if (kart.dataset.accent === mevcutRenk) {
            kart.classList.add('active');
            kart.style.borderColor = accentRenkler[mevcutRenk].primary;
        } else {
            kart.classList.remove('active');
            kart.style.borderColor = '';
        }
    });
}

function kaydedilmisAccentUygula() {
    const kaydedilenRenk = localStorage.getItem('accentColor');
    if (kaydedilenRenk && accentRenkler[kaydedilenRenk]) {
        const renkler = accentRenkler[kaydedilenRenk];
        document.documentElement.style.setProperty('--primary-color', renkler.primary);
        document.documentElement.style.setProperty('--primary-hover', renkler.hover);
        document.documentElement.style.setProperty('--primary-light', renkler.light);
    }
}

// Sayfa yüklendiğinde accent rengini uygula
document.addEventListener('DOMContentLoaded', function () {
    kaydedilmisAccentUygula();
    accentKartlariniGuncelle();
});

// ==================== VERİTABANI YEDEKLEME ====================

async function veritabaniYedekle() {
    showToast('Yedek hazırlanıyor...', 'info');

    try {
        const response = await fetch(`${API_URL}/api/backup`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });

        if (!response.ok) throw new Error('Yedekleme başarısız');

        const data = await response.json();

        // JSON dosyası olarak indir
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kutuphane_yedek_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Veritabanı yedeği indirildi!', 'success');
    } catch (error) {
        console.error('Yedekleme hatası:', error);
        showToast('Yedekleme sırasında hata oluştu', 'error');
    }
}

// ==================== EXCEL DIŞA AKTARMA ====================

async function kitaplariExcel() {
    showToast('Excel hazırlanıyor...', 'info');

    try {
        const response = await fetch(`${API_URL}/api/export/kitaplar`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });

        if (!response.ok) throw new Error('Dışa aktarma başarısız');

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kitaplar_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Kitaplar Excel dosyası indirildi!', 'success');
    } catch (error) {
        console.error('Excel hatası:', error);
        showToast('Excel oluşturulurken hata oluştu', 'error');
    }
}

async function uyeleriExcel() {
    showToast('Excel hazırlanıyor...', 'info');

    try {
        const response = await fetch(`${API_URL}/api/export/uyeler`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });

        if (!response.ok) throw new Error('Dışa aktarma başarısız');

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `uyeler_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Üyeler Excel dosyası indirildi!', 'success');
    } catch (error) {
        console.error('Excel hatası:', error);
        showToast('Excel oluşturulurken hata oluştu', 'error');
    }
}

async function yeniKitapEkle() {
    var kitapAdi = document.getElementById('kitapAdi').value;
    var yazarAdi = document.getElementById('yazarAdi').value;
    if (kitapAdi == '' || yazarAdi == '') {
        showToast('Kitap Adı ve Yazar alanları boş bırakılamaz!', 'warning');
        return;
    }

    var yeniKitap = {
        kitapAdi: kitapAdi,
        yazar: yazarAdi,
        yayinEvi: document.getElementById('yayinEvi').value,
        basimYili: document.getElementById('basimYili').value || null,
        isbn: document.getElementById('isbn').value,
        sayfaSayisi: document.getElementById('sayfaSayisi').value || null,
        kategori_id: document.getElementById('kategoriSecim').value || null
    };

    try {
        const response = await fetch(`${API_URL}/api/kitaplar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(yeniKitap)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Kitap eklenemedi');
        }

        document.getElementById('kitapEklemeFormu').reset();
        ekleModal.hide();
        kitaplariListele();
    } catch (error) {
        alert('Hata: ' + error.message);
    }
}

let tumKitaplarCache = [];

// Kitapları API'den çek ve cache'le
async function kitaplariListele() {
    var kitapListesiAlani = document.getElementById('kitapListesiAlani');
    kitapListesiAlani.innerHTML = '<tr><td colspan="7" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/api/kitaplar`);
        tumKitaplarCache = await response.json();
        kitaplariFiltrele();
    } catch (error) {
        kitapListesiAlani.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Veriler yüklenemedi: ' + error.message + '</td></tr>';
    }
}

// Gelişmiş filtreleme fonksiyonu
function kitaplariFiltrele() {
    const aramaMetni = document.getElementById('aramaInput')?.value.toLowerCase() || '';
    const durumFiltre = document.getElementById('durumFiltre')?.value || 'Tümü';
    const kategoriFiltre = document.getElementById('kategoriFiltre')?.value || '';
    const minYil = parseInt(document.getElementById('minYilFiltre')?.value) || 0;
    const maxYil = parseInt(document.getElementById('maxYilFiltre')?.value) || 9999;
    const sadeceGecikmis = document.getElementById('sadeceGecikmisler')?.checked || false;
    const siralama = document.getElementById('sirala')?.value || 'eklenme';

    const bugun = new Date();
    bugun.setHours(0, 0, 0, 0);

    // Filtreleme
    let sonuclar = tumKitaplarCache.filter(kitap => {
        // Metin araması (kitap adı, yazar, yayınevi, ISBN)
        const aramaUygun = !aramaMetni ||
            kitap.kitapAdi.toLowerCase().includes(aramaMetni) ||
            kitap.yazar.toLowerCase().includes(aramaMetni) ||
            (kitap.yayinEvi && kitap.yayinEvi.toLowerCase().includes(aramaMetni)) ||
            (kitap.isbn && kitap.isbn.toLowerCase().includes(aramaMetni));

        // Durum filtresi
        const durumUygun = durumFiltre === 'Tümü' || kitap.durum === durumFiltre;

        // Kategori filtresi
        const kategoriUygun = !kategoriFiltre || kitap.kategori_id == kategoriFiltre;

        // Yıl aralığı
        const yilUygun = !kitap.basimYili || (kitap.basimYili >= minYil && kitap.basimYili <= maxYil);

        // Gecikmiş filtresi
        let gecikmisUygun = true;
        if (sadeceGecikmis) {
            if (kitap.durum !== 'Ödünç Verildi') {
                gecikmisUygun = false;
            } else {
                const teslim = new Date(kitap.teslimTarihi);
                gecikmisUygun = teslim < bugun;
            }
        }

        return aramaUygun && durumUygun && kategoriUygun && yilUygun && gecikmisUygun;
    });

    // Sıralama
    sonuclar = siralaKitaplar(sonuclar, siralama);

    // Aktif filtre sayısını güncelle
    guncelleAktifFiltreSayisi();

    // Filtreleri localStorage'a kaydet
    kaydetFiltreDurumu();

    // Sonuçları göster
    kitapTablosunuGuncelle(sonuclar, bugun);
}

// Kitapları sırala
function siralaKitaplar(kitaplar, siralama) {
    const sirali = [...kitaplar];

    switch (siralama) {
        case 'ad-az':
            sirali.sort((a, b) => a.kitapAdi.localeCompare(b.kitapAdi, 'tr'));
            break;
        case 'ad-za':
            sirali.sort((a, b) => b.kitapAdi.localeCompare(a.kitapAdi, 'tr'));
            break;
        case 'yil-yeni':
            sirali.sort((a, b) => (b.basimYili || 0) - (a.basimYili || 0));
            break;
        case 'yil-eski':
            sirali.sort((a, b) => (a.basimYili || 9999) - (b.basimYili || 9999));
            break;
        default: // eklenme - ID'ye göre (en yeni en üstte)
            sirali.sort((a, b) => b.kitap_id - a.kitap_id);
    }

    return sirali;
}

// Kitap tablosunu güncelle
function kitapTablosunuGuncelle(kitaplar, bugun) {
    const kitapListesiAlani = document.getElementById('kitapListesiAlani');

    if (kitaplar.length === 0) {
        kitapListesiAlani.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Filtrelere uygun kitap bulunamadı.</td></tr>';
        return;
    }

    let htmlContent = '';
    for (const kitap of kitaplar) {
        let durumBadge = kitap.durum === 'Rafta'
            ? '<span class="badge-available">Mevcut</span>'
            : '<span class="badge-borrowed">Ödünç Alındı</span>';

        let satirClass = '';
        let tarihBilgisi = '';

        if (kitap.durum === 'Ödünç Verildi') {
            const teslimTarihi = new Date(kitap.teslimTarihi);
            const gecikmeVar = teslimTarihi < bugun;

            if (gecikmeVar) {
                satirClass = 'table-danger';
                durumBadge += ' <span class="badge bg-danger">Gecikmiş</span>';
            }

            tarihBilgisi = `
                <div class="small text-muted mt-1">
                    <strong>Veriliş:</strong> ${formatTarih(kitap.oduncTarihi)}<br>
                    <strong>Teslim:</strong> ${formatTarih(kitap.teslimTarihi)}
                </div>
            `;
        }

        htmlContent += `
            <tr class="${satirClass}">
                <td>
                    <div class="fw-bold">${kitap.kitapAdi}</div>
                    <div class="small text-muted">${kitap.yayinEvi || '-'}</div>
                </td>
                <td class="text-muted-custom">${kitap.yazar}</td>
                <td>
                    ${kitap.kategori_ismi ? `<span class="badge-category">${kitap.kategori_ismi}</span>` : '<span class="text-muted small">-</span>'}
                </td>
                <td>
                    <div class="small text-muted">Yıl: ${kitap.basimYili || '-'}</div>
                    <div class="small text-muted">Sayfa: ${kitap.sayfaSayisi || '-'}</div>
                </td>
                <td>
                    ${durumBadge}
                    ${tarihBilgisi}
                </td>
                <td class="text-muted-custom">${kitap.isbn || '-'}</td>
                <td class="text-end">
                    <button class="btn-icon" onclick="duzenlemePenceresiniAc(${kitap.kitap_id})" data-bs-toggle="tooltip" data-bs-placement="top" title="Düzenle">
                        <span class="material-symbols-outlined fs-5">edit</span>
                    </button>
                    <button class="btn-icon delete" onclick="kitabiSil(${kitap.kitap_id})" data-bs-toggle="tooltip" data-bs-placement="top" title="Sil">
                        <span class="material-symbols-outlined fs-5">delete</span>
                    </button>
                </td>
            </tr>
        `;
    }
    kitapListesiAlani.innerHTML = htmlContent;
    tooltipleriBaslat();
}

// Aktif filtre sayısını güncelle
function guncelleAktifFiltreSayisi() {
    let aktifSayisi = 0;

    if (document.getElementById('aramaInput')?.value) aktifSayisi++;
    if (document.getElementById('durumFiltre')?.value !== 'Tümü') aktifSayisi++;
    if (document.getElementById('kategoriFiltre')?.value) aktifSayisi++;
    if (document.getElementById('minYilFiltre')?.value) aktifSayisi++;
    if (document.getElementById('maxYilFiltre')?.value) aktifSayisi++;
    if (document.getElementById('sadeceGecikmisler')?.checked) aktifSayisi++;

    const badge = document.getElementById('aktifFiltreSayisi');
    const temizleBtn = document.getElementById('filtreleriTemizleBtn');

    if (badge && temizleBtn) {
        if (aktifSayisi > 0) {
            badge.textContent = aktifSayisi;
            badge.style.display = 'inline';
            temizleBtn.style.display = 'flex';
        } else {
            badge.style.display = 'none';
            temizleBtn.style.display = 'none';
        }
    }
}

// Tüm filtreleri temizle
function filtreleriTemizle() {
    document.getElementById('aramaInput').value = '';
    document.getElementById('durumFiltre').value = 'Tümü';
    document.getElementById('kategoriFiltre').value = '';
    document.getElementById('minYilFiltre').value = '';
    document.getElementById('maxYilFiltre').value = '';
    document.getElementById('sadeceGecikmisler').checked = false;
    document.getElementById('sirala').value = 'eklenme';

    localStorage.removeItem('kitapFiltreleri');
    kitaplariFiltrele();
    showToast('Tüm filtreler temizlendi', 'info');
}

// Filtre durumunu kaydet
function kaydetFiltreDurumu() {
    const filtreler = {
        arama: document.getElementById('aramaInput')?.value || '',
        durum: document.getElementById('durumFiltre')?.value || 'Tümü',
        kategori: document.getElementById('kategoriFiltre')?.value || '',
        minYil: document.getElementById('minYilFiltre')?.value || '',
        maxYil: document.getElementById('maxYilFiltre')?.value || '',
        gecikmis: document.getElementById('sadeceGecikmisler')?.checked || false,
        siralama: document.getElementById('sirala')?.value || 'eklenme'
    };
    localStorage.setItem('kitapFiltreleri', JSON.stringify(filtreler));
}

// Kaydedilmiş filtre durumunu yükle
function yukleFiltreDurumu() {
    const kayitli = localStorage.getItem('kitapFiltreleri');
    if (!kayitli) return;

    try {
        const filtreler = JSON.parse(kayitli);
        if (document.getElementById('aramaInput')) document.getElementById('aramaInput').value = filtreler.arama || '';
        if (document.getElementById('durumFiltre')) document.getElementById('durumFiltre').value = filtreler.durum || 'Tümü';
        if (document.getElementById('kategoriFiltre')) document.getElementById('kategoriFiltre').value = filtreler.kategori || '';
        if (document.getElementById('minYilFiltre')) document.getElementById('minYilFiltre').value = filtreler.minYil || '';
        if (document.getElementById('maxYilFiltre')) document.getElementById('maxYilFiltre').value = filtreler.maxYil || '';
        if (document.getElementById('sadeceGecikmisler')) document.getElementById('sadeceGecikmisler').checked = filtreler.gecikmis || false;
        if (document.getElementById('sirala')) document.getElementById('sirala').value = filtreler.siralama || 'eklenme';

        guncelleAktifFiltreSayisi();
    } catch (e) {
        console.error('Filtre durumu yüklenemedi:', e);
    }
}

// Kategori filtre dropdown'ını doldur
async function kategoriFiltreDoldur() {
    try {
        const response = await fetch(`${API_URL}/api/kategoriler`);
        const kategoriler = await response.json();
        const select = document.getElementById('kategoriFiltre');

        if (!select) return;

        select.innerHTML = '<option value="">Tüm Kategoriler</option>';
        kategoriler.forEach(kat => {
            select.innerHTML += `<option value="${kat.kategori_id}">${kat.kategori_ismi}</option>`;
        });

        // Kaydedilmiş kategori filtresini uygula
        const kayitli = localStorage.getItem('kitapFiltreleri');
        if (kayitli) {
            try {
                const filtreler = JSON.parse(kayitli);
                if (filtreler.kategori) {
                    select.value = filtreler.kategori;
                }
            } catch (e) { }
        }
    } catch (e) {
        console.error('Kategoriler yüklenemedi:', e);
    }
}

async function kitabiSil(kitapId) {
    showConfirm('Bu kitabı silmek istediğinize emin misiniz?', async function () {
        try {
            const response = await fetch(`${API_URL}/api/kitaplar/${kitapId}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                throw new Error('Kitap silinemedi');
            }

            showToast('Kitap başarıyla silindi', 'success');
            kitaplariListele();
        } catch (error) {
            showToast('Hata: ' + error.message, 'error');
        }
    }, { title: 'Kitabı Sil', icon: 'delete', okText: 'Sil', danger: true });
}

async function duzenlemePenceresiniAc(kitapId) {
    try {
        const response = await fetch(`${API_URL}/api/kitaplar/${kitapId}`);
        var kitap = await response.json();

        document.getElementById('editIndex').value = kitap.kitap_id;
        document.getElementById('editKitapAdi').value = kitap.kitapAdi;
        document.getElementById('editYazarAdi').value = kitap.yazar;
        document.getElementById('editYayinEvi').value = kitap.yayinEvi || '';
        document.getElementById('editBasimYili').value = kitap.basimYili || '';
        document.getElementById('editIsbn').value = kitap.isbn || '';
        document.getElementById('editSayfaSayisi').value = kitap.sayfaSayisi || '';
        document.getElementById('editKategoriSecim').value = kitap.kategori_id || '';

        duzenleModal.show();
    } catch (error) {
        showToast('Kitap bilgileri yüklenemedi: ' + error.message, 'error');
    }
}

async function bilgileriKaydet() {
    var kitapId = document.getElementById('editIndex').value;

    var guncelKitap = {
        kitapAdi: document.getElementById('editKitapAdi').value,
        yazar: document.getElementById('editYazarAdi').value,
        yayinEvi: document.getElementById('editYayinEvi').value,
        basimYili: document.getElementById('editBasimYili').value || null,
        isbn: document.getElementById('editIsbn').value,
        sayfaSayisi: document.getElementById('editSayfaSayisi').value || null,
        kategori_id: document.getElementById('editKategoriSecim').value || null
    };

    try {
        const response = await fetch(`${API_URL}/api/kitaplar/${kitapId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(guncelKitap)
        });

        if (!response.ok) {
            throw new Error('Kitap güncellenemedi');
        }

        kitaplariListele();
        duzenleModal.hide();
        showToast('Kitap başarıyla güncellendi', 'success');
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

let tumUyelerCache = [];

async function yeniUyeEkle() {
    var adSoyad = document.getElementById('uyeAdSoyad').value;
    var telefon = document.getElementById('uyeTelefon').value;
    var eposta = document.getElementById('uyeEposta').value;

    if (adSoyad == '') {
        showToast('Ad Soyad alanı boş bırakılamaz!', 'warning');
        return;
    }

    var yeniUye = {
        adSoyad: adSoyad,
        telefon: telefon,
        eposta: eposta
    };

    try {
        const response = await fetch(`${API_URL}/api/uyeler`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(yeniUye)
        });

        if (!response.ok) {
            throw new Error('Üye eklenemedi');
        }

        document.getElementById('uyeEklemeFormu').reset();
        uyeEkleModal.hide();
        uyeleriListele();
        showToast('Üye başarıyla eklendi', 'success');
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

async function uyeleriListele() {
    var uyeListesiAlani = document.getElementById('uyeListesiAlani');
    uyeListesiAlani.innerHTML = '<tr><td colspan="5" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/api/uyeler`);
        var tumUyeler = await response.json();
        tumUyelerCache = tumUyeler;

        var aramaDegeri = document.getElementById('uyeAramaInput').value.toLowerCase();

        var gosterilecekUyeler = tumUyeler.filter(function (uye) {
            return uye.uye_adsoyad.toLowerCase().includes(aramaDegeri) ||
                (uye.telefon && uye.telefon.includes(aramaDegeri));
        });

        if (gosterilecekUyeler.length === 0) {
            uyeListesiAlani.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Gösterilecek üye bulunamadı.</td></tr>';
            return;
        }

        var htmlContent = '';
        gosterilecekUyeler.forEach(function (uye) {
            var satir = `
                <tr>
                    <td class="fw-bold">${uye.uye_adsoyad}</td>
                    <td class="text-muted-custom">${uye.telefon || '-'}</td>
                    <td class="text-muted-custom">${uye.email || '-'}</td>
                    <td class="text-muted-custom">${formatTarih(uye.kayitTarihi)}</td>
                    <td class="text-end">
                        <button class="btn-icon" onclick="uyeDuzenleModalAc(${uye.uye_id})" data-bs-toggle="tooltip" data-bs-placement="top" title="Düzenle">
                            <span class="material-symbols-outlined fs-5">edit</span>
                        </button>
                        <button class="btn-icon delete" onclick="uyeSil(${uye.uye_id})" data-bs-toggle="tooltip" data-bs-placement="top" title="Sil">
                            <span class="material-symbols-outlined fs-5">delete</span>
                        </button>
                    </td>
                </tr>
            `;
            htmlContent += satir;
        });
        uyeListesiAlani.innerHTML = htmlContent;
        tooltipleriBaslat();
    } catch (error) {
        uyeListesiAlani.innerHTML = '<tr><td colspan="5" class="text-center text-danger">Veriler yüklenemedi: ' + error.message + '</td></tr>';
    }
}

// === ÜYE ONAY SİSTEMİ ===

// Tab değiştirme
function uyelerTabDegistir(tab) {
    const onaylananPanel = document.getElementById('onaylananUyelerPanel');
    const bekleyenPanel = document.getElementById('bekleyenUyelerPanel');
    const tabOnaylanan = document.getElementById('tabOnaylananUyeler');
    const tabBekleyen = document.getElementById('tabBekleyenUyeler');

    if (tab === 'onaylanan') {
        onaylananPanel.style.display = 'block';
        bekleyenPanel.style.display = 'none';
        tabOnaylanan.classList.add('active');
        tabBekleyen.classList.remove('active');
        uyeleriListele();
    } else {
        onaylananPanel.style.display = 'none';
        bekleyenPanel.style.display = 'block';
        tabOnaylanan.classList.remove('active');
        tabBekleyen.classList.add('active');
        bekleyenUyeleriListele();
    }
}

// Bekleyen üyeleri listele
async function bekleyenUyeleriListele() {
    const bekleyenListesi = document.getElementById('bekleyenUyelerListesi');
    const bekleyenYok = document.getElementById('bekleyenYok');
    const bekleyenSayisi = document.getElementById('bekleyenSayisi');

    bekleyenListesi.innerHTML = '<tr><td colspan="5" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';
    bekleyenYok.style.display = 'none';

    try {
        const response = await fetch(`${API_URL}/api/uyeler/beklemede`);
        const bekleyenUyeler = await response.json();

        // Badge güncelle
        if (bekleyenUyeler.length > 0) {
            bekleyenSayisi.textContent = bekleyenUyeler.length;
            bekleyenSayisi.style.display = 'inline';
        } else {
            bekleyenSayisi.style.display = 'none';
        }

        if (bekleyenUyeler.length === 0) {
            bekleyenListesi.innerHTML = '';
            bekleyenYok.style.display = 'block';
            return;
        }

        let htmlContent = '';
        bekleyenUyeler.forEach(function (uye) {
            const kayitTarihi = uye.kayit_tarihi ? new Date(uye.kayit_tarihi).toLocaleDateString('tr-TR') : '-';
            htmlContent += `
                <tr>
                    <td class="fw-bold">${uye.uye_adsoyad}</td>
                    <td class="text-muted-custom">${uye.email || '-'}</td>
                    <td class="text-muted-custom">${uye.telefon || '-'}</td>
                    <td class="text-muted-custom">${kayitTarihi}</td>
                    <td class="text-end">
                        <button class="btn btn-sm btn-success me-1" onclick="uyeOnayla(${uye.uye_id})" title="Onayla">
                            <span class="material-symbols-outlined" style="font-size: 16px; vertical-align: middle;">check</span>
                            Onayla
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="uyeReddet(${uye.uye_id})" title="Reddet">
                            <span class="material-symbols-outlined" style="font-size: 16px; vertical-align: middle;">close</span>
                            Reddet
                        </button>
                    </td>
                </tr>
            `;
        });
        bekleyenListesi.innerHTML = htmlContent;
    } catch (error) {
        bekleyenListesi.innerHTML = '<tr><td colspan="5" class="text-center text-danger">Veriler yüklenemedi: ' + error.message + '</td></tr>';
    }
}

// Üyeyi onayla
async function uyeOnayla(id) {
    try {
        const response = await fetch(`${API_URL}/api/uyeler/${id}/onayla`, {
            method: 'PUT'
        });
        const data = await response.json();

        if (response.ok && data.success) {
            showToast('Üye başarıyla onaylandı', 'success');
            bekleyenUyeleriListele();
        } else {
            showToast(data.error || 'Bir hata oluştu', 'error');
        }
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

// Üyeyi reddet
async function uyeReddet(id) {
    showConfirm('Bu üyelik başvurusunu reddetmek istediğinize emin misiniz?', async function () {
        try {
            const response = await fetch(`${API_URL}/api/uyeler/${id}/reddet`, {
                method: 'PUT'
            });
            const data = await response.json();

            if (response.ok && data.success) {
                showToast('Üyelik başvurusu reddedildi', 'success');
                bekleyenUyeleriListele();
            } else {
                showToast(data.error || 'Bir hata oluştu', 'error');
            }
        } catch (error) {
            showToast('Hata: ' + error.message, 'error');
        }
    });
}

// Sayfa yüklendiğinde bekleyen sayısını güncelle
async function bekleyenSayisiGuncelle() {
    try {
        const response = await fetch(`${API_URL}/api/uyeler/beklemede`);
        const bekleyenUyeler = await response.json();
        const bekleyenSayisi = document.getElementById('bekleyenSayisi');
        const sidebarBadge = document.getElementById('sidebarBekleyenBadge');
        const count = bekleyenUyeler.length;

        // Üyeler sekmesindeki badge
        if (bekleyenSayisi) {
            if (count > 0) {
                bekleyenSayisi.textContent = count;
                bekleyenSayisi.style.display = 'inline';
            } else {
                bekleyenSayisi.style.display = 'none';
            }
        }

        // Sidebar'daki badge
        if (sidebarBadge) {
            if (count > 0) {
                sidebarBadge.textContent = count;
                sidebarBadge.style.display = 'inline';
            } else {
                sidebarBadge.style.display = 'none';
            }
        }
    } catch (error) {
        console.error('Bekleyen sayısı alınamadı:', error);
    }
}

async function uyeSil(id) {
    showConfirm('Bu üyeyi silmek istediğinize emin misiniz?', async function () {
        try {
            const response = await fetch(`${API_URL}/api/uyeler/${id}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                throw new Error('Üye silinemedi');
            }

            showToast('Üye başarıyla silindi', 'success');
            uyeleriListele();
        } catch (error) {
            showToast('Hata: ' + error.message, 'error');
        }
    }, { title: 'Üyeyi Sil', icon: 'person_remove', okText: 'Sil', danger: true });
}

async function uyeDuzenleModalAc(id) {
    try {
        const response = await fetch(`${API_URL}/api/uyeler/${id}`);
        var uye = await response.json();

        document.getElementById('editUyeId').value = uye.uye_id;
        document.getElementById('editUyeAdSoyad').value = uye.uye_adsoyad;
        document.getElementById('editUyeTelefon').value = uye.telefon || '';
        document.getElementById('editUyeEposta').value = uye.email || '';
        uyeDuzenleModal.show();
    } catch (error) {
        showToast('Üye bilgileri yüklenemedi: ' + error.message, 'error');
    }
}

async function uyeBilgileriniKaydet() {
    var id = document.getElementById('editUyeId').value;

    var guncelUye = {
        adSoyad: document.getElementById('editUyeAdSoyad').value,
        telefon: document.getElementById('editUyeTelefon').value,
        eposta: document.getElementById('editUyeEposta').value
    };

    try {
        const response = await fetch(`${API_URL}/api/uyeler/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(guncelUye)
        });

        if (!response.ok) {
            throw new Error('Üye güncellenemedi');
        }

        uyeleriListele();
        uyeDuzenleModal.hide();
        showToast('Üye bilgileri güncellendi', 'success');
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

function uyeAra(deger) {
    var liste = document.getElementById('uyeOnerileri');

    var sonuc = tumUyelerCache;
    if (deger && deger.length > 0) {
        sonuc = tumUyelerCache.filter(u => u.uye_adsoyad.toLowerCase().includes(deger.toLowerCase()));
    }

    liste.innerHTML = '';
    if (sonuc.length > 0) {
        sonuc.slice(0, 10).forEach(u => {
            var item = document.createElement('a');
            item.className = 'list-group-item list-group-item-action cursor-pointer';
            item.innerHTML = `<strong>${u.uye_adsoyad}</strong> <small class="text-muted">(${u.telefon || '-'})</small>`;
            item.onclick = function () { uyeSec(u); };
            liste.appendChild(item);
        });
        if (sonuc.length > 10) {
            var moreItem = document.createElement('div');
            moreItem.className = 'list-group-item text-muted small text-center';
            moreItem.textContent = `+${sonuc.length - 10} daha... (aramayı daraltın)`;
            liste.appendChild(moreItem);
        }
        liste.classList.add('show');
    } else {
        var emptyItem = document.createElement('div');
        emptyItem.className = 'list-group-item text-muted small text-center';
        emptyItem.textContent = 'Üye bulunamadı';
        liste.appendChild(emptyItem);
        liste.classList.add('show');
    }
}

function uyeInputFocus() {
    uyeAra(document.getElementById('uyeSecimInput').value);
}

function uyeSec(uye) {
    secilenUye = uye;
    document.getElementById('uyeSecimInput').value = uye.uye_adsoyad;
    document.getElementById('ozetUyeAd').innerText = uye.uye_adsoyad;
    document.getElementById('uyeOnerileri').classList.remove('show');
}

function kitapAra(deger) {
    var liste = document.getElementById('kitapOnerileri');

    var raftakiKitaplar = tumKitaplarCache.filter(k => k.durum === 'Rafta');

    var sonuc = raftakiKitaplar;
    if (deger && deger.length > 0) {
        sonuc = raftakiKitaplar.filter(k =>
            k.kitapAdi.toLowerCase().includes(deger.toLowerCase()) ||
            (k.isbn && k.isbn.includes(deger)) ||
            k.yazar.toLowerCase().includes(deger.toLowerCase())
        );
    }

    liste.innerHTML = '';
    if (sonuc.length > 0) {
        sonuc.slice(0, 10).forEach(k => {
            var item = document.createElement('a');
            item.className = 'list-group-item list-group-item-action cursor-pointer';
            item.innerHTML = `<strong>${k.kitapAdi}</strong> <small class="text-muted">(${k.yazar})</small>`;
            item.onclick = function () { kitapSec(k); };
            liste.appendChild(item);
        });
        if (sonuc.length > 10) {
            var moreItem = document.createElement('div');
            moreItem.className = 'list-group-item text-muted small text-center';
            moreItem.textContent = `+${sonuc.length - 10} daha... (aramayı daraltın)`;
            liste.appendChild(moreItem);
        }
        liste.classList.add('show');
    } else {
        var emptyItem = document.createElement('div');
        emptyItem.className = 'list-group-item text-muted small text-center';
        emptyItem.textContent = 'Rafta kitap bulunamadı';
        liste.appendChild(emptyItem);
        liste.classList.add('show');
    }
}

function kitapInputFocus() {
    kitapAra(document.getElementById('kitapSecimInput').value);
}

function kitapSec(kitap) {
    secilenKitap = kitap;
    document.getElementById('kitapSecimInput').value = kitap.kitapAdi;
    document.getElementById('ozetKitapAd').innerText = kitap.kitapAdi;
    document.getElementById('kitapOnerileri').classList.remove('show');
}

async function oduncVerYeni() {
    if (!secilenUye || !secilenKitap) {
        showToast('Lütfen önce bir üye ve bir kitap seçiniz.', 'warning');
        return;
    }

    var teslimTarihi = document.getElementById('yeniOduncTarih').value;
    if (!teslimTarihi) {
        showToast('Lütfen teslim tarihi seçiniz.', 'warning');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/odunc/ver`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                kitap_id: secilenKitap.kitap_id,
                uye_id: secilenUye.uye_id,
                teslimTarihi: teslimTarihi
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Ödünç verme işlemi başarısız');
        }

        secilenUye = null;
        secilenKitap = null;
        document.getElementById('uyeSecimInput').value = '';
        document.getElementById('kitapSecimInput').value = '';
        document.getElementById('ozetUyeAd').innerText = '-';
        document.getElementById('ozetKitapAd').innerText = '-';

        showToast('Ödünç verme işlemi başarıyla tamamlandı.', 'success');
        odunctekileriListele();
        kitaplariListele();
        hareketleriListele();
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

async function odunctekileriListele() {
    var listeAlani = document.getElementById('oduncdekiKitaplarListesi');
    if (!listeAlani) return;

    listeAlani.innerHTML = '<div class="text-center p-3"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</div>';

    try {
        const response = await fetch(`${API_URL}/api/odunc/odunctekiler`);
        var odunctekiler = await response.json();

        var arama = document.getElementById('iadeAramaInput').value.toLowerCase();
        var bugun = new Date();
        bugun.setHours(0, 0, 0, 0);

        if (arama) {
            odunctekiler = odunctekiler.filter(k =>
                k.kitapAdi.toLowerCase().includes(arama) ||
                (k.oduncAlanAd && k.oduncAlanAd.toLowerCase().includes(arama))
            );
        }

        if (odunctekiler.length === 0) {
            listeAlani.innerHTML = '<div class="text-center text-muted p-3">Ödünçte kitap bulunamadı.</div>';
            return;
        }

        listeAlani.innerHTML = '';
        odunctekiler.forEach(k => {
            var teslimTarihi = new Date(k.teslimTarihi);
            var gecikme = k.teslimTarihi && teslimTarihi < bugun;
            var durumClass = gecikme ? 'text-danger fw-bold' : 'text-muted';
            var durumText = gecikme ? 'Gecikti' : 'İade Tarihi';

            var item = document.createElement('div');
            item.className = 'card border-0 bg-light';
            item.innerHTML = `
                <div class="card-body p-3 d-flex justify-content-between align-items-center">
                    <div>
                        <h6 class="fw-bold mb-1">${k.kitapAdi}</h6>
                        <div class="small text-muted">${k.oduncAlanAd || '-'}</div>
                        <div class="small ${durumClass}">${durumText}: ${formatTarih(k.teslimTarihi)}</div>
                    </div>
                    <div class="d-flex gap-2">
                        <button class="btn btn-sm btn-outline-primary" onclick="tarihDegistirModalAc(${k.kitap_id}, '${k.kitapAdi.replace(/'/g, "\\'")}', '${k.teslimTarihi ? k.teslimTarihi.split('T')[0] : ''}')">
                            <span class="material-symbols-outlined" style="font-size: 16px; vertical-align: middle;">edit_calendar</span>
                        </button>
                        <button class="btn btn-sm btn-outline-success" onclick="iadeAlYeni(${k.kitap_id})">
                            İade Al
                        </button>
                    </div>
                </div>
            `;
            listeAlani.appendChild(item);
        });
    } catch (error) {
        listeAlani.innerHTML = '<div class="text-center text-danger p-3">Veriler yüklenemedi: ' + error.message + '</div>';
    }
}

async function iadeAlYeni(kitapId) {
    showConfirm('Bu kitabı iade almak istiyor musunuz?', async function () {
        try {
            const response = await fetch(`${API_URL}/api/odunc/iade/${kitapId}`, {
                method: 'POST'
            });

            if (!response.ok) {
                throw new Error('İade işlemi başarısız');
            }

            showToast('Kitap başarıyla iade alındı', 'success');
            odunctekileriListele();
            kitaplariListele();
            hareketleriListele();
        } catch (error) {
            showToast('Hata: ' + error.message, 'error');
        }
    }, { title: 'Kitabı İade Al', icon: 'assignment_return', okText: 'İade Al' });
}

// Tarih değiştir modal aç
function tarihDegistirModalAc(kitapId, kitapAdi, mevcutTarih) {
    document.getElementById('tarihDegistirKitapId').value = kitapId;
    document.getElementById('tarihDegistirKitapAdi').textContent = kitapAdi || '-';
    document.getElementById('tarihDegistirMevcutTarih').textContent = mevcutTarih ? new Date(mevcutTarih).toLocaleDateString('tr-TR') : '-';
    document.getElementById('tarihDegistirYeniTarih').value = mevcutTarih || '';

    const modal = new bootstrap.Modal(document.getElementById('tarihDegistirModal'));
    modal.show();
}

// Tarih değiştir kaydet
async function tarihDegistirKaydet() {
    const kitapId = document.getElementById('tarihDegistirKitapId').value;
    const yeniTarih = document.getElementById('tarihDegistirYeniTarih').value;

    if (!yeniTarih) {
        showToast('Lütfen bir tarih seçin', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/odunc/tarih-degistir/${kitapId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ yeniTarih })
        });

        const data = await response.json();

        if (response.ok) {
            showToast(data.message || 'Tarih güncellendi', 'success');
            bootstrap.Modal.getInstance(document.getElementById('tarihDegistirModal')).hide();
            odunctekileriListele();
        } else {
            showToast(data.error || 'Tarih güncellenemedi', 'error');
        }
    } catch (error) {
        console.error('Tarih değiştirme hatası:', error);
        showToast('Bir hata oluştu: ' + error.message, 'error');
    }
}

let aktifHareketKategorisi = 'odunc';

function hareketleriFiltrele(kategori) {
    aktifHareketKategorisi = kategori;

    document.querySelectorAll('#hareketlerTabs .nav-link').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.closest('.nav-link').classList.add('active');

    guncelleTabloBasliklari(kategori);
    hareketleriListele();
}

function guncelleTabloBasliklari(kategori) {
    var thead = document.getElementById('hareketlerTableHead');
    if (!thead) return;

    var basliklar = {
        tumu: '<tr><th>İşlem</th><th>Kitap</th><th>Üye</th><th>Tarih</th></tr>',
        odunc: '<tr><th>İşlem</th><th>Kitap</th><th>Üye</th><th>Tarih</th></tr>',
        kitap: '<tr><th>İşlem</th><th>Kitap Adı</th><th>Yazar</th><th>Tarih</th></tr>',
        uye: '<tr><th>İşlem</th><th>Üye Adı</th><th>İletişim</th><th>Tarih</th></tr>'
    };

    thead.innerHTML = basliklar[kategori] || basliklar.tumu;
}

async function hareketleriListele() {
    var hareketListesiAlani = document.getElementById('hareketListesiAlani');
    if (!hareketListesiAlani) return;

    hareketListesiAlani.innerHTML = '<tr><td colspan="4" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/api/odunc/hareketler?kategori=${aktifHareketKategorisi}`);
        var hareketler = await response.json();

        if (hareketler.length === 0) {
            hareketListesiAlani.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Bu kategoride işlem geçmişi yok.</td></tr>';
            return;
        }

        var htmlContent = '';
        hareketler.forEach(function (hareket) {
            var islemBadge = getIslemBadge(hareket.islem);
            var satir = '';

            if (aktifHareketKategorisi === 'kitap') {
                var detay = hareket.detay ? JSON.parse(hareket.detay) : {};
                satir = `
                    <tr>
                        <td>${islemBadge}</td>
                        <td class="fw-bold">${hareket.kitapAd || '-'}</td>
                        <td class="text-muted-custom">${detay.yazar || '-'}</td>
                        <td class="text-muted-custom">${formatTarih(hareket.tarih)}</td>
                    </tr>
                `;
            } else if (aktifHareketKategorisi === 'uye') {
                var detay = hareket.detay ? JSON.parse(hareket.detay) : {};
                satir = `
                    <tr>
                        <td>${islemBadge}</td>
                        <td class="fw-bold">${hareket.uyeAd || '-'}</td>
                        <td class="text-muted-custom">${detay.telefon || detay.eposta || '-'}</td>
                        <td class="text-muted-custom">${formatTarih(hareket.tarih)}</td>
                    </tr>
                `;
            } else {
                satir = `
                    <tr>
                        <td>${islemBadge}</td>
                        <td class="fw-bold">${hareket.kitapAd || '-'}</td>
                        <td>${hareket.uyeAd || '-'}</td>
                        <td class="text-muted-custom">${formatTarih(hareket.tarih)}</td>
                    </tr>
                `;
            }
            htmlContent += satir;
        });
        hareketListesiAlani.innerHTML = htmlContent;
    } catch (error) {
        hareketListesiAlani.innerHTML = '<tr><td colspan="4" class="text-center text-danger">Veriler yüklenemedi: ' + error.message + '</td></tr>';
    }
}

function getIslemBadge(islem) {
    const badges = {
        'Ödünç Verme': '<span class="badge bg-warning text-dark">Ödünç Verme</span>',
        'İade': '<span class="badge bg-success">İade</span>',
        'Kitap Ekleme': '<span class="badge bg-primary">Kitap Ekleme</span>',
        'Kitap Silme': '<span class="badge bg-danger">Kitap Silme</span>',
        'Kitap Düzenleme': '<span class="badge bg-info text-dark">Kitap Düzenleme</span>',
        'Üye Ekleme': '<span class="badge bg-primary">Üye Ekleme</span>',
        'Üye Silme': '<span class="badge bg-danger">Üye Silme</span>',
        'Üye Düzenleme': '<span class="badge bg-info text-dark">Üye Düzenleme</span>'
    };
    return badges[islem] || `<span class="badge bg-secondary">${islem}</span>`;
}

function formatTarih(tarihStr) {
    if (!tarihStr) return '-';
    var tarih = new Date(tarihStr);
    return tarih.toLocaleDateString('tr-TR');
}

function tooltipleriBaslat() {
    var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
    var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
        var existingTooltip = bootstrap.Tooltip.getInstance(tooltipTriggerEl);
        if (existingTooltip) {
            existingTooltip.dispose();
        }
        return new bootstrap.Tooltip(tooltipTriggerEl, {
            container: 'body'
        })
    })
}

// ==================== KATEGORİ YÖNETİMİ ====================

let kategoriEkleModal, kategoriDuzenleModal;
let tumKategorilerCache = [];

// Modal başlatma - DOMContentLoaded'a eklenecek
document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('kategoriEkleModal')) {
        kategoriEkleModal = new bootstrap.Modal(document.getElementById('kategoriEkleModal'));
    }
    if (document.getElementById('kategoriDuzenleModal')) {
        kategoriDuzenleModal = new bootstrap.Modal(document.getElementById('kategoriDuzenleModal'));
    }

    // Kategorileri yükle
    kategorileriYukle();
});

// Kategorileri API'den çek ve cache'le
async function kategorileriYukle() {
    try {
        const response = await fetch(`${API_URL}/api/kategoriler`);
        tumKategorilerCache = await response.json();
        kategoriDropdownlariDoldur();
    } catch (error) {
        console.error('Kategoriler yüklenemedi:', error);
    }
}

// Kategori dropdown'larını doldur
function kategoriDropdownlariDoldur() {
    const dropdowns = ['kategoriSecim', 'editKategoriSecim'];

    dropdowns.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;

        // Mevcut seçimi sakla
        const currentValue = select.value;

        // Dropdown'ı temizle ve varsayılan seçenek ekle
        select.innerHTML = '<option value="">Kategori Seçin</option>';

        // Kategorileri ekle
        tumKategorilerCache.forEach(kat => {
            const option = document.createElement('option');
            option.value = kat.kategori_id;
            option.textContent = kat.kategori_ismi;
            select.appendChild(option);
        });

        // Önceki seçimi geri yükle
        if (currentValue) {
            select.value = currentValue;
        }
    });
}

// Kategorileri listele
async function kategorileriListele() {
    var kategoriListesiAlani = document.getElementById('kategoriListesiAlani');
    if (!kategoriListesiAlani) return;

    kategoriListesiAlani.innerHTML = '<tr><td colspan="4" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/api/kategoriler`);
        var kategoriler = await response.json();
        tumKategorilerCache = kategoriler;
        kategoriDropdownlariDoldur();

        if (kategoriler.length === 0) {
            kategoriListesiAlani.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Henüz kategori eklenmemiş.</td></tr>';
            return;
        }

        // Her kategori için kitap sayısını al
        var htmlContent = '';
        for (var kategori of kategoriler) {
            var kitapSayisi = 0;
            try {
                const countResponse = await fetch(`${API_URL}/api/kategoriler/${kategori.kategori_id}/kitap-sayisi`);
                const countData = await countResponse.json();
                kitapSayisi = countData.count || 0;
            } catch (e) {
                kitapSayisi = 0;
            }

            var satir = `
                <tr>
                    <td class="fw-bold">${kategori.kategori_ismi}</td>
                    <td class="text-muted-custom">${kategori.kategori_aciklama || '-'}</td>
                    <td>
                        <span class="badge bg-secondary">${kitapSayisi} kitap</span>
                    </td>
                    <td class="text-end">
                        <button class="btn-icon" onclick="kategoriDuzenleModalAc(${kategori.kategori_id})" data-bs-toggle="tooltip" data-bs-placement="top" title="Düzenle">
                            <span class="material-symbols-outlined fs-5">edit</span>
                        </button>
                        <button class="btn-icon delete" onclick="kategoriSil(${kategori.kategori_id})" data-bs-toggle="tooltip" data-bs-placement="top" title="Sil">
                            <span class="material-symbols-outlined fs-5">delete</span>
                        </button>
                    </td>
                </tr>
            `;
            htmlContent += satir;
        }
        kategoriListesiAlani.innerHTML = htmlContent;
        tooltipleriBaslat();
    } catch (error) {
        kategoriListesiAlani.innerHTML = '<tr><td colspan="4" class="text-center text-danger">Veriler yüklenemedi: ' + error.message + '</td></tr>';
    }
}

// Yeni kategori ekle
async function yeniKategoriEkle() {
    var kategoriAdi = document.getElementById('kategoriAdi').value;
    var kategoriAciklama = document.getElementById('kategoriAciklama').value;

    if (kategoriAdi.trim() === '') {
        showToast('Kategori adı boş bırakılamaz!', 'warning');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/kategoriler`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                kategoriIsmi: kategoriAdi,
                kategoriAciklama: kategoriAciklama
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Kategori eklenemedi');
        }

        document.getElementById('kategoriEklemeFormu').reset();
        kategoriEkleModal.hide();
        kategorileriListele();
        kategorileriYukle(); // Dropdown'ları güncelle
        showToast('Kategori başarıyla eklendi', 'success');
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

// Kategori düzenleme modalını aç
async function kategoriDuzenleModalAc(id) {
    try {
        const response = await fetch(`${API_URL}/api/kategoriler/${id}`);
        var kategori = await response.json();

        document.getElementById('editKategoriId').value = kategori.kategori_id;
        document.getElementById('editKategoriAdi').value = kategori.kategori_ismi;
        document.getElementById('editKategoriAciklama').value = kategori.kategori_aciklama || '';

        kategoriDuzenleModal.show();
    } catch (error) {
        showToast('Kategori bilgileri yüklenemedi: ' + error.message, 'error');
    }
}

// Kategori bilgilerini kaydet
async function kategoriBilgileriniKaydet() {
    var id = document.getElementById('editKategoriId').value;
    var kategoriAdi = document.getElementById('editKategoriAdi').value;
    var kategoriAciklama = document.getElementById('editKategoriAciklama').value;

    if (kategoriAdi.trim() === '') {
        showToast('Kategori adı boş bırakılamaz!', 'warning');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/kategoriler/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                kategoriIsmi: kategoriAdi,
                kategoriAciklama: kategoriAciklama
            })
        });

        if (!response.ok) {
            throw new Error('Kategori güncellenemedi');
        }

        kategoriDuzenleModal.hide();
        kategorileriListele();
        kategorileriYukle(); // Dropdown'ları güncelle
        showToast('Kategori başarıyla güncellendi', 'success');
    } catch (error) {
        showToast('Hata: ' + error.message, 'error');
    }
}

// Kategori sil
async function kategoriSil(id) {
    showConfirm('Bu kategoriyi silmek istediğinize emin misiniz?', async function () {
        try {
            const response = await fetch(`${API_URL}/api/kategoriler/${id}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Kategori silinemedi');
            }

            showToast('Kategori başarıyla silindi', 'success');
            kategorileriListele();
            kategorileriYukle(); // Dropdown'ları güncelle
        } catch (error) {
            showToast('Hata: ' + error.message, 'error');
        }
    }, { title: 'Kategoriyi Sil', icon: 'delete', okText: 'Sil', danger: true });
}

// ==================== KİTAP TALEPLERİ ====================

let aktifTalepDurumu = 'beklemede';

// Talep sayısını güncelle (sidebar badge)
async function talepSayisiGuncelle() {
    try {
        const response = await fetch(`${API_URL}/api/odunc/talepler/sayisi`);
        const data = await response.json();
        const badge = document.getElementById('sidebarTalepBadge');
        const badgeInTab = document.getElementById('bekleyenTalepSayisi');

        if (badge) {
            badge.textContent = data.count;
            badge.style.display = data.count > 0 ? 'inline' : 'none';
        }
        if (badgeInTab) {
            badgeInTab.textContent = data.count;
        }
    } catch (error) {
        console.error('Talep sayısı alınamadı:', error);
    }
}

// Talepler tab değiştir
function taleplerTabDegistir(durum) {
    aktifTalepDurumu = durum;

    document.getElementById('tabBekleyenTalepler')?.classList.remove('active');
    document.getElementById('tabOnaylananTalepler')?.classList.remove('active');
    document.getElementById('tabReddedilenTalepler')?.classList.remove('active');

    if (durum === 'beklemede') {
        document.getElementById('tabBekleyenTalepler')?.classList.add('active');
    } else if (durum === 'onaylandi') {
        document.getElementById('tabOnaylananTalepler')?.classList.add('active');
    } else {
        document.getElementById('tabReddedilenTalepler')?.classList.add('active');
    }

    talepleriListele();
}

// Talepleri listele
async function talepleriListele() {
    const listesi = document.getElementById('taleplerListesiAlani');
    if (!listesi) return;

    listesi.innerHTML = '<tr><td colspan="7" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/api/odunc/talepler`);
        const talepler = await response.json();

        // Duruma göre filtrele
        const filtrelenmis = talepler.filter(t => t.durum === aktifTalepDurumu);

        if (filtrelenmis.length === 0) {
            const durumText = aktifTalepDurumu === 'beklemede' ? 'Bekleyen talep yok' :
                aktifTalepDurumu === 'onaylandi' ? 'Onaylanan talep yok' : 'Reddedilen talep yok';
            listesi.innerHTML = `<tr><td colspan="7" class="text-center text-muted">${durumText}</td></tr>`;
            return;
        }

        let html = '';
        filtrelenmis.forEach(talep => {
            const talepTarihi = new Date(talep.talep_tarihi).toLocaleDateString('tr-TR');

            const kitapDurumBadge = talep.kitapDurum === 'Rafta'
                ? '<span class="badge-available">Mevcut</span>'
                : '<span class="badge-borrowed">Ödünçte</span>';

            let talepDurumBadge = '';
            if (talep.durum === 'beklemede') {
                talepDurumBadge = '<span class="badge bg-warning text-dark">Beklemede</span>';
            } else if (talep.durum === 'onaylandi') {
                talepDurumBadge = '<span class="badge bg-success">Onaylandı</span>';
            } else {
                talepDurumBadge = '<span class="badge bg-danger">Reddedildi</span>';
            }

            let islemler = '';
            if (talep.durum === 'beklemede') {
                islemler = `
                    <button class="btn-icon" onclick="talebiOnayla(${talep.talep_id})" title="Onayla">
                        <span class="material-symbols-outlined fs-5" style="color: var(--success-color);">check_circle</span>
                    </button>
                    <button class="btn-icon delete" onclick="talebiReddet(${talep.talep_id})" title="Reddet">
                        <span class="material-symbols-outlined fs-5">cancel</span>
                    </button>
                `;
            } else {
                islemler = '<span class="text-muted small">-</span>';
            }

            html += `
                <tr>
                    <td>
                        <div class="fw-bold">${talep.kitapAdi}</div>
                        <small class="text-muted">${talep.yazar || '-'}</small>
                    </td>
                    <td>
                        <div class="fw-medium">${talep.uye_adsoyad}</div>
                        <small class="text-muted">${talep.email}</small>
                    </td>
                    <td class="text-muted">${talepTarihi}</td>
                    <td><span class="badge bg-info text-white">${talep.talep_gun || 15} gün</span></td>
                    <td>${kitapDurumBadge}</td>
                    <td>${talepDurumBadge}</td>
                    <td class="text-end">${islemler}</td>
                </tr>
            `;
        });

        listesi.innerHTML = html;

    } catch (error) {
        console.error('Talepler listelenemedi:', error);
        listesi.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Talepler yüklenemedi</td></tr>';
    }
}

// Talebi onayla
async function talebiOnayla(talepId) {
    showConfirm('Bu talebi onaylamak ve kitabı ödünç vermek istediğinize emin misiniz?', async () => {
        try {
            const response = await fetch(`${API_URL}/api/odunc/talepler/${talepId}/onayla`, {
                method: 'PUT'
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showToast('Talep onaylandı ve kitap ödünç verildi', 'success');
                talepSayisiGuncelle();
                talepleriListele();
                kitaplariFiltrele(); // Kitap durumunu güncelle
            } else {
                showToast(data.error || 'Talep onaylanamadı', 'error');
            }
        } catch (error) {
            showToast('Bir hata oluştu', 'error');
        }
    }, { title: 'Talebi Onayla', icon: 'check_circle', okText: 'Onayla' });
}

// Talebi reddet
async function talebiReddet(talepId) {
    showConfirm('Bu talebi reddetmek istediğinize emin misiniz?', async () => {
        try {
            const response = await fetch(`${API_URL}/api/odunc/talepler/${talepId}/reddet`, {
                method: 'PUT'
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showToast('Talep reddedildi', 'success');
                talepSayisiGuncelle();
                talepleriListele();
            } else {
                showToast(data.error || 'Talep reddedilemedi', 'error');
            }
        } catch (error) {
            showToast('Bir hata oluştu', 'error');
        }
    }, { title: 'Talebi Reddet', icon: 'cancel', okText: 'Reddet', danger: true });
}

// ==================== UZATMA TALEPLERİ ====================

// Uzatma sayısını güncelle
async function uzatmaSayisiGuncelle() {
    try {
        const response = await fetch(`${API_URL}/api/odunc/uzatmalar/sayisi`);
        const data = await response.json();
        const badge = document.getElementById('sidebarUzatmaBadge');
        const tabBadge = document.getElementById('bekleyenUzatmaSayisi');

        if (badge) {
            if (data.count > 0) {
                badge.textContent = data.count;
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }
        if (tabBadge) {
            tabBadge.textContent = data.count;
        }
    } catch (error) {
        console.error('Uzatma sayısı alınamadı:', error);
    }
}

// Aktif uzatma durumu
let aktifUzatmaDurumu = 'beklemede';

// Uzatmalar tab değiştir
function uzatmalarTabDegistir(durum) {
    aktifUzatmaDurumu = durum;

    // Tab butonlarını güncelle
    document.getElementById('tabBekleyenUzatma')?.classList.remove('active');
    document.getElementById('tabOnaylananUzatma')?.classList.remove('active');
    document.getElementById('tabReddedilenUzatma')?.classList.remove('active');

    if (durum === 'beklemede') {
        document.getElementById('tabBekleyenUzatma')?.classList.add('active');
    } else if (durum === 'onaylandi') {
        document.getElementById('tabOnaylananUzatma')?.classList.add('active');
    } else if (durum === 'reddedildi') {
        document.getElementById('tabReddedilenUzatma')?.classList.add('active');
    }

    uzatmalariListele();
}

// Uzatma taleplerini listele
async function uzatmalariListele() {
    const listesi = document.getElementById('uzatmalarListesiAlani');
    if (!listesi) return;

    listesi.innerHTML = '<tr><td colspan="7" class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div> Yükleniyor...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/api/odunc/uzatmalar`);
        const uzatmalar = await response.json();

        // Duruma göre filtrele
        const filtrelenmis = uzatmalar.filter(u => u.durum === aktifUzatmaDurumu);

        const bosText = aktifUzatmaDurumu === 'beklemede' ? 'Bekleyen uzatma talebi yok' :
            aktifUzatmaDurumu === 'onaylandi' ? 'Onaylanan uzatma talebi yok' : 'Reddedilen uzatma talebi yok';

        if (filtrelenmis.length === 0) {
            listesi.innerHTML = `<tr><td colspan="7" class="text-center text-muted">${bosText}</td></tr>`;
            return;
        }

        let html = '';
        filtrelenmis.forEach(uzatma => {
            const talepTarihi = new Date(uzatma.talep_tarihi).toLocaleDateString('tr-TR');
            const teslimTarihi = uzatma.teslimTarihi ? new Date(uzatma.teslimTarihi).toLocaleDateString('tr-TR') : '-';

            // Durum badge'i
            let durumBadge = '';
            if (uzatma.durum === 'beklemede') {
                durumBadge = '<span class="badge bg-warning text-dark">Beklemede</span>';
            } else if (uzatma.durum === 'onaylandi') {
                durumBadge = '<span class="badge bg-success">Onaylandı</span>';
            } else {
                durumBadge = '<span class="badge bg-danger">Reddedildi</span>';
            }

            // İşlem butonları (sadece beklemede ise göster)
            let islemButonlari = '';
            if (uzatma.durum === 'beklemede') {
                islemButonlari = `
                    <button class="btn-icon" onclick="uzatmayiOnayla(${uzatma.uzatma_id}, '${(uzatma.kitapAdi || '').replace(/'/g, "\\'")}', '${(uzatma.uye_adsoyad || '').replace(/'/g, "\\'")}', ${uzatma.ek_gun})" title="Onayla">
                        <span class="material-symbols-outlined fs-5" style="color: var(--success-color);">check_circle</span>
                    </button>
                    <button class="btn-icon delete" onclick="uzatmayiReddet(${uzatma.uzatma_id}, '${(uzatma.kitapAdi || '').replace(/'/g, "\\'")}', ${uzatma.ek_gun})" title="Değerlendir">
                        <span class="material-symbols-outlined fs-5">more_horiz</span>
                    </button>
                `;
            } else {
                islemButonlari = '<span class="text-muted small">-</span>';
            }

            html += `
                <tr>
                    <td>
                        <div class="fw-bold">${uzatma.kitapAdi}</div>
                        <small class="text-muted">${uzatma.yazar || '-'}</small>
                    </td>
                    <td>
                        <div class="fw-medium">${uzatma.uye_adsoyad}</div>
                        <small class="text-muted">${uzatma.email}</small>
                    </td>
                    <td class="text-muted">${teslimTarihi}</td>
                    <td><span class="badge bg-info text-white">+${uzatma.ek_gun} gün</span></td>
                    <td class="text-muted">${talepTarihi}</td>
                    <td>${durumBadge}</td>
                    <td class="text-end">${islemButonlari}</td>
                </tr>
            `;
        });

        listesi.innerHTML = html;

    } catch (error) {
        console.error('Uzatma talepleri listelenemedi:', error);
        listesi.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Uzatma talepleri yüklenemedi</td></tr>';
    }
}

// Uzatma talebini onayla - Modal aç
function uzatmayiOnayla(uzatmaId, kitapAdi, uyeAdi, ekGun) {
    document.getElementById('uzatmaOnayId').value = uzatmaId;
    document.getElementById('uzatmaOnayKitapAdi').textContent = kitapAdi || '-';
    document.getElementById('uzatmaOnayUyeAdi').textContent = uyeAdi || '-';
    document.getElementById('uzatmaOnayEkGun').textContent = ekGun || '0';

    const modal = new bootstrap.Modal(document.getElementById('uzatmaOnayModal'));
    modal.show();
}

// Uzatma onayını gerçekleştir
async function uzatmayiOnaylaExecute() {
    const uzatmaId = document.getElementById('uzatmaOnayId').value;

    try {
        const response = await fetch(`${API_URL}/api/odunc/uzatmalar/${uzatmaId}/onayla`, {
            method: 'PUT'
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showToast(data.message || 'Uzatma onaylandı', 'success');
            bootstrap.Modal.getInstance(document.getElementById('uzatmaOnayModal')).hide();
            uzatmaSayisiGuncelle();
            uzatmalariListele();
        } else {
            showToast(data.error || 'Uzatma onaylanamadı', 'error');
        }
    } catch (error) {
        showToast('Bir hata oluştu', 'error');
    }
}

// Uzatma talebini reddet - Modal aç
function uzatmayiReddet(uzatmaId, kitapAdi, ekGun) {
    document.getElementById('uzatmaRedId').value = uzatmaId;
    document.getElementById('uzatmaRedKitapAdi').textContent = kitapAdi || '-';
    document.getElementById('uzatmaRedIstenen').textContent = ekGun || '0';
    document.getElementById('uzatmaRedGunSlider').value = 3;
    document.getElementById('uzatmaRedGunBadge').textContent = '3';

    const modal = new bootstrap.Modal(document.getElementById('uzatmaRedModal'));
    modal.show();
}

// Uzatma reddi gerçekleştir
async function uzatmayiReddetExecute() {
    const uzatmaId = document.getElementById('uzatmaRedId').value;

    try {
        const response = await fetch(`${API_URL}/api/odunc/uzatmalar/${uzatmaId}/reddet`, {
            method: 'PUT'
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showToast('Uzatma talebi reddedildi', 'success');
            bootstrap.Modal.getInstance(document.getElementById('uzatmaRedModal')).hide();
            uzatmaSayisiGuncelle();
            uzatmalariListele();
        } else {
            showToast(data.error || 'Uzatma reddedilemedi', 'error');
        }
    } catch (error) {
        showToast('Bir hata oluştu', 'error');
    }
}

// Farklı süre ile onayla
async function uzatmayiFarkliSureIleOnayla() {
    const uzatmaId = document.getElementById('uzatmaRedId').value;
    const ekGun = parseInt(document.getElementById('uzatmaRedGunSlider').value);

    try {
        const response = await fetch(`${API_URL}/api/odunc/uzatmalar/${uzatmaId}/onayla-ozel`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ekGun })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showToast(data.message || `${ekGun} gün uzatıldı`, 'success');
            bootstrap.Modal.getInstance(document.getElementById('uzatmaRedModal')).hide();
            uzatmaSayisiGuncelle();
            uzatmalariListele();
        } else {
            showToast(data.error || 'Uzatma onaylanamadı', 'error');
        }
    } catch (error) {
        showToast('Bir hata oluştu', 'error');
    }
}
