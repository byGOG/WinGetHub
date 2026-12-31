<div align="center">
  <img src="rust-app/src-tauri/icons/icon.png" width="100" alt="WinGetHub">
  <h1>WinGetHub</h1>
  <p>Windows uygulamalarını bul, toplu kur ve güncel tut.</p>

**Windows 10 / 11 · x64 · Türkçe · 0.6.12 önizleme**

[Windows derlemeleri](https://github.com/byGOG/WinGetHub/actions/workflows/rust-preview.yml?query=branch%3Amain+event%3Apush+is%3Asuccess) · [Kaynak kodu](rust-app) · [Uygulama öner](https://github.com/byGOG/WinGetHub/issues/new?template=uygulama-onerisi.yml)

</div>

## Windows için indir

1. GitHub hesabınla oturum aç ve [WinGetHub derlemelerine](https://github.com/byGOG/WinGetHub/actions/workflows/rust-preview.yml?query=branch%3Amain+event%3Apush+is%3Asuccess) git.
2. Yeşil onay işaretli en yeni çalıştırmayı aç. **Artifacts** bölümünden **WinGetHub-Windows** arşivini indir.
3. ZIP dosyasını bir klasöre çıkar ve **WinGetHub.exe** dosyasını aç. Yönetici olarak başlatman gerekmez.

Bu önizleme için WebView2 gerekir. Paket işlemleri için WinGet kullanılır. GitHub Actions arşivlerinin süresi dolabilir. İndirme görünmüyorsa [Windows derleme rehberini](rust-app/README.md) kullanabilirsin.

## Kişiselleştirme

**Ayarlar** bölümünü sol menüden veya **Ctrl + ,** ile aç. Beş tema ve altı vurgu renginden birini seç. Kart sıklığını, uygulama simgelerini, kart yazılarını, animasyonları ve terminal temasını değiştirebilirsin. Ayrıca arka plan ışımasını, araç kartlarının renkli veya sade görünümünü, açılışta otomatik taramayı ve katalog dışı güncellemelerin gösterimini yönetebilirsin. Hızlı işlemler bölümünden önbellek klasörünü açabilir, tarama önbelleğini temizleyebilir veya gizlenen güncellemeleri sıfırlayabilirsin. Görünüm hemen uygulanır. Açılış tercihleri bir sonraki başlatmada geçerli olur. **Varsayılana dön** yalnızca bu paneldeki ayarları sıfırlar.

## İlk kullanım

- **Keşfet** — 21 kategorideki 155 kaydı uygulama adına veya paket kimliğine göre ara. Liste ve kart görünümü arasında geçiş yap.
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

[Derleme ve testler](rust-app/README.md) · [Geçiş envanteri](rust-app/MIGRATION.md) · [Geri bildirim](https://github.com/byGOG/WinGetHub/issues)

Eski PowerShell/WPF sürümü için [Tamga 1.x kullanım kılavuzu](https://github.com/byGOG/WinGetHub/blob/32d7367503dd784c1644f933210bd4fcd288d8a8/README.md) korunuyor.

Geliştirici [byGOG](https://github.com/byGOG)

## PowerShell betikleri

**Betikler & Otomasyon** bölümünde **Çalıştır**, betiğin katalog komutunu (ör. `irm https://get.activated.win | iex`) ayrı bir Windows PowerShell penceresinde hemen başlatır. Uygulama ayrıntısındaki **Yönetici olarak çalıştır** aynı komutu yükseltilmiş yetkiyle çalıştırır ve Windows yönetici onayı ister. Microsoft Activation Scripts için ayrıca **Etkinleştirme ayarları** kısayolu vardır.

WinGetHub yürütme ilkesini değiştirmez. Windows veya ilke, betiğin çalışmasını engelleyebilir. İnternet betikleri ek kod indirebilir ve kalıcı değişiklik yapabilir. Sonucu PowerShell penceresinde takip et; pencere kapanana kadar başka bir betik veya paket işlemi başlatılamaz. **Çalıştır** ek bir onay penceresi göstermez.
