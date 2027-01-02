<div align="center">
  <img src="rust-app/src-tauri/icons/icon.png" width="100" alt="WinGetHub">
  <h1>WinGetHub</h1>
  <p>Windows uygulamalarını bul, toplu kur ve güncel tut.</p>

**Windows 10 / 11 · x64 · Türkçe · 0.6.22 önizleme**

[Son sürümü indir](https://github.com/byGOG/WinGetHub/releases/latest) · [Sürüm notları](https://github.com/byGOG/WinGetHub/releases) · [Kaynak kodu](rust-app) · [Uygulama öner](https://github.com/byGOG/WinGetHub/issues/new?template=uygulama-onerisi.yml)

</div>

## Windows için indir

### PowerShell ile tek komut

PowerShell'i aç ve aşağıdaki satırı çalıştır. WinGetHub son sürümü `curl.exe` ile indirilir ve hemen açılır:

```powershell
$p = "$env:TEMP\WinGetHub.exe"; curl.exe -L -sS "https://github.com/byGOG/WinGetHub/releases/latest/download/WinGetHub.exe" -o $p; Start-Process $p
```

### Elle indir

[Son sürümü](https://github.com/byGOG/WinGetHub/releases/latest) aç, **WinGetHub.exe** dosyasını indir ve çift tıkla. Kurulum ve yönetici izni gerekmez. Taşınabilir tek dosyadır; istediğin klasöre kopyalayabilirsin.

Önizleme derlemeleri imzasızdır. Windows SmartScreen uyarısı gösterirse **Ek bilgi → Yine de çalıştır** seçeneğini kullan.

### Gereksinimler

- Windows 10 veya Windows 11 (x64)
- WebView2 Runtime (Windows 11'de genellikle hazırdır; Windows 10'da Microsoft Edge WebView2 Runtime gerekebilir)
- WinGet / App Installer

## Özellikler

- **Keşfet** — 21 kategorideki 155 kaydı uygulama adına veya paket kimliğine göre ara. Renkli kategori simgeleri, uygulama logoları, liste ve kart görünümü.
- **Kurulu paket simgeleri** — Katalog dışı ve gömülü logosu olmayan kurulu paketlerde Windows kabuk listesindeki gerçek uygulama simgesi yüksek DPI için 128×128 gösterilir; katalog marka logoları korunur.
- **Erişilebilirlik** — Belirgin klavye odak halkaları, **İçeriğe geç** bağlantısı, ekran okuyucu için canlı durum duyuruları, sistem azaltılmış hareket tercihi, yüksek kontrast ve Windows zorunlu renk modu desteği.
- **Kur** — Kurulu olmayan uygulamaları seç ve işlem planını gözden geçir. **Önbelleğe indir** ile desteklenen yükleyicileri kurmadan sakla.
- **Güncelle** — Güncelleme Merkezi'nde kurulu ve sunulan sürümleri incele. Katalog dışı kurulu paketler de WinGet kimliği ve kaynağı doğrulanarak seçilip güncellenebilir. İstemediğin sürümleri gizle, sonra yeniden göster. Kurulu sürümü bilinmeyen paketler ayrı gösterilir.
- **App Installer desteği** — App Installer artık katalog içi bir paket; güncellemesi Güncelleme Merkezi'nden seçilip uygulanabilir.
- **Takip et** — WinGet komutunu, canlı çıktıyı, ilerlemeyi ve çıkış kodunu işlem penceresinde izle. Seri kuyruğu durdurabilirsin.
- **Geçmiş** — Son 20 paket işlemi zamanı, sonucu ve loguyla bu cihazda saklanır. Başarısız işlemler **Tekrar dene** ile yeniden çalıştırılabilir; loglar panoya kopyalanabilir veya `%LOCALAPPDATA%\WinGetHub\logs` klasörüne kaydedilebilir.
- **Güncel kal** — Açılışta GitHub Releases'te en son sürüm denetlenir; daha yeni bir sürüm varsa başlık altında bildirim çıkar ve **İndir** düğmesi sürüm sayfasını açar.
- **PowerShell betikleri** — **Betikler & Otomasyon** bölümünde **Çalıştır**, katalogdaki komutu (ör. `irm https://get.activated.win | iex`) ayrı bir Windows PowerShell penceresinde doğrudan başlatır. Yönetici olarak çalıştırma uygulama ayrıntısından yapılır.
- **Kişiselleştirme** — Beş tema, altı vurgu rengi, kart sıklığı, simge ve yazı boyutu, animasyon, terminal teması, açılış sayfası, arka plan ışıması ve renkli/sade araç kartları. Ayarlar bu cihazda saklanır.

## Kişiselleştirme

**Ayarlar** bölümünü sol menüden veya **Ctrl + ,** ile aç. Panel ikonlu bölümlere ayrılmıştır:

- **Görünüm** — Tema, vurgu rengi ve kart sıklığı.
- **Davranış** — Açılışta tarama (otomatik veya yalnızca önbellek), katalog dışı güncellemeleri gösterme/gizleme, açılış sayfası, arka plan ışıması ve araç kartları (renkli/sade).
- **Okunabilirlik** — Uygulama simgeleri, kart yazıları, animasyonlar ve terminal teması.
- **Hızlı işlemler** — Yeni sürüm var mı denetle, önbellek klasörünü aç, tarama önbelleğini temizle, gizlenen güncellemeleri sıfırla.

Görünüm hemen uygulanır. Açılış tercihleri bir sonraki başlatmada geçerli olur. **Varsayılana dön** yalnızca bu paneldeki ayarları sıfırlar; tarama verilerine dokunmaz.

Sol alttaki araç menüsünde Güncelleme Merkezi, Microsoft Defender, UAC Ayarları, Ayarlar, Geçmiş ve Hakkında kartları kendi renkli simge kutucuklarıyla gösterilir.

## Güvenlik ve davranış

- WinGet taramaları salt okunurdur. Bir sorgu başarısız olduğunda paket kurulu değil sayılmaz; durum **belirsiz** kalır.
- Kurulum, güncelleme, kaldırma ve önbelleğe indirme yalnızca işlem planındaki **İşlemi başlat** düğmesiyle başlar. Ayrı bir yerel onay penceresi açılmaz. Windows yönetici izni gerektirirse UAC istenir.
- WinGet kaynak anlaşmaları otomatik kabul edilmez. Anlaşma gerektiren bir işlem başarısız olduğunda kuyruk penceresinde **Anlaşmaları kabul et ve yeniden dene** düğmesi görünür; seçildiğinde işlem `--accept-source-agreements` ile yeniden denenir.
- Kurulu paket simgeleri Windows `AppsFolder` kabuk listesinden 128×128 yerel PNG olarak çıkarılır; ağ isteği veya betik çalıştırılmaz. Simge bulunamazsa gömülü marka logosu, yoksa jenerik simge/baş harf kullanılır.
- İşlem başarısız olursa veya sonuç doğrulanamazsa kuyruk durur; önceki değişiklikler geri alınmaz.
- Katalogdaki PowerShell betikleri otomatik çalıştırılmaz. **Çalıştır** ek onay penceresi göstermez; sonucu PowerShell penceresinde takip et.
- WinGetHub yürütme ilkesini değiştirmez. Üçüncü taraf betikleri ve ek indirmeleri değerlendirmek kullanıcıya aittir.
- Katalog dışı güncellemeler Güncelleme Merkezi'nde **Katalog dışı** etiketiyle listelenir. Kurulu sürümü bilinen ve kaynağı `winget` veya `msstore` olan paketler seçilip güncellenebilir; Rust kimliği ve kaynağı doğrular, WinGet argümanlarını kendisi üretir. App Installer katalog içi bir paket olarak aynı akışı kullanır.

> [!IMPORTANT]
> Onayladığın kurulum, güncelleme ve kaldırma işlemleri bilgisayarında değişiklik yapar. İnternet betikleri ek kod indirebilir ve kalıcı değişiklik yapabilir.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| Ctrl + F | Aramaya geç |
| Ctrl + , | Ayarları aç |
| F5 | Bir saatlik tarama önbelleğini atlayarak yeniden tara |
| F1 | Kısayolları göster |
| Esc | Açık paneli kapat |

## Proje ve geliştirme

WinGetHub **Rust**, **Tauri 2** ve **TypeScript** (Vite) ile geliştiriliyor. Kaynak kodu [rust-app](rust-app) altındadır.

```powershell
cd rust-app
npm ci
npm run build
npm test
cargo test --locked --manifest-path core/Cargo.toml
```

Windows derlemesi için:

```powershell
npm run tauri -- build --no-bundle
```

Sürüm numarası yalnızca `rust-app/package.json` içinde tutulur. `rust-app` klasöründe `npm run version:sync` türetilmiş dosyaları ve `src/generated/version.ts` dosyasını günceller; `npm run version:bump patch` sürümü artırır. `v*` etiketi push edildiğinde `.github/workflows/release.yml` Windows derlemesini, ZIP arşivini, `SHA256SUMS.txt` dosyasını ve GitHub Release'i otomatik yayınlar.

Kalite kapıları: `npm run lint` (TypeScript strict + kullanılmayan değişken/parametre denetimi), `npm test`, `npm run build`, `cargo fmt -- --check`, `cargo clippy --all-targets -- -D warnings`, `windows-latest` / `windows-2022` Windows matrisi ve Dependabot (GitHub Actions, npm, Cargo) ile `.github/workflows/rust-preview.yml` üzerinde çalışır.

## Lisans

WinGetHub kaynak kodu [MIT Lisansı](LICENSE) altında yayınlanır. Katkı rehberi [CONTRIBUTING.md](CONTRIBUTING.md), güvenlik politikası [SECURITY.md](SECURITY.md) dosyasındadır. Uygulamada gösterilen üçüncü taraf adları ve marka logoları ilgili sahiplerinin ticari markalarıdır; kimlik amacıyla kullanılır.

[Derleme ve testler](rust-app/README.md) · [Geçiş envanteri](rust-app/MIGRATION.md) · [Geri bildirim](https://github.com/byGOG/WinGetHub/issues) · [GitHub Actions derlemeleri](https://github.com/byGOG/WinGetHub/actions/workflows/rust-preview.yml)

Geliştirici [byGOG](https://github.com/byGOG)
