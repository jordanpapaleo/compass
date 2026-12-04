// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // MCP mode serves stdio and returns before any plugin or window is set up,
    // and before `setup` spawns the gateway sidecar.
    if tauri_plugin_voltron_chat::mcp::maybe_run() {
        return;
    }
    compass_lib::run()
}
