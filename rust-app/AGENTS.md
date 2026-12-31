# WinGetHub Rust geçişi

Bu dizindeki çalışmalar için önce MIGRATION.md envanterini, ilgili PR'ları ve dalın güncel durumunu kontrol et. Tamamlanan işleri envantere işle.

- WinGetHub kaynakları main dalında rust-app altındadır. Yeni çalışmaları ayrı bir dalda hazırlayıp PR ile incele. Kullanıcı açıkça istemedikçe eski PowerShell/WPF sürümünü değiştirme.
- WinGet taramaları salt okunur olmalı. v0.3.0 ile uygulamada kurulum, kaldırma ve yükseltme yalnızca açık işlem planı onayıyla yapılır. Geliştirme ve test sırasında gerçek paket işlemleri veya katalog betikleri çalıştırma.
- WinGet sorgu hatası kurulu olmadığını göstermez. Bu durumda belirsiz durumunu koru. Sürümü bilinmeyen güncellemeleri ayrı göster.
- Türkçe arayüzü, gömülü katalog ve logoları, sabit araç menüsünü ve açılış taramasını koru.
- Değişiklikle ilgili regresyon testi ekle. Ön yüz için npm test ve npm run build, çekirdek için cargo test --locked --manifest-path core/Cargo.toml kullan. İki boyutlu tarayıcı testi ve Windows derlemesini GitHub Actions üzerinden kontrol et.
- Teslimde hangi kontrollerin örnek verilerle yapıldığını ve canlı doğrulama eksiklerini belirt. ZIP bağlantısı veriyorsan dalın son commit kimliği ile eşleştiğini doğrula.
