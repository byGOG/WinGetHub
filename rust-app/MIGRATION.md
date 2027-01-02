# WinGetHub geliştirme envanteri

WinGetHub, Rust + Tauri 2 + TypeScript (Vite) ile geliştirilen Windows 10/11 WinGet uygulama merkezidir. Gömülü katalog 155 kayıttır: 97 WinGet (Store dahil), 48 URL, 10 PowerShell; 21 kategori.

## Özellik envanteri

| Alan | Durum | Sonraki iş |
| --- | --- | --- |
| Katalog ve logolar | Şema 1 gömülü katalog, doğrulama, HTTPS resmi siteler, kategori ve uygulama logoları. App Installer resmî simgesiyle katalogda; katalog dışı ve logosu olmayan kurulu paketlerde Windows `AppsFolder` kabuk simgesi | Katalog/marka verisini ağdan yenileme ve atomik önbellek |
| Arama ve kategoriler | Türkçe/ASCII arama, 21 kategori için özgün renkli simgeler, liste/kart görünümü, kategori ve durum filtreleri | Canlı ekran okuyucu ile Windows doğrulaması |
| WinGet tarama | Açılış ve F5 taraması, EN/TR tablo ayrıştırma, eksik sonuçlarda tam kimlik doğrulaması, belirsiz durum, bir saatlik önbellek ve işlem sonrası hedefli yenileme | WinGet API veya daha kapsamlı yerel dil/Unicode testleri |
| Paket işlemleri | Katalog kaynaklı kurulum, güncelleme, kaldırma ve önbelleğe indirme planları; ek paketler; açık işlem planı onayı; seri kuyruk, canlı log, ilerleme ve durdurma | Kaynak anlaşmaları, Store retry, ek paket sürüm/skip doğrulaması, WebView2 bağımlılığı, etkileşimli fallback |
| Güncelleme Merkezi | Kurulu/sunulan sürüm çiftleri, sürüm bazlı gizleme ve geri alma, belirsiz sürümler, özel logo ve başlık, App Installer ve seçilebilir katalog dışı WinGet/Store paket güncellemeleri | Kurulu sürümü bilinmeyen katalog dışı paketler için güncelleme seçimi |
| PowerShell betikleri | Katalogdaki sabit komutlar, doğrudan çalıştırma, ayrıntı panelinden yönetici olarak çalıştırma, UTF-8 BOM dosya desteği, ek onay penceresi yok | Canlı Windows doğrulaması |
| Arayüz ve kişiselleştirme | Türkçe arayüz, renkli araç kartları, kategori simgeleri, Ayarlar paneli; tema, vurgu, yoğunluk, simge/yazı boyutu, animasyon, terminal, başlangıç, ışıma, araç stili ve hızlı işlemler; klavye odak halkaları, İçeriğe geç bağlantısı, canlı durum duyuruları, azaltılmış hareket, yüksek kontrast ve zorunlu renk desteği | Canlı ekran okuyucu ve yüksek DPI Windows doğrulaması |
| Dağıtım | GitHub Releases, tek komut curl.exe indirme, güncel README, core/ui/windows CI ve etiketle otomatik release | İmzalı sürüm ve geri dönüş planı |
| Kalite kapıları | `cargo fmt --check`, core/Tauri clippy (`-D warnings`), TypeScript strict lint, Dependabot (GitHub Actions/npm/Cargo), `windows-latest` + `windows-2022` matrisi | Daha kapsamlı Windows sürüm matrisi ve canlı UI otomasyonu |
| Açık kaynak | MIT lisansı, CONTRIBUTING.md, SECURITY.md, paket/Cargo lisans ve depo meta verileri, üçüncü taraf marka notu | CODE_OF_CONDUCT.md ve sürüm imzalama |
| Kalıcı hata geçmişi | Son 20 paket işlemi zaman, sonuç, kaynak anlaşması durumu ve logla bu cihazda saklanır. Başarısız işlemler tekrar denenebilir; log panoya kopyalanabilir veya `%LOCALAPPDATA%\WinGetHub\logs` altına dosya olarak kaydedilebilir | Log dışa aktarma için tarih/saat seçimi ve filtreler |

## Güvenlik ve yayın kapıları

- WinGet taramaları salt okunurdur. Sorgu hatası kurulu olmadığını göstermez; durum belirsiz kalır.
- Komut tipi, paket kimliği ve kaynak Rust tarafında gömülü katalogdan seçilir. Frontend serbest EXE, URL, kaynak, argüman veya dosya yolu gönderemez.
- Kurulum, yükseltme, kaldırma ve önbelleğe indirme açık işlem planı onayı gerektirir. Ayrı bir yerel onay penceresi açılmaz; gerekirse Windows UAC onayı istenir.
- PowerShell betikleri otomatik çalıştırılmaz. WinGetHub yürütme ilkesini değiştirmez; üçüncü taraf içerik kullanıcı değerlendirmesine kalır.
- CI gerçek paket kurma, kaldırma, indirme veya katalog betiği çalıştırmaz.
- Yeni binary ve katalog dağıtımından önce Windows 10/11 testleri, dependency lock dosyaları, imzalı sürüm ve geri dönüş planı gerekir.
- Güvenlik açıkları public issue yerine [SECURITY.md](../SECURITY.md) içindeki özel kanaldan bildirilir; katkılar MIT lisansı altında kabul edilir.

## Test durumu

Saf Rust birim ve entegrasyon testleri, ön yüz testleri, üç pencere boyutunda UI smoke testi, fmt/clippy/lint kapıları, Dependabot ve Windows matrisi (test + clippy + derleme) vardır. Testler örnek WinGet yanıtları ve fixture verileriyle çalışır; gerçek paket işlemi veya betik başlatmaz. Windows çalışma zamanı ve paket eşdeğerliği canlı olarak doğrulanmış sayılmaz.

## Sürüm geçmişi

- **0.6.22** — Açık kaynak dosyaları eklendi: MIT lisansı, Türkçe katkı rehberi, güvenlik politikası ve paket/Cargo lisans-depo meta verileri. README ve envanter lisans, katkı ve güvenlik bağlantılarıyla güncellendi.
- **0.6.21** — Kalite kapıları eklendi: `cargo fmt --check`, core/Tauri clippy (`-D warnings`), TypeScript strict/unused lint, Dependabot yapılandırması ve `windows-latest` + `windows-2022` Windows matrisi. Rust kaynakları rustfmt ile hizalandı; kullanılmayan TypeScript parametresi kaldırıldı.
- **0.6.20** — Erişilebilirlik ve yüksek DPI iyileştirmeleri: İçeriğe geç bağlantısı, güçlendirilmiş klavye odak halkaları, canlı durum duyuruları, sistem azaltılmış hareket, `prefers-contrast: more`, Windows zorunlu renk modu ve 128×128 kabuk simgeleri.
- **0.6.19** — Kurulu paket simgeleri Windows `AppsFolder` kabuk listesinden 64×64 PNG olarak çıkarılıyor. Katalog dışı ve logosu olmayan kurulu kartlarda, seçim penceresinde ve terminal sonuçlarında gerçek uygulama simgesi gösteriliyor; gömülü marka logoları ve erişilemeyen durumlarda jenerik yedek korunuyor.
- **0.6.18** — Katalog dışı kurulu paketler Güncelleme Merkezi'nde seçilip güncellenebiliyor. WinGet kimliği ve kaynağı Rust tarafından doğrulanıyor; güncelleme sonrası paket durumu tam taramayla yenileniyor ve işlem geçmişe kaydediliyor.
- **0.6.17** — Kalıcı işlem geçmişi ve hata merkezi eklendi. Son 20 paket işlemi zaman, sonuç ve logla saklanıyor; başarısız işlemler tekrar denenebiliyor, loglar panoya kopyalanabiliyor veya dosyaya kaydedilebiliyor.
- **0.6.16** — WinGet kaynak anlaşmaları açık onayla kabul ediliyor. Anlaşma gerektiren bir işlem başarısız olursa kuyruk penceresinde **Anlaşmaları kabul et ve yeniden dene** aksiyonu çıkar ve işlem `--accept-source-agreements` ile yeniden denenir.
- **0.6.15** — Açılışta GitHub Releases'te en son sürüm denetlenir; yeni sürüm varsa başlık altında sürüm bildirimi ve indirme düğmesi görünür. Ayarlar'daki hızlı işlemlere **Güncellemeyi denetle** eklendi.
- **0.6.14** — Sürüm yalnızca `package.json` içinde tutuluyor; türetilmiş dosyalar senkronize ediliyor. `v*` etiketi Release iş akışını tetikleyip EXE, ZIP, SHA-256 ve GitHub sürümünü otomatik yayınlıyor.
- **0.6.13** — Eski PowerShell/WPF uygulaması ve kullanılmayan eski görseller kaldırıldı; README ve CI adları yalnızca WinGetHub adını kullanıyor.
- **0.6.12** — Renkli modern araç menüsü, ikonlu Ayarlar bölümleri, yeni davranış seçenekleri ve hızlı işlemler.
- **0.6.11** — Paket işlemlerindeki yerel onay penceresi kaldırıldı; işlem planındaki **İşlemi başlat** tek onay oldu.
- **0.6.10** — 21 kategori ve Tüm uygulamalar için özgün renkli SVG simgeler.
- **0.6.9** — App Installer resmî simgesiyle kataloğa eklendi; Güncelleme Merkezi'nden güncellenebiliyor.
- **0.6.8** — Güncelleme Merkezi logosu, başlığı ve katalog dışı kart görselleri yenilendi.
- **0.6.7 / 0.6.6** — PowerShell betikleri tek tıkla doğrudan çalışıyor; İncele düğmesi kaldırıldı.
- **0.6.5** — PowerShell için UTF-8 BOM kodlama düzeltmesi.
- **0.5.x** — Görünüm ayarları, açık tema karşıtlığı ve WinGetHub logosu.
- **0.4.0** — WinGetHub adı, ortak logo ve Rust/Tauri masaüstü önizlemesi.
