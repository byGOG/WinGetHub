<div align="center">
  <img src="https://raw.githubusercontent.com/byGOG/WinGetHub/rust-migration/rust-app/src-tauri/icons/icon.png" width="100" alt="WinGetHub">
  <h1>WinGetHub</h1>
  <p>Windows uygulamalarını bul, toplu kur ve güncel tut.</p>

**Windows 10 / 11 · x64 · Türkçe · 0.4.0 önizleme**

[Windows derlemeleri](https://github.com/byGOG/WinGetHub/actions?query=workflow%3AWinGetHub+branch%3Arust-migration+event%3Apush+is%3Asuccess) · [Kaynak kodu](https://github.com/byGOG/WinGetHub/tree/rust-migration/rust-app) · [Uygulama öner](https://github.com/byGOG/WinGetHub/issues/new?template=uygulama-onerisi.yml)

</div>

## Windows için indir

1. GitHub hesabınla oturum aç ve [WinGetHub derlemelerine](https://github.com/byGOG/WinGetHub/actions?query=workflow%3AWinGetHub+branch%3Arust-migration+event%3Apush+is%3Asuccess) git.
2. Yeşil onay işaretli en yeni çalıştırmayı aç. **Artifacts** bölümünden **WinGetHub-Windows** arşivini indir.
3. ZIP dosyasını bir klasöre çıkar ve **WinGetHub.exe** dosyasını aç. Yönetici olarak başlatman gerekmez.

Bu önizleme için WebView2 gerekir. Paket işlemleri için WinGet kullanılır. GitHub Actions arşivlerinin süresi dolabilir. İndirme görünmüyorsa [Windows derleme rehberini](https://github.com/byGOG/WinGetHub/blob/rust-migration/rust-app/README.md) kullanabilirsin.

## İlk kullanım

- **Keşfet** — 21 kategorideki 154 kaydı uygulama adına veya paket kimliğine göre ara. Liste ve kart görünümü arasında geçiş yap.
- **Kur** — Kurulu olmayan uygulamaları seç, listeyi gözden geçir ve işlemi onayla. **Önbelleğe indir** ile desteklenen yükleyicileri kurmadan saklayabilirsin.
- **Güncelle** — Güncelleme Merkezi'nde sunulan sürümleri incele. İstemediğin sürümleri gizleyebilirsin. Kurulu sürümü bilinmeyen paketler ayrı gösterilir.
- **Takip et** — İşlem penceresinde WinGet komutunu, ilerlemeyi ve çıkış kodunu izle. Bir uygulamayı kaldırmak için kartındaki çöp kutusunu kullan.

> [!IMPORTANT]
> Onayladığın kurulum, güncelleme ve kaldırma işlemleri bilgisayarında değişiklik yapar. Bir sorgu başarısız olduğunda uygulama durumu belirsiz kalır. Katalogdaki PowerShell betikleri otomatik çalıştırılmaz.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| Ctrl + F | Aramaya geç |
| F5 | Bir saatlik tarama önbelleğini atlayarak yeniden tara |
| F1 | Kısayolları göster |
| Esc | Açık paneli kapat |

## Proje

WinGetHub, **Rust**, **Tauri 2** ve **TypeScript** ile geliştiriliyor. WinGetHub'a geçerken görünüm ve gizli güncelleme tercihlerini yeniden ayarlaman gerekebilir.

[Derleme ve testler](https://github.com/byGOG/WinGetHub/blob/rust-migration/rust-app/README.md) · [Geçiş envanteri](https://github.com/byGOG/WinGetHub/blob/rust-migration/rust-app/MIGRATION.md) · [Geri bildirim](https://github.com/byGOG/WinGetHub/issues)

Eski PowerShell/WPF sürümü için [Tamga 1.x kullanım kılavuzu](https://github.com/byGOG/WinGetHub/blob/32d7367503dd784c1644f933210bd4fcd288d8a8/README.md) korunuyor.

Geliştirici [byGOG](https://github.com/byGOG)
