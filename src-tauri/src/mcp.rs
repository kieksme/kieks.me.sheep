//! The MCP endpoint (`/mcp`, Streamable HTTP) for agents. It sits behind the same guard as the
//! HTTP API, so Host, Origin and the bearer token apply here too. The simulation answers
//! through the same bridge.
//!
//! The endpoint is stateless (no session IDs), as the 2026-07-28 MCP revision asks. An agent
//! names itself with its label in `sheep_join`, which gives it one sheep.

use std::sync::Arc;

use rmcp::handler::server::router::tool::ToolRouter;
use rmcp::handler::server::wrapper::Parameters;
use rmcp::model::{ServerCapabilities, ServerConfig};
use rmcp::transport::streamable_http_server::session::local::LocalSessionManager;
use rmcp::transport::streamable_http_server::{StreamableHttpServerConfig, StreamableHttpService};
use rmcp::{schemars, tool, tool_handler, tool_router, ServerHandler};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::api::{Bridge, CallError};
use crate::sessions::Sessions;

/// The sheep as MCP tools. Each tool is one request to the simulation.
#[derive(Clone)]
pub struct Sheep {
    bridge: Arc<Bridge>,
    sessions: Arc<Sessions>,
    tool_router: ToolRouter<Self>,
}

#[derive(Deserialize, schemars::JsonSchema)]
pub struct JoinArgs {
    /// Your agent label, used as the sheep's name: letters, digits, spaces and hyphens, at most 24.
    pub agent: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
pub struct AddArgs {
    /// Letters, digits, spaces and hyphens, at most 24 characters.
    pub name: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
pub struct IdArgs {
    /// Sheep ID from sheep_list, such as "s1".
    pub id: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
pub struct ActionArgs {
    /// Sheep ID from sheep_list.
    pub id: String,
    /// One of: eat, sleep, bath, fart, poop, poke.
    pub action: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
pub struct TextArgs {
    /// Sheep ID from sheep_list.
    pub id: String,
    /// Shown above the sheep for six seconds. At most 120 characters.
    pub text: String,
}

#[derive(Deserialize, schemars::JsonSchema)]
pub struct StatusArgs {
    /// Sheep ID from sheep_list.
    pub id: String,
    /// One of: working, waiting, done, failed.
    pub status: String,
}

impl Sheep {
    pub fn new(bridge: Arc<Bridge>, sessions: Arc<Sessions>) -> Self {
        Self {
            bridge,
            sessions,
            tool_router: Self::tool_router(),
        }
    }

    /// Sends one request and turns a refusal into a tool error, so the agent sees why.
    async fn call(&self, request: Value) -> Result<Value, String> {
        match self.bridge.call(request).await {
            Ok(reply) => match reply.get("status").and_then(Value::as_str) {
                Some("skipped") => {
                    let reason = reply
                        .get("reason")
                        .and_then(Value::as_str)
                        .unwrap_or("unknown");
                    Err(format!("skipped: {reason}"))
                }
                _ => Ok(reply),
            },
            Err(CallError::Timeout) => Err("the simulation did not answer in time".into()),
            Err(CallError::Unavailable) => Err("the simulation is not available".into()),
        }
    }

    async fn run(&self, request: Value) -> Result<String, String> {
        self.call(request).await.map(|reply| reply.to_string())
    }

    /// Whether the flock still has this sheep (a user may have removed it from the tray).
    async fn in_flock(&self, id: &str) -> Result<bool, String> {
        let roster = self.call(json!({ "op": "list" })).await?;
        Ok(roster["sheep"]
            .as_array()
            .is_some_and(|sheep| sheep.iter().any(|entry| entry["id"] == id)))
    }
}

#[tool_router]
impl Sheep {
    #[tool(
        description = "Join as an agent and get your own sheep. The first call adds it. A sheep leaves after 30 minutes without activity from its agent: a join, or act, say or status on that sheep."
    )]
    async fn sheep_join(&self, Parameters(args): Parameters<JoinArgs>) -> Result<String, String> {
        if let Some(id) = self.sessions.touch(&args.agent) {
            if self.in_flock(&id).await? {
                return Ok(json!({ "id": id, "status": "joined" }).to_string());
            }
            self.sessions.forget(&args.agent);
        }
        let reply = self
            .call(json!({ "op": "add", "name": args.agent }))
            .await?;
        let id = reply["id"]
            .as_str()
            .ok_or("the simulation did not name the new sheep")?
            .to_string();
        self.sessions.remember(&args.agent, &id);
        Ok(json!({ "id": id, "status": "joined" }).to_string())
    }

    #[tool(description = "Leave: your sheep goes out of the flock now.")]
    async fn sheep_leave(&self, Parameters(args): Parameters<JoinArgs>) -> Result<String, String> {
        match self.sessions.forget(&args.agent) {
            Some(id) => self.run(json!({ "op": "remove", "id": id })).await,
            None => Err("skipped: not-found".into()),
        }
    }

    #[tool(description = "Add a named sheep. Returns the new sheep's ID.")]
    async fn sheep_add(&self, Parameters(args): Parameters<AddArgs>) -> Result<String, String> {
        self.run(json!({ "op": "add", "name": args.name })).await
    }

    #[tool(description = "List the sheep with their IDs, names, statuses and messages.")]
    async fn sheep_list(&self) -> Result<String, String> {
        self.run(json!({ "op": "list" })).await
    }

    #[tool(description = "Remove a sheep. The last sheep cannot be removed.")]
    async fn sheep_remove(&self, Parameters(args): Parameters<IdArgs>) -> Result<String, String> {
        self.run(json!({ "op": "remove", "id": args.id })).await
    }

    #[tool(description = "Make one sheep eat, sleep, bath, fart, poop or poke.")]
    async fn sheep_act(&self, Parameters(args): Parameters<ActionArgs>) -> Result<String, String> {
        self.sessions.touch_sheep(&args.id);
        self.run(json!({ "op": "action", "id": args.id, "action": args.action }))
            .await
    }

    #[tool(description = "Show a short message above one sheep for six seconds.")]
    async fn sheep_say(&self, Parameters(args): Parameters<TextArgs>) -> Result<String, String> {
        self.sessions.touch_sheep(&args.id);
        self.run(json!({ "op": "say", "id": args.id, "text": args.text }))
            .await
    }

    #[tool(description = "Set the status of one sheep: working, waiting, done or failed.")]
    async fn sheep_status(
        &self,
        Parameters(args): Parameters<StatusArgs>,
    ) -> Result<String, String> {
        self.sessions.touch_sheep(&args.id);
        self.run(json!({ "op": "status", "id": args.id, "status": args.status }))
            .await
    }
}

#[tool_handler(router = self.tool_router)]
impl ServerHandler for Sheep {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build())
            .with_instructions("Steer the sheep on this desktop. Call sheep_join with your agent label to get your own sheep, or sheep_list to see the flock.")
    }
}

/// The endpoint for `/mcp`. `hosts` are the allowed Host values, which name this port.
pub fn service(
    bridge: Arc<Bridge>,
    hosts: Vec<String>,
    sessions: Arc<Sessions>,
) -> StreamableHttpService<Sheep, LocalSessionManager> {
    let config = StreamableHttpServerConfig::default()
        .with_legacy_session_mode(false)
        .with_allowed_hosts(hosts)
        .enforce_origin_validation();
    StreamableHttpService::new(
        move || Ok(Sheep::new(bridge.clone(), sessions.clone())),
        Arc::new(LocalSessionManager::default()),
        config,
    )
}
