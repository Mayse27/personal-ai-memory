//! Windows DPAPI key protector (per-user, CurrentUser scope). Honest boundary: DPAPI
//! keeps the key at rest unreadable to other OS users/offline disk readers; it does
//! not isolate this Windows account from malware or a shell running under the same user.
#[cfg(windows)]
mod imp {
    use std::ffi::c_void;
    #[repr(C)] struct DataBlob { cb: u32, data: *mut u8 }
    #[link(name = "crypt32")]
    unsafe extern "system" {
        fn CryptProtectData(inp: *const DataBlob, desc: *const u16, ent: *const DataBlob, reserved: *mut c_void, prompt: *mut c_void, flags: u32, out: *mut DataBlob) -> i32;
        fn CryptUnprotectData(inp: *const DataBlob, desc: *mut *mut u16, ent: *const DataBlob, reserved: *mut c_void, prompt: *mut c_void, flags: u32, out: *mut DataBlob) -> i32;
    }
    #[link(name = "kernel32")]
    unsafe extern "system" { fn LocalFree(p: *mut c_void) -> *mut c_void; }
    const UI_FORBIDDEN: u32 = 0x1;

    pub fn protect(plain: &[u8]) -> Result<Vec<u8>, String> {
        let mut input = plain.to_vec();
        let inp = DataBlob { cb: input.len() as u32, data: input.as_mut_ptr() };
        let mut out = DataBlob { cb: 0, data: std::ptr::null_mut() };
        let ok = unsafe { CryptProtectData(&inp, std::ptr::null(), std::ptr::null(), std::ptr::null_mut(), std::ptr::null_mut(), UI_FORBIDDEN, &mut out) };
        if ok == 0 { return Err(format!("DPAPI protect failed: {}", std::io::Error::last_os_error())); }
        let v = unsafe { std::slice::from_raw_parts(out.data, out.cb as usize).to_vec() };
        unsafe { LocalFree(out.data as *mut c_void) };
        Ok(v)
    }
    pub fn unprotect(blob: &[u8]) -> Result<Vec<u8>, String> {
        let mut input = blob.to_vec();
        let inp = DataBlob { cb: input.len() as u32, data: input.as_mut_ptr() };
        let mut out = DataBlob { cb: 0, data: std::ptr::null_mut() };
        let ok = unsafe { CryptUnprotectData(&inp, std::ptr::null_mut(), std::ptr::null(), std::ptr::null_mut(), std::ptr::null_mut(), UI_FORBIDDEN, &mut out) };
        if ok == 0 { return Err(format!("DPAPI unprotect failed: {}", std::io::Error::last_os_error())); }
        let v = unsafe { std::slice::from_raw_parts(out.data, out.cb as usize).to_vec() };
        unsafe { LocalFree(out.data as *mut c_void) };
        Ok(v)
    }
}
#[cfg(windows)] pub use imp::{protect, unprotect};
#[cfg(not(windows))]
pub fn protect(_: &[u8]) -> Result<Vec<u8>, String> { Err("DPAPI is Windows-only".into()) }
#[cfg(not(windows))]
pub fn unprotect(_: &[u8]) -> Result<Vec<u8>, String> { Err("DPAPI is Windows-only".into()) }
