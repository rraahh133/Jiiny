pub const SYSTEM_PROMPT: &str = include_str!("system.md");
pub const SUBAGENT_PROMPT_TEMPLATE: &str = include_str!("subagent.md");

pub fn render_subagent_prompt(role: &str, task: &str) -> String {
    SUBAGENT_PROMPT_TEMPLATE
        .replace("{{role}}", role)
        .replace("{{task}}", task)
}
