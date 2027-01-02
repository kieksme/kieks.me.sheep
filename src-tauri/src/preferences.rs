//! Sheep settings the user picked, kept between runs in `settings.json` in the app's config folder.
//! Only allow-listed commands are saved, so nothing else from the webview ends up on disk. One
//! choice is kept per group (`sound`, `scale`, `wool`, `animal`), so a newer pick replaces the old one.

use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::Path;

/// Commands that may be saved. Kept in step with src/settingsCommands.ts.
const SAVED: [&str; 12] = [
    "sound:on",
    "sound:off",
    "scale:0.6",
    "scale:1",
    "scale:1.5",
    "wool:#f4f1ea",
    "wool:#f7b6cf",
    "wool:#b5d8f7",
    "wool:#d3c2f2",
    "wool:#2b2b30",
    "animal:sheep",
    "animal:duck",
];

/// Whether `command` is a setting that may be saved.
pub fn is_saved(command: &str) -> bool {
    SAVED.contains(&command)
}

/// The part before the colon, such as `wool` for `wool:#f7b6cf`.
fn group(command: &str) -> &str {
    command.split(':').next().unwrap_or("")
}

/// The saved settings, one command per group. A missing or broken file gives none.
pub fn load(path: &Path) -> Vec<String> {
    let Ok(text) = fs::read_to_string(path) else {
        return Vec::new();
    };
    let Ok(map) = serde_json::from_str::<BTreeMap<String, String>>(&text) else {
        return Vec::new();
    };
    map.into_iter()
        .filter(|(key, command)| is_saved(command) && group(command) == key)
        .map(|(_, command)| command)
        .collect()
}

/// Saves `command` in its group, replacing the earlier pick. Anything not allow-listed is refused.
pub fn remember(path: &Path, command: &str) -> io::Result<()> {
    if !is_saved(command) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "not a saved setting",
        ));
    }
    let mut map: BTreeMap<String, String> = fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default();
    map.insert(group(command).to_string(), command.to_string());
    let text = serde_json::to_string_pretty(&map).map_err(io::Error::other)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    // Write beside the file and rename, so a crash never leaves half a file behind
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, text)?;
    fs::rename(&temp, path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    /// A fresh folder per test, removed again at the end.
    fn scratch(name: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!("sheep-{name}-{}-{nanos}", std::process::id()))
    }

    #[test]
    fn picks_are_restored_one_per_group() {
        let dir = scratch("restore");
        let path = dir.join("settings.json");
        remember(&path, "wool:#f7b6cf").unwrap();
        remember(&path, "scale:1.5").unwrap();
        remember(&path, "wool:#2b2b30").unwrap();
        let mut loaded = load(&path);
        loaded.sort();
        assert_eq!(
            loaded,
            vec!["scale:1.5".to_string(), "wool:#2b2b30".to_string()]
        );
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn unknown_commands_are_refused_and_not_saved() {
        let dir = scratch("refuse");
        let path = dir.join("settings.json");
        assert!(remember(&path, "fart").is_err());
        assert!(remember(&path, "wool:#ff0000").is_err());
        assert!(load(&path).is_empty());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn broken_or_mismatched_files_give_no_settings() {
        let dir = scratch("broken");
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("settings.json");
        fs::write(&path, "not json").unwrap();
        assert!(load(&path).is_empty());
        fs::write(&path, r#"{"scale":"wool:#f7b6cf","sound":"sound:on"}"#).unwrap();
        assert_eq!(load(&path), vec!["sound:on".to_string()]);
        let _ = fs::remove_dir_all(dir);
    }
}
