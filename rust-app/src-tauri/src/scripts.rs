use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    sync::Mutex,
    time::{Duration, Instant},
};
use wingethub_core::scripts::{command, command_arguments, review, source, LIMIT};

#[derive(Serialize, Clone)]
pub struct Preview {
    name: String,
    origin: String,
    destination: String,
    digest: String,
    text: String,
    policy: Option<String>,
    scope: Option<String>,
}

static PENDING: Mutex<Option<(Instant, Preview)>> = Mutex::new(None);

#[tauri::command]
pub async fn preview_script(name: String) -> Result<Preview, String> {
    let origin = source(&name)?;
    let guard = crate::packages::acquire()?;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        *PENDING.lock().map_err(|_| "Önizleme kilitli.")? = None;
        let (policy, scope) = policy_report();
        let mut preview = download(name, origin, policy)?;
        preview.scope = scope;
        *PENDING.lock().map_err(|_| "Önizleme kilitli.")? = Some((Instant::now(), preview.clone()));
        Ok(preview)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(windows)]
fn system_dir() -> Result<std::path::PathBuf, String> {
    use std::os::windows::ffi::OsStringExt;
    #[link(name = "kernel32")]
    extern "system" {
        fn GetSystemDirectoryW(path: *mut u16, len: u32) -> u32;
    }
    let mut buf = [0u16; 32768];
    let len = unsafe { GetSystemDirectoryW(buf.as_mut_ptr(), buf.len() as u32) } as usize;
    if len == 0 || len >= buf.len() {
        return Err("Windows klasörü bulunamadı.".into());
    }
    Ok(std::ffi::OsString::from_wide(&buf[..len]).into())
}

#[cfg(windows)]
fn download(name: String, origin: &str, policy: Option<String>) -> Result<Preview, String> {
    use std::os::windows::process::CommandExt;
    let dir = tempfile::tempdir().map_err(|e| e.to_string())?;
    let path = dir.path().join("preview.txt");
    let result = std::process::Command::new(system_dir()?.join("curl.exe"))
        .args([
            "--disable",
            "--silent",
            "--show-error",
            "--fail",
            "--location",
            "--max-redirs",
            "5",
            "--proto",
            "=https",
            "--proto-redir",
            "=https",
            "--connect-timeout",
            "10",
            "--max-time",
            "40",
            "--max-filesize",
            "4194304",
            "--write-out",
            "%{url_effective}",
            "--output",
        ])
        .arg(&path)
        .arg(origin)
        .creation_flags(0x08000000)
        .output()
        .map_err(|e| format!("Windows curl başlatılamadı. {e}"))?;
    if !result.status.success() {
        return Err(format!(
            "Betik indirilemedi. {}",
            String::from_utf8_lossy(&result.stderr)
        ));
    }
    let destination = String::from_utf8(result.stdout).map_err(|_| "Geçersiz adres.")?;
    if path.metadata().map_err(|e| e.to_string())?.len() > LIMIT as u64 {
        return Err("Betik 4 MB sınırını aşıyor.".into());
    }
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    review(&bytes, &destination)?;
    let digest = Sha256::digest(&bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    let text = String::from_utf8(bytes).map_err(|_| "UTF-8 betik bekleniyor.")?;
    Ok(Preview {
        name,
        origin: origin.into(),
        destination,
        digest,
        text,
        policy,
        scope: None,
    })
}

#[tauri::command]
pub async fn run_reviewed_script(
    window: tauri::WebviewWindow,
    name: String,
    digest: String,
    keep_open: bool,
    elevated: bool,
) -> Result<bool, String> {
    let guard = crate::packages::acquire()?;
    let preview = PENDING
        .lock()
        .map_err(|_| "Önizleme kilitli.")?
        .take()
        .filter(|(time, p)| {
            time.elapsed() < Duration::from_secs(600) && p.name == name && p.digest == digest
        })
        .ok_or("Betik önizlemesini yenileyin.")?
        .1;
    tauri::async_runtime::spawn_blocking(move || {
        launch(window, preview, guard, keep_open, elevated)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn run_catalog_script(
    window: tauri::WebviewWindow,
    name: String,
    elevated: bool,
) -> Result<bool, String> {
    let params = command_arguments(&command(&name)?, true)?;
    let guard = crate::packages::acquire()?;
    tauri::async_runtime::spawn_blocking(move || launch_command(window, params, guard, elevated))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(windows)]
fn launch_command(
    window: tauri::WebviewWindow,
    params: String,
    _guard: crate::packages::QueueGuard,
    elevated: bool,
) -> Result<bool, String> {
    let handle = window.hwnd().map_err(|e| e.to_string())?;
    let Some(process) = start_powershell_args(handle.0 as isize, &params, elevated)? else {
        return Ok(false);
    };
    wait_result(process, true)
}

#[cfg(not(windows))]
fn launch_command(
    _: tauri::WebviewWindow,
    _: String,
    _: crate::packages::QueueGuard,
    _: bool,
) -> Result<bool, String> {
    Err("Windows gerekli.".into())
}

#[cfg(windows)]
fn launch(
    window: tauri::WebviewWindow,
    p: Preview,
    _guard: crate::packages::QueueGuard,
    keep_open: bool,
    elevated: bool,
) -> Result<bool, String> {
    use std::fs::{self, OpenOptions};
    use std::os::windows::fs::OpenOptionsExt;
    let handle = window.hwnd().map_err(|e| e.to_string())?;
    let dir = tempfile::tempdir().map_err(|e| e.to_string())?;
    // Prevent a directory swap while the PowerShell window is open.
    let _dir_lock = OpenOptions::new()
        .read(true)
        .share_mode(3)
        .custom_flags(0x02000000)
        .open(dir.path())
        .map_err(|e| e.to_string())?;
    let path = dir.path().join("WinGetHub.ps1");
    let encoded = wingethub_core::scripts::powershell_bytes(&p.text);
    fs::write(&path, &encoded).map_err(|e| e.to_string())?;
    // Preserve Windows Internet-zone policy. Fail closed if the volume cannot store it.
    fs::write(
        dir.path().join("WinGetHub.ps1:Zone.Identifier"),
        b"[ZoneTransfer]\r\nZoneId=3\r\n",
    )
    .map_err(|e| format!("İnternet bölgesi işaretlenemedi. {e}"))?;
    let _lock = OpenOptions::new()
        .read(true)
        .share_mode(1)
        .open(&path)
        .map_err(|e| e.to_string())?;
    if fs::read(&path).map_err(|e| e.to_string())? != encoded {
        return Err("Önizlenen betik değişti.".into());
    }
    let Some(process) = start_powershell(handle.0 as isize, &path, keep_open, elevated)? else {
        return Ok(false);
    };
    // Stay on the blocking pool. Keep the verified file locked until the process exits.
    wait_result(process, keep_open)
}

#[cfg(windows)]
fn wait_result(
    process: std::os::windows::io::OwnedHandle,
    keep_open: bool,
) -> Result<bool, String> {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject};
    let mut code = 0u32;
    if unsafe { WaitForSingleObject(process.as_raw_handle(), u32::MAX) } != 0
        || unsafe { GetExitCodeProcess(process.as_raw_handle(), &mut code) } == 0
    {
        return Err("PowerShell işlem sonucu alınamadı.".into());
    }
    // With an interactive session the exit code describes the window, not the script.
    if keep_open && (code == 0 || code == 0xc000013a) {
        return Ok(true);
    }
    if code != 0 {
        return Err(format!("PowerShell çıkış kodu {code}. Yürütme ilkesi, imza koşulları veya betik hatası işlemi engellemiş olabilir."));
    }
    Ok(true)
}

#[cfg(not(windows))]
fn download(_: String, _: &str, _: Option<String>) -> Result<Preview, String> {
    Err("Windows gerekli.".into())
}
#[cfg(not(windows))]
fn launch(
    _: tauri::WebviewWindow,
    _: Preview,
    _: crate::packages::QueueGuard,
    _: bool,
    _: bool,
) -> Result<bool, String> {
    Err("Windows gerekli.".into())
}

#[cfg(windows)]
fn powershell() -> Result<std::path::PathBuf, String> {
    Ok(system_dir()?.join(r"WindowsPowerShell\v1.0\powershell.exe"))
}

#[cfg(windows)]
fn policy_report() -> (Option<String>, Option<String>) {
    read_policy().unwrap_or_default()
}

#[cfg(not(windows))]
fn policy_report() -> (Option<String>, Option<String>) {
    (None, None)
}

#[cfg(windows)]
fn read_policy() -> Option<(Option<String>, Option<String>)> {
    use std::os::windows::process::CommandExt;
    let result = std::process::Command::new(powershell().ok()?)
        .args(["-NoLogo","-NoProfile","-NonInteractive","-Command","Get-ExecutionPolicy; Get-ExecutionPolicy -List | Where-Object { $_.ExecutionPolicy -ne 'Undefined' } | Select-Object -First 1 -ExpandProperty Scope"])
        .current_dir(system_dir().ok()?)
        .creation_flags(0x08000000)
        .output().ok()?;
    if !result.status.success() {
        return None;
    }
    let mut lines = std::str::from_utf8(&result.stdout)
        .ok()?
        .lines()
        .map(str::trim);
    let value = lines.next()?;
    let scope = lines.next().map(String::from);
    match value {
        "Restricted" | "AllSigned" | "RemoteSigned" | "Unrestricted" | "Bypass" | "Undefined" => {
            Some((Some(value.into()), scope))
        }
        _ => None,
    }
}

// Only the system PowerShell executable can be elevated. Command text comes from bundled catalog data.
#[cfg(windows)]
fn start_powershell(
    owner: isize,
    path: &std::path::Path,
    keep_open: bool,
    elevated: bool,
) -> Result<Option<std::os::windows::io::OwnedHandle>, String> {
    let file = path.to_str().ok_or("Geçici dosya yolu geçersiz.")?;
    if !path.is_absolute() {
        return Err("Geçersiz dosya yolu.".into());
    }
    let params = wingethub_core::scripts::file_arguments(file, keep_open)?;
    start_powershell_args(owner, &params, elevated)
}

#[cfg(windows)]
fn start_powershell_args(
    owner: isize,
    params: &str,
    elevated: bool,
) -> Result<Option<std::os::windows::io::OwnedHandle>, String> {
    use std::os::windows::{
        ffi::OsStrExt,
        io::{FromRawHandle, OwnedHandle},
    };
    use windows_sys::Win32::{
        Foundation::ERROR_CANCELLED,
        System::Com::{CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED},
        UI::Shell::{
            ShellExecuteExW, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW,
        },
    };

    let wide = |s: &std::ffi::OsStr| s.encode_wide().chain(Some(0)).collect::<Vec<_>>();
    let verb = wide(std::ffi::OsStr::new(wingethub_core::scripts::launch_verb(
        elevated,
    )));
    let exe = wide(powershell()?.as_os_str());
    let cwd = wide(system_dir()?.as_os_str());
    let args = wide(std::ffi::OsStr::new(params));
    // The buffers and owner window outlive the synchronous ShellExecuteExW call.
    let mut info: SHELLEXECUTEINFOW = unsafe { std::mem::zeroed() };
    info.cbSize = std::mem::size_of_val(&info) as u32;
    info.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC;
    info.hwnd = owner as _;
    info.lpVerb = verb.as_ptr();
    info.lpFile = exe.as_ptr();
    info.lpParameters = args.as_ptr();
    info.lpDirectory = cwd.as_ptr();
    info.nShow = 1;
    let init = unsafe { CoInitializeEx(std::ptr::null(), COINIT_APARTMENTTHREADED as u32) };
    if init < 0 {
        return Err("Windows onay penceresi hazırlanamadı.".into());
    }
    let ok = unsafe { ShellExecuteExW(&mut info) };
    let error = std::io::Error::last_os_error();
    unsafe { CoUninitialize() };
    if ok == 0 {
        if error.raw_os_error() == Some(ERROR_CANCELLED as i32) {
            return Ok(None);
        }
        return Err(format!("PowerShell başlatılamadı. {error}"));
    }
    if info.hProcess.is_null() {
        return Err("PowerShell süreci izlenemedi.".into());
    }
    Ok(Some(unsafe { OwnedHandle::from_raw_handle(info.hProcess) }))
}
