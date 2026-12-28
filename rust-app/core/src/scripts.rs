// Catalog commands are legacy display data only. Never evaluate them or accept a URL from IPC.
use crate::Catalog;
use url::Url;

const SOURCES: &[(&str, &str)] = &[
    ("Office Tool Plus", "https://officetool.plus"),
    ("CTT WinUtil", "https://christitus.com/win"),
    ("Winhance", "https://get.winhance.net"),
    ("Apple Mobile Drivers Installer", "https://raw.githubusercontent.com/NelloKudo/Apple-Mobile-Drivers-Installer/main/AppleDrivInstaller.ps1"),
    ("Win11Debloat", "https://debloat.raphi.re/"),
    ("Bibata Modern Ice Cursor", "https://bygog.github.io/Bibata-Cursor-Installer/install.ps1"),
    ("Winfetch", "https://raw.githubusercontent.com/lptstr/winfetch/master/winfetch.ps1"),
    ("WinScript", "https://winscript.cc/irm"),
    ("Microsoft Activation Scripts", "https://get.activated.win"),
    ("Windows Desktop Icons Installer", "https://bygog.github.io/Windows-Desktop-Icons-Installer/install.ps1"),
];

pub fn source(name: &str) -> Result<&'static str, String> {
    let catalog = Catalog::bundled()?;
    if catalog.applications.iter().any(|app| {
        app.name == name && app.action.as_deref() == Some("PowerShell")
    }) {
        if let Some((_, url)) = SOURCES.iter().find(|(label, _)| *label == name) {
            return Ok(url);
        }
    }
    Err("Bu betik izin listesinde yok.".into())
}

pub const LIMIT: usize = 4 * 1024 * 1024;

pub fn review(bytes: &[u8], destination: &str) -> Result<(), String> {
    let url = Url::parse(destination).map_err(|_| "Geçersiz indirme adresi.")?;
    if url.scheme() != "https" || url.host_str().is_none() || !url.username().is_empty()
        || url.password().is_some() || destination.chars().any(char::is_control)
    {
        return Err("Güvenli bir HTTPS kaynağı gerekli.".into());
    }
    if bytes.len() > LIMIT {
        return Err("Betik 4 MB sınırını aşıyor.".into());
    }
    let text = std::str::from_utf8(bytes).map_err(|_| "UTF-8 betik bekleniyor.")?;
    let body = text.trim_start_matches('\u{feff}').trim();
    if body.is_empty() || body.starts_with('<') || text.contains('\0')
        || text.contains(['\u{202a}', '\u{202b}', '\u{202d}', '\u{202e}', '\u{2066}', '\u{2067}', '\u{2068}'])
    {
        return Err("Boş, geçersiz veya okunamayan betik içeriği.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_registered_catalog_scripts() {
        let catalog = Catalog::bundled().unwrap();
        let mut count = 0;
        for app in catalog.applications {
            if app.action.as_deref() == Some("PowerShell") {
                let url = source(&app.name).unwrap();
                assert!(app.command.as_deref().unwrap().contains(url));
                count += 1;
            }
        }
        assert_eq!(count, SOURCES.len());
        for other in ["Google Chrome", "Winfetch; dir", "https://example.org", ""] {
            assert!(source(other).is_err());
        }
    }

    #[test]
    fn rejects_bad_downloads_without_executing_anything() {
        let url = "https://example.org/test.ps1";
        assert!(review(b"# preview", url).is_ok());
        for bytes in [b"".as_slice(), b" <html>", b"abc\0", b"\xff", b"\xef\xbb\xbf<!DOCTYPE html>"] {
            assert!(review(bytes, url).is_err());
        }
        assert!(review(&vec![b'a'; LIMIT + 1], url).is_err());
        assert!(review(b"test", "http://example.org").is_err());
        assert!(review(b"test", "https://example.org@untrusted.test").is_err());
    }
}
