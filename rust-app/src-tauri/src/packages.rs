use std::sync::atomic::{AtomicU8, Ordering::SeqCst};
use wingethub_core::{
    execution::{execute_with_acceptance, Outcome},
    ExternalPackage, Operation,
};

const IDLE: u8 = 0;
const ACTIVE: u8 = 1;
const STOP: u8 = 2;
static STATE: AtomicU8 = AtomicU8::new(IDLE);

pub(crate) struct QueueGuard;
impl Drop for QueueGuard {
    fn drop(&mut self) {
        STATE.store(IDLE, SeqCst);
    }
}

#[tauri::command]
pub fn stop_packages() {
    let _ = STATE.compare_exchange(ACTIVE, STOP, SeqCst, SeqCst);
}

#[tauri::command]
pub async fn execute_packages(
    names: Vec<String>,
    external: Vec<ExternalPackage>,
    operation: Operation,
    accept_source: bool,
    progress: tauri::ipc::Channel<usize>,
    output: tauri::ipc::Channel<String>,
) -> Result<Vec<Outcome>, String> {
    let guard = acquire()?;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        execute_with_acceptance(
            &names,
            &external,
            operation,
            accept_source,
            |_| true,
            |index| STATE.load(SeqCst) == ACTIVE && progress.send(index).is_ok(),
            |chunk| {
                let _ = output.send(chunk);
            },
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

pub(crate) fn acquire() -> Result<QueueGuard, String> {
    STATE
        .compare_exchange(IDLE, ACTIVE, SeqCst, SeqCst)
        .map_err(|_| "Başka bir işlem devam ediyor.".to_string())?;
    Ok(QueueGuard)
}
