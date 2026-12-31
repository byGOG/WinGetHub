# Tamga 1.x → WinGetHub geçiş envanteri

Referans: main @ 32d7367503dd784c1644f933210bd4fcd288d8a8, Tamga.ps1 (5.004 satır, 381.771 bayt), version.json 1.2.11. Katalog 155 kayıt: 97 WinGet (Store dahil), 48 URL, 10 PowerShell; 21 kategori. README'de 148 yazıyor; gerçek katalog esas alındı. Mevcut dalın kaynak dosyaları korunacak.

| Mevcut bileşen / fonksiyonlar | Aşama 1 (bu PR) | Tam eşdeğerlik için sonraki iş |
| --- | --- | --- |
| XAML, TamgaWindowLayout, DPI/Mica, WPF erişilebilirlik | Tauri pencere, koyu tema, etiketli kontroller | DWM, ekran okuyucu canlı duyuruları, odak ve F1/F5/Ctrl kısayolları |
| Import-TamgaCatalog, resmi site, Get-TamgaLogoCatalog | Şema 1 gömülü, doğrulama, HTTPS açma, tüm kayıtlar, LogoKey ve yerel marka logoları. uBlock Origin, TWP, Firefox Relay, WinRAR, Proton VPN ve Yahoo Mail simgeleri Rust dizininde | Katalog/marka verisi ağ yenileme ve atomik cache |
| Update-AppList, Set-ActiveCategory, arama/çoklu seçim | Türkçe arama, liste/kart görünümü, yalnızca kurulu olmayan paketleri seçme, ayrı güncelleme seçimi, onay rozeti ve kategoriler arası logolu seçim paneli, fareyle veya klavye odağıyla uygulama açıklaması ve işlem önizlemesi, kategori, çoklu seçim, görünenleri seçme, Web ve Betik filtreleri, durum filtreleri ve rozetleri | Kart taşması ve görünüm geçişi üç pencere boyutunda test edilir. Sonraki iş: yüksek DPI kontrolü |
| Resolve-WingetExecutable | WindowsApps alias; komut satırı araması yok | App Installer paket konumunu güvenli WinRT/Windows API ile bulma, eksik alias onarım akışı |
| Start/Complete-SystemScan, ConvertFrom-WingetUpgradeOutput | Açılış/F5 taraması, EN/TR tablo ayrıştırma, eksik sonuçlarda iki eşzamanlı tam kimlik sorgusu, belirsiz durum, 1 saatlik açılış önbelleği ve paket işlemi sonrası hedefli yenileme, F5 ile zorunlu yenileme | WinGet API veya daha kapsamlı yerel dil/Unicode testleri |
| Invoke-WingetSearchInTerminal, Show-AppDetail, Get-AppDetail* | Ayrıntı panelinde WinGet sürümü, teknik bilgiler ve ham çıktı. Hakkında bölümünde yalnızca uygulama ve kategori sayıları katalog özeti olarak gösterilir | Harici paket araması ve daha kapsamlı metadata yerelleştirmesi |
| Start-NextInstall, Get-PackageOperationArguments, Initialize-MicrosoftStoreSource, Add-RequiredPackageDependencies | v0.3.0 katalog kaynaklı paket işlemleri, açık işlem planı onayı, ek paket listesi | kaynak anlaşmaları, Store retry, ek paket sürümü/skip doğrulaması, WebView2 bağımlılığı, etkileşimli fallback |
| Start-InstallQueueExecution, Complete-InstallQueue, Test-PackageOperationApplied | Aktif paket ve sonuç satırlarında yerel logolar, renkli canlı WinGet komutu, ilerleme, uyarı, hata ve sonuç satırları, seri kuyruk, kalanları durdurma, durum doğrulama, ilerleme, hata ve çıkış kodu | Discord pencere watcher değerlendirmesi |
| Request-AppUninstall | Açık kaldırma onayı, tam kimlik, sonuç ve tarama | Sandbox doğrulaması |
| Save-TamgaOfflineReceipt, paket indirme | v0.3.1 onaylı WinGet indirme kuyruğu, paket başına klasör ve boş dosya kontrolü | Makbuz, ek doğrulama ve çevrimdışı kurulum |
| Set-UpdateCenterPackages, Start-NextUpdate | Güncelleme merkezi, sürümler, sürüm bazlı gizleme ve geri alma, katalog içi güncelleme ve katalog dışı salt okunur kayıtlar | Katalog dışı seçim ve seri yürütme |
| Start-SecurityScan, Test-TamgaPendingReboot | Güvenlik Merkezi ve kayıt defteri taraması kaldırıldı. Defender ve UAC kısayolları korundu. WinGet durumu, sürüm denetimi ve yardım adımları eklendi. | Windows üzerinde canlı doğrulama |
| Resolve-TamgaLaunchTarget, Start-TamgaInstalledApp | Başlat menüsünde eşleşen uygulama kısayolunu açma | Registry/AppUserModelID kapsamı ve özel alias çözümleme |
| Invoke-TamgaCatalogCommand | Doğrudan katalog komutu, sabit HTTPS kaynağı, kod önizlemesi ve ayrı PowerShell penceresi | Canlı Windows doğrulaması |
| Save/Import-FailedOperations, Failure Center | Henüz yok | Kalıcı hata geçmişi, retry, güvenli log |
| Get-TamgaLocalVersion, Start/Complete-TamgaSelfUpdate, install.ps1, .bat | Ayrı sürüm ve build | İmzalı artifact + güncelleme doğrulama, rollback; mevcut 1.x kullanıcıları için geçiş tasarımı |
| Set-WingetCardState, Save-TamgaFile, Confirm-TamgaHash | WinGet yoksa hata | Microsoft resmi App Installer, mimari, hash/imza ve kullanıcı onayı; Sandbox matrisi |
| Test-Tamga.ps1, Test-CatalogHealth.ps1, Test-TamgaBootstrap.ps1, mevcut CI | Eski testler aynen; yeni Rust ve Windows derleme CI | Mock işlem runner, TR/EN parse fixtures, UI smoke, gerçek Windows 10/11/Sandbox manuel testleri |

## Güvenlik ve yayın kapıları

- Komut tipi, kimlik ve kaynak Rust tarafında seçilir. Ham shell, `cmd /C`, PowerShell `iex`, rastgele parametre ve yükseltilmiş sürekli süreç kullanılmaz.
- v0.3.0 sürümünde kurulum, yükseltme ve kaldırma için açık işlem planı onayı gerekir. Ayrı bir yerel onay penceresi açılmaz. Salt okunur komutlar için de anlaşmalar otomatik kabul edilmez.
- Önbelleğe indirme de açık işlem planı onayı gerektirir. Paket testleri örnek WinGet yanıtlarıyla çalışır.
- Yeni binary ve katalog dağıtımından önce Windows 10/11 testleri, dependency lock dosyaları, imzalı sürüm ve geri dönüş planı. Eski başlatıcı korunur. Kararlı sürüm öncesinde özellik matrisi tamamlanmalı.

## Test durumu

Saf Rust testleri ve Windows derleme workflow'u eklendi. CI, gerçek paket kurma/kaldırma/indirme komutu çalıştırmaz. Windows çalışma zamanı ve paket eşdeğerliği bu ilk aşamada doğrulanmış sayılmaz.

## WinGetHub 0.4.0

Windows programı, pencere, uygulama menüsü, Hakkında ve derleme çıktısı WinGetHub adını ve ortak simgeyi kullanıyor. Eski PowerShell kaynakları korunuyor.

GitHub ana kılavuzu, Windows derleme bağlantıları ve geri bildirim formları WinGetHub adına taşındı.
Rust uygulaması main dalında rust-app altında, önceki PowerShell sürümü kök dizinde tutulur. Windows iş akışı her iki dalı destekler.

## WinGetHub 0.5.0

Ayarlar paneli tema, vurgu rengi, kart sıklığı, simge ve yazı boyutu, animasyon, terminal ve açılış sayfası tercihlerini yerel olarak saklar. Sistem teması işletim sisteminin açık/koyu tercihine uyar. Bozuk ayarlar varsayılan değerlere döner. Görünüm sıfırlama önbelleğe ve gizli güncellemelere dokunmaz.

## WinGetHub 0.5.1

Aydınlık tema ve sistemin açık modunda menü başlıkları, arama ipucu, kartlar, seçim özeti ve işlem düğmeleri için karşıtlık artırıldı. Tarayıcı testi açık temada hesaplanan metin ve zemin renklerini karşılaştırır.

## WinGetHub 0.5.2

Grafit zeminli, altın ok işaretli logo hem uygulamada hem Windows simgesinde kullanılıyor. Windows simgesi 16, 24, 32, 48 ve 256 piksel boyutlarını içeriyor.

## WinGetHub 0.6.0

Betikler tek tek incelenip onaylanır. Betik kaynağı Rust tarafında belirlenir. Katalog komut metni çalıştırılmaz. Testler gerçek betikleri başlatmaz.

## WinGetHub 0.6.1

PowerShell önizlemesi mevcut hesabın yürütme ilkesini gösterir. İsteğe bağlı yönetici başlatması Windows runas onayını kullanır. İşlem boyunca geçici dosya ve klasör kilitlenir. Yürütme ilkesi, internet bölgesi ve UAC ayarları korunur.

## WinGetHub 0.6.2

Tüm katalog betikleri için tek başlatma yolu yönetici onayıdır. Onay iptal edilirse başka bir başlatma denenmez. WinGetHub ayrıcalık yükseltmez ve PowerShell yürütme ilkesini değiştirmez.

## WinGetHub 0.6.3

PowerShell önizlemesinde terminali açık tutma seçeneği varsayılan olarak açıktır. Etkileşimli pencerenin kapanışı betiğin başarılı olduğunu kanıtlamaz. Dosya üzerinden çalıştırma ve Windows yürütme ilkesi korunur.

## WinGetHub 0.6.4

PowerShell ilkesi indirmeden ve yönetici onayından önce denetlenir. Restricted veya okunamayan ilke işlemi durdurur. Windows etkinleştirme ayarları ayrı bir kısayoldan açılır.

## WinGetHub 0.6.5

İlke bilgisi uyarı olarak gösterilir. Mevcut yetki ve yönetici seçeneklerinde aynı doğrulanmış dosya Windows PowerShell’e iletilir. Windows ilkeleri, internet bölgesi ve kullanıcı onayı korunur.

Betik metni Windows PowerShell 5.1’in kod sayfasından bağımsız okunması için UTF-8 BOM ile geçici dosyaya yazılır. Önizleme ve SHA-256 indirilen özgün içeriğe aittir.

## WinGetHub 0.6.6

**Çalıştır** katalogdaki PowerShell komutunu (`irm https://... | iex`) ayrı bir Windows PowerShell penceresinde doğrudan başlatır. Komut metni Rust tarafında gömülü katalogdan seçilir; IPC’den komut veya URL alınmaz. **İncele** önizleme, yönetici seçeneği ve terminali açık tut tercihini korur. Önizlemeden başlatmada ek Windows onay kutusu kaldırılmıştır; yönetici başlatma UAC onayını kullanır. Doğrudan komut çalıştırma gerçek katalogla test edilir ancak geliştirme sırasında çalıştırılmaz.

## WinGetHub 0.6.7

Arayüzdeki **İncele** düğmesi ve betik önizleme diyaloğu kaldırıldı. PowerShell kaydındaki **Çalıştır** katalog komutunu doğrudan başlatır; **Yönetici olarak çalıştır** ayrıntı panelinde UAC onayıyla aynı komutu çalıştırır. Microsoft Activation Scripts için Windows Etkinleştirme ayarları kısayolu ayrıntı panelinde korunur. Önizleme arka uç komutları ileride kullanılmak üzere kayıtlı kalır.

## WinGetHub 0.6.8

Güncelleme Merkezi, eski sürümdeki özel `update-center-icon.png` logosunu kenar çubuğunda ve başlık kartında kullanıyor. Başlığa gradyan çizgi, alt başlık ve yenile simgesi eklendi. Katalog dışı güncelleme kartları ham metin yerine SVG yenile simgesi gösteriyor.

## WinGetHub 0.6.9

App Installer (Microsoft.AppInstaller) resmî simgesiyle kataloğa eklendi. Böylece Güncelleme Merkezi'nde katalog içi paket olarak seçilebiliyor ve WinGet ile `winget upgrade --id Microsoft.AppInstaller --exact --source winget` planıyla güncellenebiliyor. Katalog dışı diğer paketler salt okunur kalmaya devam ediyor.

## WinGetHub 0.6.10

Sol menüdeki 21 kategoriye ve Tüm uygulamalar kaydına özgün SVG simgeler eklendi. Her kategori kendi renkli simge kutucuğunu kullanıyor; simgeler tema ve yoğunluk ayarlarına uyum sağlıyor.

## WinGetHub 0.6.11

Paket işlemlerinde açılan yerel “WinGetHub · WinGet onayı” penceresi kaldırıldı. Kurulum, güncelleme, kaldırma ve önbelleğe indirme yalnızca işlem planındaki **İşlemi başlat** düğmesiyle onaylanıyor. WinGet işlemleri onaydan hemen sonra başlıyor; yönetici izni gerekirse UAC isteniyor.

## WinGetHub 0.6.12

Sol alttaki araç menüsü renkli cam kartlara dönüştürüldü; Güncelleme Merkezi, Defender, UAC, Ayarlar ve Hakkında için özel renkli simge kutucukları eklendi. Ayarlar paneli ikonlu bölümlere ayrıldı. Arka plan ışıması, renkli/sade araç kartları, açılışta yalnızca önbellekten başlama ve katalog dışı güncellemeleri gizleme seçenekleri eklendi. Hızlı işlemlerden önbellek klasörü açılabilir, tarama önbelleği temizlenebilir ve gizlenen güncellemeler sıfırlanabilir.
