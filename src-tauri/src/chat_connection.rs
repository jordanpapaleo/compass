//! The built-in "Compass gateway" chat connection. Compass's chats (Voltron's
//! chat plugin) list it in Settings › Models and the model picker; a chat on
//! it runs Claude Code against the gateway's Anthropic-protocol endpoint, so
//! each request is routed by intent, logged in the Routing log with its cost,
//! and follows learned routes. Only Compass offers it, and it can't be edited
//! or removed. While the gateway is down its check fails: Settings › Models
//! says so and the picker leaves its models out until it's back.

use tauri_plugin_voltron_chat::connections::{ApiStyle, Connection, SignIn};
use tauri_plugin_voltron_chat::hooks::ChatHooks;

pub const GATEWAY_CONNECTION_ID: &str = "compass-gateway";

/// The gateway's port, by the gateway's own rule (`COMPASS_PORT`, else 4000).
/// The sidecar inherits this process's environment, so they agree.
fn gateway_port(var: Option<String>) -> u16 {
    var.and_then(|p| p.trim().parse().ok())
        .filter(|p| *p != 0)
        .unwrap_or(4000)
}

/// The connection: Claude Code, no key (the gateway signs in to Anthropic with
/// the key set in Compass), models from `GET /anthropic/v1/models`.
pub fn gateway_connection(port: u16) -> Connection {
    Connection {
        id: GATEWAY_CONNECTION_ID.into(),
        name: "Compass gateway".into(),
        style: ApiStyle::Anthropic,
        base_url: format!("http://localhost:{port}/anthropic"),
        sign_in: SignIn::None,
        models: Vec::new(),
        preset: None,
    }
}

/// Compass's chat hooks: chats run in their own folders (the default); the
/// gateway is offered as a built-in connection.
pub struct CompassChatHooks;

impl ChatHooks for CompassChatHooks {
    fn builtin_connections(&self) -> Vec<Connection> {
        vec![gateway_connection(gateway_port(
            std::env::var("COMPASS_PORT").ok(),
        ))]
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri_plugin_voltron_chat::connections::{claude_env, normalize_url};

    #[test]
    fn the_gateway_runs_claude_code_on_its_anthropic_endpoint_without_a_key() {
        let c = gateway_connection(4000);
        assert_eq!(c.id, "compass-gateway");
        assert_eq!(c.name, "Compass gateway");
        assert_eq!(c.style, ApiStyle::Anthropic);
        assert_eq!(c.sign_in, SignIn::None);
        // Models come from the gateway's own list.
        assert!(c.models.is_empty());
        assert_eq!(
            normalize_url(&c.base_url).as_deref(),
            Ok("http://localhost:4000/anthropic")
        );
        assert_eq!(
            claude_env(&c, None, Some("compass/auto")),
            vec![
                (
                    "ANTHROPIC_BASE_URL".to_string(),
                    "http://localhost:4000/anthropic".to_string()
                ),
                ("ANTHROPIC_API_KEY".to_string(), "unused".to_string()),
            ]
        );
    }

    #[test]
    fn the_port_follows_the_gateways_rule() {
        assert_eq!(gateway_port(None), 4000);
        assert_eq!(gateway_port(Some("4517".into())), 4517);
        assert_eq!(gateway_port(Some("".into())), 4000);
        assert_eq!(gateway_port(Some("0".into())), 4000);
        assert_eq!(gateway_port(Some("nope".into())), 4000);
    }

    #[test]
    fn compass_offers_exactly_the_gateway() {
        let all = CompassChatHooks.builtin_connections();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].id, GATEWAY_CONNECTION_ID);
    }
}
