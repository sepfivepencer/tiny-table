mod cards;
mod downloads;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            cards::list_cards,
            cards::scan_card,
            cards::card_thumb,
            cards::card_photo,
            downloads::save_to_downloads,
        ])
        .setup(|app| {
            cards::watch(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tiny table");
}
