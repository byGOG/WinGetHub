<img src="src-tauri/icons/icon.png" width="72" alt="WinGetHub">

# WinGetHub 0.6.22

Windows 10 ve 11 için WinGet uygulama merkezi. ZIP arşivinden WinGetHub.exe dosyasını çıkarıp açın. İlk açılışta yeni uygulama kimliği nedeniyle tercihler ve tarama sonuçları sıfırdan oluşturulabilir.

WinGetHub, Rust + Tauri 2 + TypeScript (Vite) ile geliştirilen bir Windows 10/11 uygulama merkezidir. Bu klasör önizleme sürümünün kaynak kodunu içerir.

## Çalıştırma (Windows)

Ön koşullar: Rust stable (MSVC), Visual Studio C++ Build Tools (MSVC ve Windows SDK), WebView2 Runtime, Node.js 22+. Paket yönetimi için WinGet gerekir. Yönetici olarak açmak gerekmez.

```powershell
cd rust-app
npm ci
npm run tauri -- dev
```

Derlemek için `npm run tauri -- build --no-bundle`. NSIS paketini üretmek için `npm run tauri -- build`. Tam Windows derleme doğrulaması CI'da yapılır; önizleme üretim sürümü değildir.

## Paket işlemleri

- Mevcut kök `catalog.json` doğrudan Rust ikilisine gömülür; şema 1, kategoriler, açıklamalar, paket kimlikleri, ek paketler, site eşlemeleri, renk ve logo anahtarları korunur. Katalog dışı ve logosu olmayan kurulu paketler için Windows `AppsFolder` kabuk simgeleri çıkarılır; gömülü marka logoları korunur.
- 155 kayıt / 21 kategori kaynakta mevcut; arama, filtre, seçim, HTTPS resmi siteleri ve yerel marka logoları. Logolar mevcut logos.json, vendor PNG dosyaları ve iki gömülü görselden derlemede hazırlanır; ağ isteği gerekmez. `scripts/legacy-extras.json` DiskGenius ve YouTube Auto HD + FPS görsellerini sağlar; `logo-overrides.json` vendor logo eşlemelerini içerir.
- Kurulum/güncelleme/kaldırma/indirme için katalogdan doğrulanan argüman planı. WinGet ve msstore ayrımı, Notepad++ kimliği, ek paketler ve tam kimlik eşleşmesi.
- WinGet açılışta ve F5 ile taranır; tam paket kimliği eşleşmesi, kurulu/güncelleme durumu, güncelleme merkezi, paket ayrıntıları ve kaynak bilgisi gösterilir. Eksik veya tanınmayan çıktı belirsiz bırakılır. Kaynak anlaşmaları otomatik kabul edilmez. Start Menu kısayolu bulunduğunda kurulu uygulama açılabilir; paketler yalnızca açık onayla değiştirilir. Defender ve UAC kısayolları Windows ayarlarını açar.
- **Kurulum, güncelleme ve kaldırma gerçek değişiklik yapar.** Önbelleğe indir seçeneği yükleyiciyi kurmadan kaydeder. PowerShell betiklerinde **Çalıştır** katalog komutunu ayrı bir pencerede hemen başlatır; ayrıntı panelindeki **Yönetici olarak çalıştır** aynı komutu UAC onayıyla çalıştırır. Uygulama verisi katalogdan gelir; frontend serbest EXE, URL, kaynak, argüman veya dosya yolu gönderemez.
- Önizleme, kurulu sürümün otomatik güncelleme/başlatıcı akışlarına bağlanmaz. Aynı repo içindeki eski dosyalara dokunulmamıştır.

## Test

```powershell
npm test
npm run lint
cargo test --locked --manifest-path core/Cargo.toml
npm run build
```

Testler gerçek katalog ve saf argüman üretimini kontrol eder. WinGet veya paket işlemi başlatmaz. Windows CI matrisi (`windows-latest`, `windows-2022`) core ve Tauri testlerini, clippy'yi ve derlemeyi çalıştırır; EXE'yi çalıştırmaz. Kalite kapıları `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `npm run lint` ve Dependabot güncellemelerini kapsar. Özellik envanteri ve sonraki aşamalar: [MIGRATION.md](MIGRATION.md).

Sürüm yalnızca `package.json` içinde tutulur. `npm run version:sync` türetilmiş dosyaları ve `src/generated/version.ts` dosyasını günceller; `npm run version:check` eşitliği doğrular; `npm run version:bump patch|minor|major` sürümü artırır. `v*` etiketi push edildiğinde `Release` iş akışı Windows derlemesini, ZIP arşivini, SHA-256 özetlerini ve GitHub Release'i otomatik oluşturur.

Sol panelde yalnızca kategoriler kaydırılır; sistem araçları altta sabit kalır. WinGet paneli açıldığında yalnızca sürüm kontrol edilir. Komut bulunamazsa veya sürüm doğrulanamazsa yardım adımları gösterilir.

Güncelleme Merkezi, WinGet'in sürüm bilgisi olan güncellemelerini ve kurulu sürümü bilinmeyen paketleri ayrı gösterir. Katalog dışı kurulu paketler de **Katalog dışı** etiketiyle listelenir ve kurulu sürümü biliniyorsa seçilip güncellenebilir. Sürümü belirsiz paketler kesin güncelleme sayısına eklenmez. Özet kartlar ve filtreler yalnızca tarama verisini kullanır. Ön yüz sınıflandırma testleri: `npm test`.

## Paket merkezi

Arama tüm kategorilerde çalışır ve Türkçe karakterlerin ASCII karşılıklarını da kabul eder. Liste veya kart tercihi cihazda saklanır. Durum filtreleri geçerli arama ve kategoriye uygulanır. İlk açılışta toplu tarama yapılır. Eksik sonuçlarda eşleşmeyen WinGet paketleri arka planda ikişer ikişer sorgulanır. Sorgu hataları belirsiz kalır. Panel dışına tıklamak veya Esc tuşuna basmak ayrıntıları ve açılır pencereleri kapatır. "Kurulu değil" sonucu o kaynakta eşleşme bulunmadığını belirtir. Elle taşınmış veya farklı kaynaklardan edinilmiş kopyalar algılanmayabilir. F5 veya yenile düğmesi önbelleği atlar. Son tam taramadan itibaren bir saat boyunca açılışta yerel paket listesi kullanılır. Paket adları ve sürümler bu kullanıcı profilinde tutulur. Son tarama saati alt çubukta gösterilir. Katalog değişirse veya kayıt bozulursa açılışta yeniden taranır. Eksik sonuçlar belirsiz kalır. WinGetHub dışında yapılan değişiklikleri hemen görmek için F5 kullanın.

Tarayıcı testi, derlenmiş ön yüzü örnek WinGet yanıtlarıyla çalıştırır. Gerçek paket işlemi başlatmaz.

Kurulu paket simgeleri tarama sonrasında arka planda Windows `AppsFolder` kabuk listesinden alınır ve süreç belleğinde önbelleğe alınır. Eşleşme paket adına göre yapılır; bulunan 128×128 PNG simgeler yüksek DPI ekranlarda katalog dışı kartlarda, seçim penceresinde ve terminal sonuçlarında kullanılır. Gömülü marka logosu olan kartlar kendi logosunu kullanmaya devam eder; logo yüklenemezse veya logosu olmayan bir kurulu paketse kabuk simgesine düşülür. Windows listesinde bulunamayan uygulamalar için mevcut jenerik simge/baş harf yedeği korunur.

Klavye kullanıcıları için sayfanın başında **İçeriğe geç** bağlantısı bulunur; tüm düğme, seçim kutusu, bağlantı ve açılır bölümlerde görünür `:focus-visible` halkası kullanılır. `role="status"` ile tarama, kuyruk, geçmiş ve ayar durumları ekran okuyucuya duyurulur. Sistem azaltılmış hareket tercihi, `prefers-contrast: more`, Windows `forced-colors` modu ve yüksek DPI için ayrı stiller/128×128 simgeler uygulanır.

## Lisans

Kök dizindeki [MIT Lisansı](../LICENSE) geçerlidir. Katkılar için [CONTRIBUTING.md](../CONTRIBUTING.md), güvenlik bildirimleri için [SECURITY.md](../SECURITY.md) dosyasına bak.

### İşlem akışı

Tarama bitince uygulamaları seçip Kur veya Önbelleğe indir düğmesini kullanın. Güncelleme Merkezi seçilenleri günceller; katalog dışı kartlar da aynı seçim ve plan akışına katılır. Kart üzerindeki çöp kutusu tek uygulamayı kaldırmak için plan açar. WinGet komutu, standart çıktı ve hata mesajları salt okunur bir panelde gösterilir. Panel gizlenirse alt çubuktan yeniden açılabilir.

İndirilen dosyalar %LOCALAPPDATA%\WinGetHub\packages altında paket kimliğine göre ayrılır. WinGet başarı kodu ve klasörde boş olmayan dosya aranır. WinGetHub ayrıca bir imza doğrulaması yapmaz. Önbellekten çevrimdışı kurulum sunulmaz. Uygun olmayan seçimler atlanır. Ek paketler dahil listeyi inceleyin. İşlem planındaki **İşlemi başlat** düğmesi tek onaydır; ayrı bir yerel onay penceresi açılmaz. Onaydan önce WinGet paketlerde değişiklik yapmaz.

Kuyruk seri ilerler. WinGetHub kaynak veya paket sözleşmelerini kendiliğinden kabul etmez. Anlaşma gereken paketler başarısız olabilir. WinGet veya yükleyici yönetici izni isteyebilir. Kalanları durdur düğmesi çalışan paketin bitmesini bekler. Pencereyi gizlemek kuyruğu durdurmaz. İlk hata ya da doğrulanamayan sonuç kalan işlemleri durdurur. Önceki değişiklikler geri alınmaz. İşlem sonrasında katalog paketlerinde yalnızca işlem görenlerin durumu yenilenir; katalog dışı güncellemelerde tam tarama yapılır.

Kartın adına, logosuna veya boş bölümüne tıklamak seçimi değiştirir. Düğmeler ve onay kutusu bağımsız çalışır. Güncelleme Merkezi'nde **Bu sürümü gizle** sunulan sürümü sayaçtan ve güncelleme seçiminden çıkarır. **Gizlenenler → Yeniden göster** ile geri alınabilir. Tercih yereldir ve farklı bir sürüm sunulduğunda yeni güncelleme görünür.
