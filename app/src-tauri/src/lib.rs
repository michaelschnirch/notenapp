// App-Hülle der Notenapp (T1): dieselbe Web-Oberfläche als echte App für Windows, Mac, iPhone und Android.
// - http: WebDAV-Zugriff ohne die CORS-Sperre des Browsers (Sync mit iServ)
// - dialog/fs: Exporte und Sicherungen als Datei speichern
// - biometry: Entsperren per Face ID / Touch ID / Windows Hello
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_biometry::init())
        .run(tauri::generate_context!())
        .expect("Fehler beim Starten der Notenapp");
}
