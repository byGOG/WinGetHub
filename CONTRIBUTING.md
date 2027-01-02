# Katkı Rehberi

WinGetHub'a katkı sağladığın için teşekkürler. Arayüz ve kullanıcı belgeleri Türkçedir; kod, test ve commit mesajlarında açık ve kısa bir dil kullan.

## Geliştirme ortamı

Gereksinimler: Windows 10/11 (x64), Node.js 22+, Rust stable (MSVC), WebView2 Runtime ve WinGet.

```powershell
cd rust-app
npm ci
npm run tauri -- dev
```

Yeni çalışmaları güncel `main` dalından ayrı bir dalda hazırla ve PR ile gönder. Kaynaklar `rust-app` altındadır: çekirdek `core`, Tauri komutları `src-tauri`, arayüz `src`, içerik `catalog.json` ve `assets` altındadır.

## Kalite kapıları

PR göndermeden önce `rust-app` klasöründe:

```powershell
npm run version:check
npm run lint
npm test
npm run build
cargo fmt --manifest-path core/Cargo.toml -- --check
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --locked --manifest-path core/Cargo.toml --all-targets -- -D warnings
cargo clippy --locked --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path core/Cargo.toml
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Üç pencereli tarayıcı testi `python tests/ui-smoke.py` ile çalıştırılabilir; Chrome gerekir. Tauri clippy ve testleri Windows'ta çalıştırılmalıdır. GitHub Actions bu kapıları `windows-latest` ve `windows-2022` matrisiyle doğrular.

## Geliştirme kuralları

- WinGet taramaları salt okunurdur. Geliştirme ve test sırasında gerçek paket işlemleri veya katalog betikleri başlatma; testler örnek WinGet yanıtları ve fixture verileriyle çalışır.
- Kurulum, güncelleme, kaldırma ve indirme yalnızca açık işlem planı onayıyla başlar. WinGet komut argümanlarını Rust doğrular ve üretir; ön yüz serbest EXE, URL, kaynak veya argüman gönderemez.
- Sorgu hatası paketin kurulu olmadığını göstermez; durumu belirsiz bırak. Kurulu sürümü bilinmeyen güncellemeleri kesin güncelleme sayma.
- Türkçe arayüzü, gömülü katalog ve marka logolarını, sabit araç menüsünü ve açılış taramasını koru. Yeni kullanıcı metinleri Türkçe olmalıdır.
- Her davranış değişikliği için regresyon testi ekle. Yeni hata durumları sessizce yutulmamalı; gerekli yedek davranışı koru.
- Katalog değişikliklerinde `tools/Test-CatalogHealth.ps1` denetimini ve ilgili testleri çalıştır.

## Sürüm ve sürüm notları

Sürümün tek kaynağı `rust-app/package.json` dosyasıdır. `npm run version:bump patch|minor|major` sürümü artırır ve türetilmiş dosyaları günceller; `npm run version:sync` ile eşitlenir, `npm run version:check` ile doğrulanır. `src/generated/version.ts`, README sürüm satırları ve lock dosyaları elle değiştirilmemelidir.

Her sürümde [rust-app/MIGRATION.md](rust-app/MIGRATION.md) envanteri ve sürüm geçmişi güncellenmelidir. `v*` etiketleri birleştirme sonrasında bakımcı tarafından push edilir ve Release iş akışını başlatır.

## Lisans ve güvenlik

Katkılar MIT lisansı altında kabul edilir; ayrıntılar için [LICENSE](LICENSE) dosyasına bak. Uygulamadaki üçüncü taraf adları ve marka logoları ilgili sahiplerinin ticari markalarıdır.

Güvenlik açıklarını public issue olarak açma; [SECURITY.md](SECURITY.md) dosyasındaki özel bildirim kanalını kullan.
