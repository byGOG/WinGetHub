use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{sync::Mutex, time::{Duration, Instant}};
use wingethub_core::scripts::{review, source, LIMIT};

#[derive(Serialize, Clone)]
pub struct Preview {
    name: String,
    origin: String,
    destination: String,
    digest: String,
    text: String,
}

static PENDING: Mutex<Option<(Instant, Preview)>> = Mutex::new(None);

#[tauri::command]
pub async fn preview_script(name: String) -> Result<Preview, String> {
    let origin = source(&name)?;
    let guard = crate::packages::acquire()?;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        *PENDING.lock().map_err(|_| "Önizleme kilitli.")? = None;
        let preview = download(name, origin)?;
        *PENDING.lock().map_err(|_| "Önizleme kilitli.")? = Some((Instant::now(), preview.clone()));
        Ok(preview)
    }).await.map_err(|e| e.to_string())?
}

#[cfg(windows)]
fn system_dir() -> Result<std::path::PathBuf, String> {
    use std::os::windows::ffi::OsStringExt;
    #[link(name="kernel32")]
    extern "system" { fn GetSystemDirectoryW(path: *mut u16, len: u32) -> u32; }
    let mut buf = [0u16; 32768];
    let len = unsafe { GetSystemDirectoryW(buf.as_mut_ptr(), buf.len() as u32) } as usize;
    if len == 0 || len >= buf.len() { return Err("Windows klasörü bulunamadı.".into()); }
    Ok(std::ffi::OsString::from_wide(&buf[..len]).into())
}

#[cfg(windows)]
fn download(name: String, origin: &str) -> Result<Preview, String> {
    use std::os::windows::process::CommandExt;
    let dir = tempfile::tempdir().map_err(|e| e.to_string())?;
    let path = dir.path().join("preview.txt");
    let result = std::process::Command::new(system_dir()?.join("curl.exe"))
        .args(["--disable", "--silent", "--show-error", "--fail", "--location",
            "--max-redirs", "5", "--proto", "=https", "--proto-redir", "=https",
            "--connect-timeout", "10", "--max-time", "40", "--max-filesize", "4194304",
            "--write-out", "%{url_effective}", "--output"])
        .arg(&path).arg(origin).creation_flags(0x08000000)
        .output().map_err(|e| format!("Windows curl başlatılamadı. {e}"))?;
    if !result.status.success() {
        return Err(format!("Betik indirilemedi. {}", String::from_utf8_lossy(&result.stderr)));
    }
    let destination = String::from_utf8(result.stdout).map_err(|_| "Geçersiz adres.")?;
    if path.metadata().map_err(|e| e.to_string())?.len() > LIMIT as u64 {
        return Err("Betik 4 MB sınırını aşıyor.".into());
    }
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    review(&bytes, &destination)?;
    let digest = Sha256::digest(&bytes).iter().map(|b| format!("{b:02x}")).collect::<String>();
    let text = String::from_utf8(bytes).map_err(|_| "UTF-8 betik bekleniyor.")?;
    Ok(Preview { name, origin: origin.into(), destination, digest, text })
}

#[tauri::command]
pub async fn run_script(window: tauri::WebviewWindow, name: String, digest: String) -> Result<bool, String> {
    let guard = crate::packages::acquire()?;
    let preview = PENDING.lock().map_err(|_| "Önizleme kilitli.")?.take()
        .filter(|(time,p)| time.elapsed() < Duration::from_secs(600) && p.name == name && p.digest == digest)
        .ok_or("Betik önizlemesini yenileyin.")?.1;
    tauri::async_runtime::spawn_blocking(move || launch(window, preview, guard))
        .await.map_err(|e| e.to_string())?
}

#[cfg(windows)]
fn launch(window: tauri::WebviewWindow, p: Preview, guard: crate::packages::QueueGuard) -> Result<bool, String> {
    use std::os::windows::{fs::OpenOptionsExt, process::CommandExt};
    use std::fs::{self, OpenOptions};
    #[link(name="user32")]
    extern "system" {
        fn MessageBoxW(owner: isize, text: *const u16, caption: *const u16, flags: u32) -> i32;
    }
    let handle = window.hwnd().map_err(|e| e.to_string())?;
    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<_>>();
    let title = wide("WinGetHub · PowerShell onayı");
    let warning = wide(&format!("{}\n\nKaynak: {}\nSHA-256: {}\n\nBu internet betiği dosyalarınızı ve sistem ayarlarınızı değiştirebilir, ek kod indirebilir. Yalnızca kaynağa güveniyorsanız onaylayın.\n\nPowerShell'de çalıştırılsın mı?", p.name,p.origin,p.digest));
    if unsafe { MessageBoxW(handle.0 as isize,warning.as_ptr(),title.as_ptr(),0x134) } != 6 {
        return Ok(false);
    }
    let dir = tempfile::tempdir().map_err(|e| e.to_string())?;
    let path = dir.path().join("WinGetHub.ps1");
    fs::write(&path,p.text.as_bytes()).map_err(|e| e.to_string())?;
    // Preserve Windows Internet-zone policy. Fail closed if the volume cannot store it.
    fs::write(dir.path().join("WinGetHub.ps1:Zone.Identifier"),b"[ZoneTransfer]\r\nZoneId=3\r\n")
        .map_err(|e| format!("İnternet bölgesi işaretlenemedi. {e}"))?;
    let lock = OpenOptions::new().read(true).share_mode(1).open(&path).map_err(|e| e.to_string())?;
    if fs::read(&path).map_err(|e| e.to_string())? != p.text.as_bytes() {
        return Err("Önizlenen betik değişti.".into());
    }
    let mut child = std::process::Command::new(system_dir()?.join(r"WindowsPowerShell\v1.0\powershell.exe"))
        .args(["-NoLogo","-NoProfile","-NoExit","-File"]).arg(&path)
        .current_dir(dir.path()).creation_flags(0x10)
        .spawn().map_err(|e| format!("PowerShell başlatılamadı. {e}"))?;
    std::thread::spawn(move || {
        let _ = child.wait();
        drop(lock);
        drop(dir);
        drop(guard);
    });
    Ok(true)
}

#[cfg(not(windows))]
fn download(_: String, _: &str) -> Result<Preview,String> { Err("Windows gerekli.".into()) }
#[cfg(not(windows))]
fn launch(_: tauri::WebviewWindow, _: Preview, _: crate::packages::QueueGuard) -> Result<bool,String> {
    Err("Windows gerekli.".into())
}
