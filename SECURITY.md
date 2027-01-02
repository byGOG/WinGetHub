# Güvenlik Politikası

## Desteklenen sürümler

| Sürüm | Destek |
| --- | --- |
| 0.6.x (son yayın) | Evet |
| 0.6 öncesi | Hayır |

## Güvenlik açığı bildirimi

Güvenlik açıklarını lütfen public issue olarak açma. Tercih edilen kanal GitHub özel güvenlik danışmanlığıdır:

https://github.com/byGOG/WinGetHub/security/advisories/new

Bu kanal kullanılamıyorsa `Ond3rkor@gmail.com` adresine `WinGetHub Security` konusuyla yazabilirsin.

Bildirimde şunları eklemek incelemeyi hızlandırır:

- WinGetHub sürümü ve Windows sürümü,
- sorunun adımları ve beklenen/gerçek davranış,
- etkilenen paket kimliği, kaynağı veya dosya yolu (varsa),
- varsa ilgili log veya ekran görüntüsü; kişisel verileri ayıklamayı unutma.

## Kapsam

- Rust çekirdeğinde komut ve argüman üretimi, paket kimliği/kaynak doğrulaması, dış güncelleme referansları ve kaynak anlaşması akışı.
- WinGet okuma/planlama/yürütme sınırı, çalışma klasörü, önbellek, log ve geçmiş dosyaları.
- Tauri komutları, yerel dosya işlemleri, dış site/uygulama açma ve kabuk simgesi çıkarımı.
- Ön yüzde kullanıcı veya WinGet çıktısının HTML/komut olarak yorumlanması, güvenli olmayan bağlantılar ve yerel depolama.

Kapsam dışı: WinGet'in kendisi veya üçüncü taraf paket yükleyicilerinin güvenlik açıkları, Microsoft Store hizmeti, tarayıcılar ve işletim sistemi bileşenleri. WinGetHub bu araçlara güvenli argümanla çağrı yapmıyorsa ilgili sorun dış tarafta değerlendirilir.

## Güvenlik modeli

- WinGet taramaları salt okunurdur; hiçbir paket işlemi açık işlem planı onayı olmadan başlamaz.
- Kaynak ve paket anlaşmaları kendiliğinden kabul edilmez. Gerektiğinde kullanıcı açık aksiyonla yeniden dener.
- Katalog dışı güncellemeler yalnızca kurulu WinGet kaydından gelen ad, doğrulanmış kimlik ve `winget`/`msstore` kaynağıyla planlanır.
- PowerShell katalog betikleri kullanıcı **Çalıştır** aksiyonu olmadan çalışmaz; yönetici çalıştırma ayrıca seçilir.
- Simge çıkarımı yerel `AppsFolder` kabuk listesinden yapılır; ağ isteği veya kullanıcı kontrollü dosya yolu kullanılmaz.
- Yerel veriler kullanıcı profilinde (`localStorage` ve `%LOCALAPPDATA%\WinGetHub`) tutulur.

## Süreç

Bildirimler en iyi çabayla, hedef olarak 7 gün içinde yanıtlanır. Düzeltme sürümü ve gerekirse geçici çözüm GitHub sürüm notlarında duyurulur. Proje için ücretli bir hata ödülü programı yoktur; iyi niyetli araştırma memnuniyetle karşılanır.

Lütfen yayından önce düzeltme için makul süre tanı, kullanıcı verilerini yok etme, gizliliğe saygı göster ve güvenlik açığını test ederken gereksiz yük oluşturma.
