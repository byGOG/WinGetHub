use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

#[derive(Debug, Clone, Deserialize)]
pub struct IconRequest {
    pub key: String,
    pub name: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledIcon {
    pub key: String,
    pub name: String,
    pub data_url: String,
}

static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();

fn cache() -> &'static Mutex<HashMap<String, String>> {
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn resolve(requests: Vec<IconRequest>) -> Vec<InstalledIcon> {
    let mut results = Vec::new();
    let mut pending = Vec::new();
    {
        let cache = cache().lock().unwrap_or_else(|error| error.into_inner());
        for request in requests.into_iter().take(500) {
            if request.key.is_empty()
                || request.key.len() > 200
                || request.name.trim().is_empty()
                || request.name.len() > 300
            {
                continue;
            }
            if let Some(data) = cache.get(&request.key) {
                results.push(InstalledIcon {
                    key: request.key,
                    name: request.name,
                    data_url: data.clone(),
                });
            } else {
                pending.push(request);
            }
        }
    }
    if pending.is_empty() {
        return results;
    }
    #[cfg(windows)]
    {
        let found = extract_pending(&pending);
        if !found.is_empty() {
            let mut cache = cache().lock().unwrap_or_else(|error| error.into_inner());
            for request in pending {
                if let Some(data) = found.get(&request.key) {
                    cache.insert(request.key.clone(), data.clone());
                    results.push(InstalledIcon {
                        key: request.key,
                        name: request.name,
                        data_url: data.clone(),
                    });
                }
            }
        }
    }
    #[cfg(not(windows))]
    {
        let _ = pending;
    }
    results
}

fn normalize(value: &str) -> String {
    value
        .chars()
        .flat_map(char::to_lowercase)
        .filter(|c| c.is_alphanumeric())
        .collect()
}

fn candidates(name: &str) -> Vec<String> {
    let normalized = normalize(name);
    let mut result = vec![normalized.clone()];
    match normalized.as_str() {
        "mozillafirefox" => result.push("firefox".into()),
        "zenbrowser" => result.push("zen".into()),
        "appinstaller" => result.push(normalize("Uygulama Yükleyicisi")),
        _ => {}
    }
    result
}

fn match_display(candidates: &[String], displays: &[String]) -> Option<usize> {
    if let Some(index) = displays
        .iter()
        .position(|display| candidates.iter().any(|candidate| candidate == display))
    {
        return Some(index);
    }
    displays
        .iter()
        .enumerate()
        .filter(|(_, display)| {
            candidates
                .iter()
                .any(|candidate| candidate.len() >= 3 && display.starts_with(candidate))
        })
        .min_by_key(|(_, display)| display.len())
        .map(|(index, _)| index)
}

fn png(width: u32, height: u32, rgba: &[u8]) -> Vec<u8> {
    let mut raw = Vec::with_capacity(((width * 4) + 1) as usize * height as usize);
    for row in 0..height {
        raw.push(0);
        let start = row as usize * width as usize * 4;
        raw.extend_from_slice(&rgba[start..start + width as usize * 4]);
    }
    let mut output = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut header = Vec::with_capacity(13);
    header.extend_from_slice(&width.to_be_bytes());
    header.extend_from_slice(&height.to_be_bytes());
    header.extend_from_slice(&[8, 6, 0, 0, 0]);
    chunk(&mut output, b"IHDR", &header);
    let mut zlib = vec![0x78, 0x01];
    let mut offset = 0;
    while offset < raw.len() {
        let length = (raw.len() - offset).min(65_535);
        zlib.push(if offset + length >= raw.len() { 1 } else { 0 });
        zlib.extend_from_slice(&(length as u16).to_le_bytes());
        zlib.extend_from_slice(&(!(length as u16)).to_le_bytes());
        zlib.extend_from_slice(&raw[offset..offset + length]);
        offset += length;
    }
    if raw.is_empty() {
        zlib.extend_from_slice(&[1, 0, 0, 0xff, 0xff]);
    }
    zlib.extend_from_slice(&adler32(&raw).to_be_bytes());
    chunk(&mut output, b"IDAT", &zlib);
    chunk(&mut output, b"IEND", &[]);
    output
}

fn chunk(output: &mut Vec<u8>, kind: &[u8; 4], data: &[u8]) {
    output.extend_from_slice(&(data.len() as u32).to_be_bytes());
    let start = output.len();
    output.extend_from_slice(kind);
    output.extend_from_slice(data);
    let crc = crc32(&output[start..]);
    output.extend_from_slice(&crc.to_be_bytes());
}

fn crc32(bytes: &[u8]) -> u32 {
    let mut crc = 0xffff_ffffu32;
    for &byte in bytes {
        crc ^= byte as u32;
        for _ in 0..8 {
            crc = if crc & 1 != 0 {
                (crc >> 1) ^ 0xedb8_8320
            } else {
                crc >> 1
            };
        }
    }
    !crc
}

fn adler32(bytes: &[u8]) -> u32 {
    let mut a = 1u32;
    let mut b = 0u32;
    for &byte in bytes {
        a = (a + byte as u32) % 65_521;
        b = (b + a) % 65_521;
    }
    (b << 16) | a
}

fn base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut output = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let first = chunk[0] as u32;
        let second = chunk.get(1).copied().unwrap_or(0) as u32;
        let third = chunk.get(2).copied().unwrap_or(0) as u32;
        let value = (first << 16) | (second << 8) | third;
        output.push(TABLE[((value >> 18) & 63) as usize] as char);
        output.push(TABLE[((value >> 12) & 63) as usize] as char);
        output.push(if chunk.len() > 1 {
            TABLE[((value >> 6) & 63) as usize] as char
        } else {
            '='
        });
        output.push(if chunk.len() > 2 {
            TABLE[(value & 63) as usize] as char
        } else {
            '='
        });
    }
    output
}

#[cfg(any(windows, test))]
fn data_url(width: u32, height: u32, rgba: &[u8]) -> String {
    format!(
        "data:image/png;base64,{}",
        base64(&png(width, height, rgba))
    )
}

#[cfg(windows)]
mod windows {
    use super::{candidates, data_url, match_display, normalize, IconRequest};
    use std::collections::HashMap;
    use std::ffi::c_void;
    use std::mem::size_of;
    use std::ptr::null_mut;
    use windows_sys::core::GUID;
    use windows_sys::Win32::Foundation::SIZE;
    use windows_sys::Win32::Graphics::Gdi::{
        DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP, HGDIOBJ,
    };
    use windows_sys::Win32::System::Com::{
        CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED,
        COINIT_DISABLE_OLE1DDE,
    };
    use windows_sys::Win32::UI::Shell::{
        BHID_EnumItems, FOLDERID_AppsFolder, SHGetKnownFolderItem, SIGDN_NORMALDISPLAY,
        SIIGBF_ICONONLY,
    };

    const IID_ISHELL_ITEM: GUID = GUID::from_u128(0x43826d1e_e718_42ee_bc55_a1e261c37bfe);
    const IID_IENUM_SHELL_ITEMS: GUID = GUID::from_u128(0x70629033_e363_4a28_a567_0db78006e6d7);
    const IID_ISHELL_ITEM_IMAGE_FACTORY: GUID =
        GUID::from_u128(0xbcc18b79_ba16_442f_80c4_8a59c30c463b);

    #[repr(C)]
    struct IUnknownVtbl {
        query_interface:
            unsafe extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> i32,
        add_ref: unsafe extern "system" fn(*mut c_void) -> u32,
        release: unsafe extern "system" fn(*mut c_void) -> u32,
    }

    #[repr(C)]
    struct IShellItemVtbl {
        base: IUnknownVtbl,
        bind_to_handler: unsafe extern "system" fn(
            *mut c_void,
            *mut c_void,
            *const GUID,
            *const GUID,
            *mut *mut c_void,
        ) -> i32,
        get_parent: unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> i32,
        get_display_name: unsafe extern "system" fn(*mut c_void, i32, *mut *mut u16) -> i32,
    }

    #[repr(C)]
    struct IEnumShellItemsVtbl {
        base: IUnknownVtbl,
        next: unsafe extern "system" fn(*mut c_void, u32, *mut *mut c_void, *mut u32) -> i32,
    }

    #[repr(C)]
    struct IShellItemImageFactoryVtbl {
        base: IUnknownVtbl,
        get_image: unsafe extern "system" fn(*mut c_void, SIZE, i32, *mut HBITMAP) -> i32,
    }

    struct ComPtr(*mut c_void);
    impl Drop for ComPtr {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    let vtbl = *(self.0 as *const *const IUnknownVtbl);
                    ((*vtbl).release)(self.0);
                }
            }
        }
    }

    struct ComGuard {
        owned: bool,
    }
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.owned {
                unsafe { CoUninitialize() };
            }
        }
    }

    pub(super) fn extract_pending(pending: &[IconRequest]) -> HashMap<String, String> {
        let mut found = HashMap::new();
        unsafe {
            let hr = CoInitializeEx(
                null_mut(),
                (COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) as u32,
            );
            let _guard = ComGuard { owned: hr >= 0 };
            let mut root: *mut c_void = null_mut();
            let root_hr = SHGetKnownFolderItem(
                &FOLDERID_AppsFolder,
                0,
                null_mut(),
                &IID_ISHELL_ITEM,
                &mut root,
            );
            if root_hr < 0 || root.is_null() {
                return found;
            }
            let root = ComPtr(root);
            let root_vtbl = *(root.0 as *const *const IShellItemVtbl);
            let mut enumerator: *mut c_void = null_mut();
            let bind_hr = ((*root_vtbl).bind_to_handler)(
                root.0,
                null_mut(),
                &BHID_EnumItems,
                &IID_IENUM_SHELL_ITEMS,
                &mut enumerator,
            );
            if bind_hr < 0 || enumerator.is_null() {
                return found;
            }
            let enumerator = ComPtr(enumerator);
            let enum_vtbl = *(enumerator.0 as *const *const IEnumShellItemsVtbl);
            let mut items: Vec<(String, ComPtr)> = Vec::new();
            loop {
                let mut item: *mut c_void = null_mut();
                let mut fetched = 0u32;
                let hr = ((*enum_vtbl).next)(enumerator.0, 1, &mut item, &mut fetched);
                if hr < 0 || fetched == 0 || item.is_null() {
                    if !item.is_null() {
                        let _ = ComPtr(item);
                    }
                    break;
                }
                let item = ComPtr(item);
                let vtbl = *(item.0 as *const *const IShellItemVtbl);
                let mut display: *mut u16 = null_mut();
                if ((*vtbl).get_display_name)(item.0, SIGDN_NORMALDISPLAY, &mut display) >= 0
                    && !display.is_null()
                {
                    let name = wide_to_string(display);
                    CoTaskMemFree(display as *const c_void);
                    let normalized = normalize(&name);
                    if !normalized.is_empty() {
                        items.push((normalized, item));
                    }
                }
            }
            let displays: Vec<String> = items.iter().map(|(name, _)| name.clone()).collect();
            let mut batch: HashMap<usize, Option<String>> = HashMap::new();
            for request in pending {
                let Some(index) = match_display(&candidates(&request.name), &displays) else {
                    continue;
                };
                let icon = batch
                    .entry(index)
                    .or_insert_with(|| extract_item_icon(&items[index].1))
                    .clone();
                if let Some(data) = icon {
                    found.insert(request.key.clone(), data);
                }
            }
        }
        found
    }

    unsafe fn extract_item_icon(item: &ComPtr) -> Option<String> {
        let vtbl = *(item.0 as *const *const IShellItemVtbl);
        let mut factory: *mut c_void = null_mut();
        if ((*vtbl).base.query_interface)(item.0, &IID_ISHELL_ITEM_IMAGE_FACTORY, &mut factory) < 0
            || factory.is_null()
        {
            return None;
        }
        let factory = ComPtr(factory);
        let factory_vtbl = *(factory.0 as *const *const IShellItemImageFactoryVtbl);
        let mut bitmap: HBITMAP = null_mut();
        if ((*factory_vtbl).get_image)(
            factory.0,
            SIZE { cx: 128, cy: 128 },
            SIIGBF_ICONONLY,
            &mut bitmap,
        ) < 0
            || bitmap.is_null()
        {
            return None;
        }
        let rgba = bitmap_to_rgba(bitmap);
        DeleteObject(bitmap as HGDIOBJ);
        let (width, height, pixels) = rgba?;
        Some(data_url(width, height, &pixels))
    }

    unsafe fn bitmap_to_rgba(bitmap: HBITMAP) -> Option<(u32, u32, Vec<u8>)> {
        let mut info = BITMAP::default();
        if GetObjectW(
            bitmap as HGDIOBJ,
            size_of::<BITMAP>() as i32,
            &mut info as *mut _ as *mut c_void,
        ) == 0
            || info.bmWidth <= 0
            || info.bmHeight <= 0
            || info.bmWidth > 512
            || info.bmHeight > 512
        {
            return None;
        }
        let width = info.bmWidth as u32;
        let height = info.bmHeight as u32;
        let hdc = GetDC(null_mut());
        if hdc.is_null() {
            return None;
        }
        let mut bitmap_info = BITMAPINFO::default();
        bitmap_info.bmiHeader.biSize = size_of::<BITMAPINFOHEADER>() as u32;
        bitmap_info.bmiHeader.biWidth = info.bmWidth;
        bitmap_info.bmiHeader.biHeight = -info.bmHeight;
        bitmap_info.bmiHeader.biPlanes = 1;
        bitmap_info.bmiHeader.biBitCount = 32;
        bitmap_info.bmiHeader.biCompression = BI_RGB;
        let mut bgra = vec![0u8; width as usize * height as usize * 4];
        let lines = GetDIBits(
            hdc,
            bitmap,
            0,
            height,
            bgra.as_mut_ptr() as *mut c_void,
            &mut bitmap_info,
            DIB_RGB_COLORS,
        );
        ReleaseDC(null_mut(), hdc);
        if lines == 0 {
            return None;
        }
        let (source_pixels, _) = bgra.as_chunks::<4>();
        let has_alpha = source_pixels.iter().any(|pixel| pixel[3] != 0);
        let mut rgba = vec![0u8; bgra.len()];
        let (target_pixels, _) = rgba.as_chunks_mut::<4>();
        for (source, target) in source_pixels.iter().zip(target_pixels.iter_mut()) {
            target[0] = source[2];
            target[1] = source[1];
            target[2] = source[0];
            target[3] = if has_alpha { source[3] } else { 255 };
        }
        Some((width, height, rgba))
    }

    unsafe fn wide_to_string(ptr: *const u16) -> String {
        let mut length = 0;
        while *ptr.add(length) != 0 {
            length += 1;
        }
        String::from_utf16_lossy(std::slice::from_raw_parts(ptr, length))
    }
}

#[cfg(windows)]
fn extract_pending(pending: &[IconRequest]) -> HashMap<String, String> {
    windows::extract_pending(pending)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_names_and_matches_aliases() {
        assert_eq!(normalize("HWiNFO® 64"), "hwinfo64");
        assert_eq!(normalize("7-Zip File Manager"), "7zipfilemanager");
        let displays = vec![
            "googlechrome".to_string(),
            "vlcmediaplayer".to_string(),
            "firefox".to_string(),
        ];
        assert_eq!(
            match_display(&candidates("Google Chrome"), &displays),
            Some(0)
        );
        assert_eq!(match_display(&candidates("VLC"), &displays), Some(1));
        assert_eq!(
            match_display(&candidates("Mozilla Firefox"), &displays),
            Some(2)
        );
        assert_eq!(
            match_display(
                &candidates("App Installer"),
                &[normalize("Uygulama Yükleyicisi")]
            ),
            Some(0)
        );
        assert_eq!(match_display(&candidates("Unknown App"), &displays), None);
    }

    #[test]
    fn encodes_rgba_png_and_base64() {
        let image = png(1, 1, &[255, 0, 128, 255]);
        assert_eq!(
            &image[..8],
            &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]
        );
        assert_eq!(&image[16..24], &[0, 0, 0, 1, 0, 0, 0, 1]);
        assert!(data_url(1, 1, &[255, 0, 128, 255]).starts_with("data:image/png;base64,"));
        assert_eq!(base64(b"abc"), "YWJj");
        assert_eq!(base64(b"ab"), "YWI=");
    }

    // Manual smoke: cargo test --locked --manifest-path src-tauri/Cargo.toml icons::tests -- --ignored
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn extracts_a_known_shell_icon() {
        let result = resolve(vec![
            IconRequest {
                key: "chrome".into(),
                name: "Google Chrome".into(),
            },
            IconRequest {
                key: "store".into(),
                name: "Microsoft Store".into(),
            },
        ]);
        assert_eq!(result.len(), 2);
        assert!(result
            .iter()
            .all(|icon| icon.data_url.starts_with("data:image/png;base64,")));
        if let Ok(path) = std::env::var("WINGETHUB_ICON_PROBE_FILE") {
            if let Some(chrome) = result.iter().find(|icon| icon.key == "chrome") {
                std::fs::write(path, &chrome.data_url).unwrap();
            }
        }
    }
}
