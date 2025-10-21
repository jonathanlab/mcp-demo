import { query } from "@anthropic-ai/claude-code";
import {
    logExecutionResult,
    logMcpServerStatus,
    renderAssistantMessage,
    TodoTracker,
} from "./utils";
import { createMcpServers, loadConfig } from "./config";
import { BUG_FIX_TASK_PROMPT, BUG_FIXING_SYSTEM_PROMPT } from "./prompts";

const config = loadConfig();
const mcpServers = createMcpServers(config);

async function* createAgentTask() {
    yield {
        type: "user" as const,
        message: {
            role: "user" as const,
            content: BUG_FIX_TASK_PROMPT,
        },
        parent_tool_use_id: null,
        session_id: "bug-fix-session",
    };
}

async function runAgent() {
    const agentConfig = {
        prompt: createAgentTask(),
        options: {
            mcpServers,
            strictMcpConfig: true,
            model: "claude-sonnet-4-20250514",
            cwd: "../frontend", // Point it to wherever, or run this code as a package inside a project.
            permissionMode: "bypassPermissions" as const, // Do not do this in production.
            appendSystemPrompt: BUG_FIXING_SYSTEM_PROMPT,
        },
    };

    return query(agentConfig);
}

const tracker = new TodoTracker(); // Used for rendering the assistant todo's tool.

async function main() {
    console.log("Starting Bug-Fixing Agent...\n");

    const result = await runAgent();

    for await (const message of result) {
        switch (message.type) {
            case "system":
                if (message.subtype === "init") {
                    logMcpServerStatus(message);
                }
                break;

            case "assistant": {
                const content = renderAssistantMessage(
                    message.message.content,
                    tracker,
                );

                if (content) {
                    console.log("Agent:", content, "\n");
                }

                break;
            }

            case "result":
                logExecutionResult(message);
                break;
        }
    }
}

main().catch(console.error);
