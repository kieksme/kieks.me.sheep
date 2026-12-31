//! One sheep per agent session. An agent joins with its own label and gets a sheep for it.
//! A sheep whose agent has been silent for `IDLE` leaves the flock.

use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// How long an agent may stay silent before its sheep leaves.
pub const IDLE: Duration = Duration::from_secs(30 * 60);

struct Session {
    sheep: String,
    seen: Instant,
}

#[derive(Default)]
pub struct Sessions(Mutex<HashMap<String, Session>>);

impl Sessions {
    /// The sheep of this agent, if it has one. Refreshes the idle clock.
    pub fn touch(&self, agent: &str) -> Option<String> {
        let mut map = self.lock();
        let session = map.get_mut(agent)?;
        session.seen = Instant::now();
        Some(session.sheep.clone())
    }

    /// Any call that names a sheep counts as activity for the agent that owns it.
    pub fn touch_sheep(&self, sheep: &str) {
        let now = Instant::now();
        for session in self.lock().values_mut() {
            if session.sheep == sheep {
                session.seen = now;
            }
        }
    }

    pub fn remember(&self, agent: &str, sheep: &str) {
        self.lock().insert(
            agent.to_string(),
            Session {
                sheep: sheep.to_string(),
                seen: Instant::now(),
            },
        );
    }

    /// Ends the session and returns its sheep, if there was one.
    pub fn forget(&self, agent: &str) -> Option<String> {
        self.lock().remove(agent).map(|session| session.sheep)
    }

    /// Ends every session silent for longer than `IDLE` at `now`, and returns their sheep.
    pub fn expired(&self, now: Instant) -> Vec<String> {
        let mut map = self.lock();
        let mut gone = Vec::new();
        map.retain(|_, session| {
            let idle = now.saturating_duration_since(session.seen) > IDLE;
            if idle {
                gone.push(session.sheep.clone());
            }
            !idle
        });
        gone
    }

    fn lock(&self) -> MutexGuard<'_, HashMap<String, Session>> {
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_agent_keeps_its_sheep_until_forgotten() {
        let sessions = Sessions::default();
        assert_eq!(sessions.touch("claude"), None);
        sessions.remember("claude", "s2");
        assert_eq!(sessions.touch("claude").as_deref(), Some("s2"));
        assert_eq!(sessions.forget("claude").as_deref(), Some("s2"));
        assert_eq!(sessions.touch("claude"), None);
    }

    #[test]
    fn a_silent_agent_loses_its_sheep_after_the_idle_time() {
        let sessions = Sessions::default();
        sessions.remember("claude", "s2");
        let start = Instant::now();
        assert!(sessions
            .expired(start + IDLE - Duration::from_secs(1))
            .is_empty());
        assert_eq!(
            sessions.expired(start + IDLE + Duration::from_secs(1)),
            vec!["s2".to_string()]
        );
        assert_eq!(sessions.touch("claude"), None);
    }

    #[test]
    fn using_the_sheep_keeps_it_from_expiring() {
        let sessions = Sessions::default();
        sessions.remember("claude", "s2");
        sessions.touch_sheep("s2");
        assert!(sessions
            .expired(Instant::now() + IDLE - Duration::from_secs(1))
            .is_empty());
    }

    #[test]
    fn touching_keeps_the_sheep_from_expiring() {
        let sessions = Sessions::default();
        sessions.remember("claude", "s2");
        assert_eq!(sessions.touch("claude").as_deref(), Some("s2"));
        // Just before the idle time counted from the touch, the sheep still stays
        assert!(sessions
            .expired(Instant::now() + IDLE - Duration::from_secs(1))
            .is_empty());
    }
}
