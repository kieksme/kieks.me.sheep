//! The local API for agents (`/v1`). It is off by default, listens on 127.0.0.1 only and
//! needs the token from the token file. The simulation lives in the webview, so requests
//! travel there as events and the answer comes back through `agent_reply`.
//!
//! Protections: Host must name this port, any Origin header is refused (browsers send one on
//! cross-site requests, agents do not), a bearer token is required, and bodies are capped.

use std::collections::HashMap;
use std::convert::Infallible;
use std::fs::OpenOptions;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::extract::{DefaultBodyLimit, Path, Request, State};
use axum::http::{header, HeaderMap, StatusCode};
use axum::middleware::{self, Next};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, post, put};
use axum::{Json, Router};
use futures_util::{stream, Stream};
use serde_json::{json, Map, Value};
use tauri::{AppHandle, Emitter, Manager};

use crate::mcp;
use crate::sessions::Sessions;
use tokio::sync::broadcast::error::RecvError;
use tokio::sync::{broadcast, oneshot};

/// How long an agent waits for the simulation to answer.
const TIMEOUT: Duration = Duration::from_secs(2);
const BODY_LIMIT: usize = 4 * 1024;
const EVENT_BUFFER: usize = 64;
const KEEP_ALIVE: Duration = Duration::from_secs(15);

#[derive(Debug, PartialEq, Eq)]
pub enum CallError {
    Unavailable,
    Timeout,
}

/// Carries requests into the webview and answers back out. `send` returns false when the
/// webview cannot be reached.
pub struct Bridge {
    send: Box<dyn Fn(Value) -> bool + Send + Sync>,
    pending: Mutex<HashMap<u64, oneshot::Sender<Value>>>,
    next: AtomicU64,
    events: broadcast::Sender<String>,
}

impl Bridge {
    pub fn new(send: impl Fn(Value) -> bool + Send + Sync + 'static) -> Self {
        Self {
            send: Box::new(send),
            pending: Mutex::new(HashMap::new()),
            next: AtomicU64::new(1),
            events: broadcast::channel(EVENT_BUFFER).0,
        }
    }

    /// Sends one request to the simulation and waits for its reply.
    pub async fn call(&self, request: Value) -> Result<Value, CallError> {
        let id = self.next.fetch_add(1, Ordering::Relaxed);
        let (answer, reply) = oneshot::channel();
        self.lock().insert(id, answer);
        if !(self.send)(json!({ "id": id, "request": request })) {
            self.lock().remove(&id);
            return Err(CallError::Unavailable);
        }
        match tokio::time::timeout(TIMEOUT, reply).await {
            Ok(Ok(value)) => Ok(value),
            Ok(Err(_)) => Err(CallError::Unavailable),
            Err(_) => {
                self.lock().remove(&id);
                Err(CallError::Timeout)
            }
        }
    }

    /// Completes a pending call. A late or unknown ID is ignored.
    pub fn reply(&self, id: u64, value: Value) {
        if let Some(answer) = self.lock().remove(&id) {
            let _ = answer.send(value);
        }
    }

    /// Sends simulation events to every open event stream.
    pub fn publish(&self, events: Vec<Value>) {
        for event in events {
            // No subscriber is not an error: nobody is listening yet
            let _ = self.events.send(event.to_string());
        }
    }

    pub fn subscribe(&self) -> broadcast::Receiver<String> {
        self.events.subscribe()
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<u64, oneshot::Sender<Value>>> {
        // A poisoned map still holds valid senders, so keep using it
        self.pending
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

/// Whether the API runs, and how to stop it.
#[derive(Default)]
pub struct Server(Mutex<Option<Running>>);

struct Running {
    stop: oneshot::Sender<()>,
    token_file: PathBuf,
    alive: Arc<AtomicBool>,
    setup: String,
}

struct Api {
    token: String,
    hosts: Vec<String>,
    bridge: Arc<Bridge>,
    sessions: Arc<Sessions>,
}

/// The command that adds this sheep to Claude Code. The token is in it, so it is only copied on request.
pub fn setup_line(port: u16, token: &str) -> String {
    format!("claude mcp add --transport http sheep http://127.0.0.1:{port}/mcp --header \"Authorization: Bearer {token}\"")
}

/// The command that adds this sheep to Claude Code, with the token. `None` while the API is off.
pub fn setup_command(app: &AppHandle) -> Option<String> {
    let server = app.state::<Server>();
    let running = server.0.lock().ok()?;
    running.as_ref().map(|running| running.setup.clone())
}

pub fn is_running(app: &AppHandle) -> bool {
    app.state::<Server>()
        .0
        .lock()
        .is_ok_and(|running| running.is_some())
}

/// Starts the API on a free port of 127.0.0.1 and writes the token file.
pub fn start(app: &AppHandle) -> Result<(), String> {
    let server = app.state::<Server>();
    let mut running = server
        .0
        .lock()
        .map_err(|_| "API state is unavailable".to_string())?;
    if running.is_some() {
        return Ok(());
    }
    let listener = std::net::TcpListener::bind(("127.0.0.1", 0)).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let token = new_token().map_err(|e| e.to_string())?;
    let token_file = write_token_file(app, port, &token)?;
    let setup = setup_line(port, &token);
    let bridge = app.state::<Arc<Bridge>>().inner().clone();
    let sessions = Arc::new(Sessions::default());
    let alive = Arc::new(AtomicBool::new(true));
    spawn_sweep(bridge.clone(), sessions.clone(), alive.clone());
    let api = Arc::new(Api {
        token,
        hosts: vec![format!("127.0.0.1:{port}"), format!("localhost:{port}")],
        bridge,
        sessions,
    });
    let (stop, stopped) = oneshot::channel();
    tauri::async_runtime::spawn(async move {
        let listener = match tokio::net::TcpListener::from_std(listener) {
            Ok(listener) => listener,
            Err(error) => return eprintln!("[schaf] API could not start: {error}"),
        };
        let served = axum::serve(listener, router(api)).with_graceful_shutdown(async {
            let _ = stopped.await;
        });
        if let Err(error) = served.await {
            eprintln!("[schaf] API stopped with an error: {error}");
        }
    });
    *running = Some(Running {
        stop,
        token_file,
        alive,
        setup,
    });
    println!("[schaf] API on http://127.0.0.1:{port}/v1");
    Ok(())
}

/// Stops the API and removes the token file, so no stale token stays on disk.
pub fn stop(app: &AppHandle) {
    let server = app.state::<Server>();
    let Ok(mut running) = server.0.lock() else {
        return;
    };
    if let Some(running) = running.take() {
        running.alive.store(false, Ordering::Relaxed);
        let _ = running.stop.send(());
        if let Err(error) = std::fs::remove_file(&running.token_file) {
            eprintln!("[schaf] could not remove the token file: {error}");
        }
        println!("[schaf] API stopped");
    }
}

/// Every minute, removes the sheep of agents that have been silent for too long.
fn spawn_sweep(bridge: Arc<Bridge>, sessions: Arc<Sessions>, alive: Arc<AtomicBool>) {
    tauri::async_runtime::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(60));
        loop {
            tick.tick().await;
            if !alive.load(Ordering::Relaxed) {
                break;
            }
            for sheep in sessions.expired(std::time::Instant::now()) {
                let request = json!({ "op": "remove", "id": sheep });
                if let Err(error) = bridge.call(request).await {
                    eprintln!("[schaf] could not remove idle sheep {sheep}: {error:?}");
                }
            }
        }
    });
}

fn new_token() -> Result<String, getrandom::Error> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes)?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// Writes `api.json` with the URL and the token. Owner-only on Unix; on Windows the file
/// inherits the user profile's permissions.
fn write_token_file(app: &AppHandle, port: u16, token: &str) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join("api.json");
    // Mode only applies to new files, so start from a clean one
    let _ = std::fs::remove_file(&path);
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let body = json!({ "url": format!("http://127.0.0.1:{port}/v1"), "token": token });
    let mut file = options.open(&path).map_err(|e| e.to_string())?;
    file.write_all(body.to_string().as_bytes())
        .map_err(|e| e.to_string())?;
    Ok(path)
}

/// The webview answers a request with this command.
#[tauri::command]
pub fn agent_reply(bridge: tauri::State<'_, Arc<Bridge>>, id: u64, reply: Value) {
    bridge.reply(id, reply);
}

/// The webview reports what changed in the simulation.
#[tauri::command]
pub fn agent_events(bridge: tauri::State<'_, Arc<Bridge>>, events: Vec<Value>) {
    bridge.publish(events);
}

/// Builds the bridge that emits requests to the first overlay.
pub fn bridge(app: &AppHandle) -> Arc<Bridge> {
    let handle = app.clone();
    Arc::new(Bridge::new(move |message| {
        handle.emit_to(crate::label(0), "agent", message).is_ok()
    }))
}

fn router(api: Arc<Api>) -> Router {
    Router::new()
        .route("/v1/sheep", get(list).post(add))
        .route("/v1/sheep/{id}", delete(remove))
        .route("/v1/sheep/{id}/action", post(action))
        .route("/v1/sheep/{id}/status", put(status))
        .route("/v1/sheep/{id}/say", put(say))
        .route("/v1/sheep/{id}/look", put(look))
        .route("/v1/events", get(events))
        .nest_service(
            "/mcp",
            mcp::service(api.bridge.clone(), api.hosts.clone(), api.sessions.clone()),
        )
        .layer(middleware::from_fn_with_state(api.clone(), guard))
        .layer(DefaultBodyLimit::max(BODY_LIMIT))
        .with_state(api)
}

/// Refuses callers that are not this user's agents, before any route runs.
async fn guard(State(api): State<Arc<Api>>, request: Request, next: Next) -> Response {
    let headers = request.headers();
    let host = headers
        .get(header::HOST)
        .and_then(|value| value.to_str().ok());
    if !host_allowed(host, &api.hosts) {
        return refuse(StatusCode::FORBIDDEN, "host");
    }
    if headers.contains_key(header::ORIGIN) {
        return refuse(StatusCode::FORBIDDEN, "origin");
    }
    if !bearer_matches(headers, &api.token) {
        return (
            StatusCode::UNAUTHORIZED,
            [(header::WWW_AUTHENTICATE, "Bearer")],
            Json(json!({ "error": "token" })),
        )
            .into_response();
    }
    next.run(request).await
}

fn host_allowed(host: Option<&str>, allowed: &[String]) -> bool {
    host.is_some_and(|host| allowed.iter().any(|name| name == host))
}

fn bearer_matches(headers: &HeaderMap, token: &str) -> bool {
    headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .is_some_and(|given| same_secret(given, token))
}

/// Compares every byte, so the time taken does not reveal how much of the token matched.
fn same_secret(given: &str, token: &str) -> bool {
    given.len() == token.len()
        && given
            .bytes()
            .zip(token.bytes())
            .fold(0u8, |acc, (a, b)| acc | (a ^ b))
            == 0
}

fn refuse(status: StatusCode, reason: &str) -> Response {
    (status, Json(json!({ "error": reason }))).into_response()
}

async fn list(State(api): State<Arc<Api>>) -> Response {
    forward(&api, request("list", None, Value::Null), false).await
}

async fn add(State(api): State<Arc<Api>>, Json(body): Json<Value>) -> Response {
    forward(&api, request("add", None, body), true).await
}

async fn remove(State(api): State<Arc<Api>>, Path(id): Path<String>) -> Response {
    forward(&api, request("remove", Some(id), Value::Null), false).await
}

async fn action(
    State(api): State<Arc<Api>>,
    Path(id): Path<String>,
    Json(body): Json<Value>,
) -> Response {
    forward(&api, request("action", Some(id), body), false).await
}

async fn status(
    State(api): State<Arc<Api>>,
    Path(id): Path<String>,
    Json(body): Json<Value>,
) -> Response {
    forward(&api, request("status", Some(id), body), false).await
}

async fn say(
    State(api): State<Arc<Api>>,
    Path(id): Path<String>,
    Json(body): Json<Value>,
) -> Response {
    forward(&api, request("say", Some(id), body), false).await
}

async fn look(
    State(api): State<Arc<Api>>,
    Path(id): Path<String>,
    Json(body): Json<Value>,
) -> Response {
    forward(&api, request("look", Some(id), body), false).await
}

/// Builds the request the webview sees. The operation and ID come from the route, so a
/// body cannot change them.
fn request(op: &str, id: Option<String>, body: Value) -> Value {
    let mut fields = match body {
        Value::Object(fields) => fields,
        _ => Map::new(),
    };
    fields.insert("op".into(), op.into());
    if let Some(id) = id {
        fields.insert("id".into(), id.into());
    }
    Value::Object(fields)
}

async fn forward(api: &Api, request: Value, created: bool) -> Response {
    match api.bridge.call(request).await {
        Ok(reply) => (status_for(&reply, created), Json(reply)).into_response(),
        Err(CallError::Timeout) => refuse(StatusCode::GATEWAY_TIMEOUT, "timeout"),
        Err(CallError::Unavailable) => refuse(StatusCode::SERVICE_UNAVAILABLE, "unavailable"),
    }
}

/// Maps the webview's answer to an HTTP status. Each refusal has its own code, so an agent
/// can tell a missing sheep from a busy one.
fn status_for(reply: &Value, created: bool) -> StatusCode {
    match reply.get("status").and_then(Value::as_str) {
        Some("done") if created => StatusCode::CREATED,
        Some("done") | Some("roster") => StatusCode::OK,
        Some("skipped") => match reply.get("reason").and_then(Value::as_str) {
            Some("not-found") => StatusCode::NOT_FOUND,
            Some("invalid") => StatusCode::UNPROCESSABLE_ENTITY,
            Some("busy") | Some("flock-full") | Some("last-sheep") => StatusCode::CONFLICT,
            _ => StatusCode::INTERNAL_SERVER_ERROR,
        },
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    }
}

/// Server-sent events of what happens in the simulation. Slow readers skip what they missed.
async fn events(State(api): State<Arc<Api>>) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let updates = stream::unfold(api.bridge.subscribe(), |mut updates| async move {
        loop {
            match updates.recv().await {
                Ok(data) => return Some((Ok(Event::default().data(data)), updates)),
                Err(RecvError::Lagged(_)) => continue,
                Err(RecvError::Closed) => return None,
            }
        }
    });
    Sse::new(updates).keep_alive(KeepAlive::new().interval(KEEP_ALIVE))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::{to_bytes, Body};
    use axum::http::Request as HttpRequest;
    use std::future::Future;
    use tower::ServiceExt;

    const TOKEN: &str = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    fn block<F: Future>(future: F) -> F::Output {
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("runtime")
            .block_on(future)
    }

    /// A bridge whose webview always answers with `reply`.
    fn answering(reply: Value) -> Arc<Bridge> {
        let (requests, received) = std::sync::mpsc::channel::<Value>();
        let bridge = Arc::new(Bridge::new(move |message| requests.send(message).is_ok()));
        let answers = bridge.clone();
        std::thread::spawn(move || {
            for message in received {
                if let Some(id) = message["id"].as_u64() {
                    answers.reply(id, reply.clone());
                }
            }
        });
        bridge
    }

    fn api(bridge: Arc<Bridge>) -> Router {
        router(Arc::new(Api {
            token: TOKEN.to_string(),
            hosts: vec!["127.0.0.1:4000".into(), "localhost:4000".into()],
            bridge,
            sessions: Arc::new(Sessions::default()),
        }))
    }

    fn get_request(path: &str, host: &str, auth: Option<&str>) -> HttpRequest<Body> {
        let mut builder = HttpRequest::builder()
            .method("GET")
            .uri(path)
            .header(header::HOST, host);
        if let Some(auth) = auth {
            builder = builder.header(header::AUTHORIZATION, auth);
        }
        builder.body(Body::empty()).expect("request")
    }

    #[test]
    fn setup_line_names_the_mcp_url_and_the_token() {
        let line = setup_line(4000, TOKEN);
        assert!(line.starts_with("claude mcp add --transport http sheep http://127.0.0.1:4000/mcp"));
        assert!(line.ends_with(&format!("--header \"Authorization: Bearer {TOKEN}\"")));
    }

    #[test]
    fn token_is_64_hex_characters() {
        let token = new_token().expect("token");
        assert_eq!(token.len(), 64);
        assert!(token.chars().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(token, new_token().expect("token"));
    }

    #[test]
    fn host_must_name_this_port() {
        let allowed = vec!["127.0.0.1:4000".to_string(), "localhost:4000".to_string()];
        assert!(host_allowed(Some("127.0.0.1:4000"), &allowed));
        assert!(host_allowed(Some("localhost:4000"), &allowed));
        assert!(!host_allowed(Some("127.0.0.1:5000"), &allowed));
        assert!(!host_allowed(Some("evil.example:4000"), &allowed));
        assert!(!host_allowed(None, &allowed));
    }

    #[test]
    fn bearer_token_must_match_exactly() {
        let mut headers = HeaderMap::new();
        headers.insert(
            header::AUTHORIZATION,
            format!("Bearer {TOKEN}").parse().expect("header"),
        );
        assert!(bearer_matches(&headers, TOKEN));
        assert!(!bearer_matches(&headers, "wrong"));
        assert!(!bearer_matches(&HeaderMap::new(), TOKEN));
        let mut basic = HeaderMap::new();
        basic.insert(
            header::AUTHORIZATION,
            format!("Basic {TOKEN}").parse().expect("header"),
        );
        assert!(!bearer_matches(&basic, TOKEN));
    }

    #[test]
    fn each_refusal_has_its_own_status() {
        assert_eq!(
            status_for(&json!({"status": "done"}), true),
            StatusCode::CREATED
        );
        assert_eq!(
            status_for(&json!({"status": "done"}), false),
            StatusCode::OK
        );
        assert_eq!(
            status_for(&json!({"status": "roster", "sheep": []}), false),
            StatusCode::OK
        );
        assert_eq!(
            status_for(&json!({"status": "skipped", "reason": "not-found"}), false),
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            status_for(&json!({"status": "skipped", "reason": "invalid"}), false),
            StatusCode::UNPROCESSABLE_ENTITY
        );
        assert_eq!(
            status_for(&json!({"status": "skipped", "reason": "busy"}), false),
            StatusCode::CONFLICT
        );
        assert_eq!(
            status_for(&json!({"status": "skipped", "reason": "last-sheep"}), false),
            StatusCode::CONFLICT
        );
        assert_eq!(
            status_for(&json!({"nonsense": true}), false),
            StatusCode::INTERNAL_SERVER_ERROR
        );
    }

    #[test]
    fn request_fields_from_the_route_win_over_the_body() {
        let built = request(
            "say",
            Some("s2".into()),
            json!({"op": "remove", "id": "s9", "text": "hi"}),
        );
        assert_eq!(built, json!({"op": "say", "id": "s2", "text": "hi"}));
    }

    #[test]
    fn refuses_a_request_without_the_token() {
        let response = block(
            api(answering(json!({"status": "roster", "sheep": []}))).oneshot(get_request(
                "/v1/sheep",
                "127.0.0.1:4000",
                None,
            )),
        )
        .expect("response");
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    #[test]
    fn refuses_a_browser_origin() {
        let request = HttpRequest::builder()
            .uri("/v1/sheep")
            .header(header::HOST, "127.0.0.1:4000")
            .header(header::ORIGIN, "https://evil.example")
            .header(header::AUTHORIZATION, format!("Bearer {TOKEN}"))
            .body(Body::empty())
            .expect("request");
        let response =
            block(api(answering(json!({"status": "roster", "sheep": []}))).oneshot(request))
                .expect("response");
        assert_eq!(response.status(), StatusCode::FORBIDDEN);
    }

    #[test]
    fn refuses_a_foreign_host_name() {
        let auth = format!("Bearer {TOKEN}");
        let response = block(
            api(answering(json!({"status": "roster", "sheep": []}))).oneshot(get_request(
                "/v1/sheep",
                "rebind.example:4000",
                Some(&auth),
            )),
        )
        .expect("response");
        assert_eq!(response.status(), StatusCode::FORBIDDEN);
    }

    #[test]
    fn lists_the_roster_for_an_authorised_agent() {
        let auth = format!("Bearer {TOKEN}");
        let response = block(
            api(answering(json!({"status": "roster", "sheep": []}))).oneshot(get_request(
                "/v1/sheep",
                "127.0.0.1:4000",
                Some(&auth),
            )),
        )
        .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let body = block(to_bytes(response.into_body(), 4096)).expect("body");
        assert_eq!(
            serde_json::from_slice::<Value>(&body).expect("json"),
            json!({"status": "roster", "sheep": []})
        );
    }

    #[test]
    fn adding_a_sheep_answers_created() {
        let auth = format!("Bearer {TOKEN}");
        let request = HttpRequest::builder()
            .method("POST")
            .uri("/v1/sheep")
            .header(header::HOST, "127.0.0.1:4000")
            .header(header::AUTHORIZATION, &auth)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(r#"{"name":"Mara"}"#))
            .expect("request");
        let response =
            block(api(answering(json!({"status": "done", "id": "s2"}))).oneshot(request))
                .expect("response");
        assert_eq!(response.status(), StatusCode::CREATED);
    }

    #[test]
    fn an_unknown_sheep_answers_not_found() {
        let auth = format!("Bearer {TOKEN}");
        let request = HttpRequest::builder()
            .method("DELETE")
            .uri("/v1/sheep/ghost")
            .header(header::HOST, "127.0.0.1:4000")
            .header(header::AUTHORIZATION, &auth)
            .body(Body::empty())
            .expect("request");
        let response = block(
            api(answering(
                json!({"status": "skipped", "reason": "not-found"}),
            ))
            .oneshot(request),
        )
        .expect("response");
        assert_eq!(response.status(), StatusCode::NOT_FOUND);
    }

    #[test]
    fn a_silent_webview_times_out() {
        let bridge = Arc::new(Bridge::new(|_| true));
        assert_eq!(
            block(bridge.call(json!({"op": "list"}))),
            Err(CallError::Timeout)
        );
    }

    #[test]
    fn a_closed_webview_is_unavailable() {
        let bridge = Arc::new(Bridge::new(|_| false));
        assert_eq!(
            block(bridge.call(json!({"op": "list"}))),
            Err(CallError::Unavailable)
        );
    }

    #[test]
    fn events_reach_subscribers_as_json() {
        let bridge = Bridge::new(|_| true);
        let mut updates = bridge.subscribe();
        bridge.publish(vec![json!({"type": "ball.kicked"})]);
        assert_eq!(
            block(updates.recv()).expect("event"),
            r#"{"type":"ball.kicked"}"#
        );
    }

    fn mcp_post(body: &str) -> HttpRequest<Body> {
        HttpRequest::builder()
            .method("POST")
            .uri("/mcp")
            .header(header::HOST, "127.0.0.1:4000")
            .header(header::AUTHORIZATION, format!("Bearer {TOKEN}"))
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::ACCEPT, "application/json, text/event-stream")
            .header("mcp-protocol-version", "2025-11-25")
            .body(Body::from(body.to_string()))
            .expect("request")
    }

    /// Sends one MCP request and reads the whole answer on the same runtime, since the
    /// stream is produced by a task of that runtime.
    fn mcp(reply: Value, body: &str) -> (StatusCode, String) {
        let request = mcp_post(body);
        block(async move {
            let response = api(answering(reply))
                .oneshot(request)
                .await
                .expect("response");
            let status = response.status();
            let bytes = to_bytes(response.into_body(), 64 * 1024)
                .await
                .expect("body");
            (status, String::from_utf8(bytes.to_vec()).expect("utf8"))
        })
    }

    #[test]
    fn mcp_offers_the_six_sheep_tools() {
        let body = r#"{"jsonrpc":"2.0","id":1,"method":"tools/list"}"#;
        let (status, text) = mcp(json!({"status": "roster", "sheep": []}), body);
        assert_eq!(status, StatusCode::OK);
        for name in [
            "sheep_list",
            "sheep_add",
            "sheep_remove",
            "sheep_act",
            "sheep_say",
            "sheep_status",
        ] {
            assert!(text.contains(name), "missing tool {name} in {text}");
        }
    }

    #[test]
    fn mcp_list_call_goes_through_the_bridge() {
        let body = r#"{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"sheep_list","arguments":{}}}"#;
        let (status, text) = mcp(json!({"status": "roster", "sheep": [{"id": "s1"}]}), body);
        assert_eq!(status, StatusCode::OK);
        assert!(text.contains("s1"), "{text}");
    }

    #[test]
    fn mcp_join_gives_the_agent_its_own_sheep() {
        let body = r#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"sheep_join","arguments":{"agent":"Claude"}}}"#;
        let (status, text) = mcp(json!({"status": "done", "id": "s2"}), body);
        assert_eq!(status, StatusCode::OK);
        assert!(text.contains("s2") && text.contains("joined"), "{text}");
    }

    #[test]
    fn mcp_refuses_without_the_token() {
        let request = HttpRequest::builder()
            .method("POST")
            .uri("/mcp")
            .header(header::HOST, "127.0.0.1:4000")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                r#"{"jsonrpc":"2.0","id":1,"method":"tools/list"}"#,
            ))
            .expect("request");
        let response =
            block(api(answering(json!({"status": "roster", "sheep": []}))).oneshot(request))
                .expect("response");
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }
}
