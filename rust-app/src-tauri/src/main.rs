#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod icons;
mod packages;
mod scripts;
use tauri_plugin_opener::OpenerExt;
use wingethub_core::inventory::{self, Inventory, SystemShortcut};
use wingethub_core::{Catalog, ExternalPackage, Operation, Plan, ReadOperation, ReadResult};

#[tauri::command]
fn catalog() -> Result<Catalog, String> {
    Catalog::bundled()
}

#[tauri::command]
fn plan_packages(
    names: Vec<String>,
    external: Vec<ExternalPackage>,
    operation: Operation,
    accept_source: bool,
) -> Result<Vec<Plan>, String> {
    Catalog::bundled()?.plan_requests(
        &names,
        &external,
        operation,
        &wingethub_core::download_directory(),
        accept_source,
    )
}

#[tauri::command]
async fn read_winget(operation: ReadOperation) -> Result<ReadResult, String> {
    tauri::async_runtime::spawn_blocking(move || wingethub_core::read_winget(operation))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_website(app: tauri::AppHandle, name: String) -> Result<(), String> {
    let catalog = Catalog::bundled()?;
    let url = catalog.website(&name)?;
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn open_releases_page(app: tauri::AppHandle) -> Result<(), String> {
    app.opener()
        .open_url(
            "https://github.com/byGOG/WinGetHub/releases/latest",
            None::<&str>,
        )
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn export_history_log(text: String) -> Result<String, String> {
    if text.len() > 256 * 1024 {
        return Err("Log 256 KB sınırını aşıyor.".into());
    }
    let base = std::env::var_os("LOCALAPPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    let dir = base.join("WinGetHub").join("logs");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Log klasörü oluşturulamadı: {e}"))?;
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let path = dir.join(format!("wingethub-log-{stamp}.txt"));
    std::fs::write(&path, text).map_err(|e| format!("Log yazılamadı: {e}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
async fn scan_system() -> Result<Inventory, String> {
    tauri::async_runtime::spawn_blocking(inventory::scan)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn check_package(name: String) -> Result<Option<inventory::Package>, String> {
    tauri::async_runtime::spawn_blocking(move || inventory::check_package(&name))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn package_details(name: String) -> Result<ReadResult, String> {
    tauri::async_runtime::spawn_blocking(move || inventory::package_details(&name))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn installed_icons(
    requests: Vec<icons::IconRequest>,
) -> Result<Vec<icons::InstalledIcon>, String> {
    tauri::async_runtime::spawn_blocking(move || icons::resolve(requests))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn launch_application(app: tauri::AppHandle, name: String) -> Result<(), String> {
    let path = inventory::launch_target(&name)?;
    app.opener()
        .open_path(path.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn open_system_tool(app: tauri::AppHandle, target: SystemShortcut) -> Result<(), String> {
    match target {
        SystemShortcut::Activation => app
            .opener()
            .open_url("ms-settings:activation", None::<&str>),
        SystemShortcut::Defender => app.opener().open_url("windowsdefender:", None::<&str>),
        SystemShortcut::WinGet => app.opener().open_url(
            "https://learn.microsoft.com/windows/package-manager/winget/",
            None::<&str>,
        ),
        target => {
            let path = inventory::shortcut_target(target)?;
            app.opener()
                .open_path(path.to_string_lossy().into_owned(), None::<&str>)
        }
    }
    .map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            catalog,
            plan_packages,
            packages::execute_packages,
            packages::stop_packages,
            scripts::preview_script,
            scripts::run_reviewed_script,
            scripts::run_catalog_script,
            read_winget,
            open_website,
            open_releases_page,
            export_history_log,
            scan_system,
            check_package,
            package_details,
            installed_icons,
            launch_application,
            open_system_tool
        ])
        .run(tauri::generate_context!())
        .expect("WinGetHub başlatılamadı");
}
