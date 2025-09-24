import {
    type HookInput,
    type McpServerConfig,
    query,
} from "@anthropic-ai/claude-code";
import type {
    BetaContentBlock,
    BetaToolUseBlock,
} from "@anthropic-ai/sdk/resources/beta.mjs";

const POSTHOG_API_KEY = process.env.POSTHOG_PERSONAL_API_KEY || "";
const GITHUB_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN || "";

if (!POSTHOG_API_KEY || !GITHUB_TOKEN) {
    throw new Error("Missing required API keys");
}

const mcpServers: Record<string, McpServerConfig> = {
    posthog: {
        type: "stdio",
        command: "npx",
        args: [
            "-y",
            "mcp-remote@latest",
            "https://mcp.posthog.com/sse?features=workspace,error-tracking,insights",
            "--header",
            `Authorization:Bearer ${POSTHOG_API_KEY}`,
        ],
    },
    github: {
        type: "http",
        url: "https://api.githubcopilot.com/mcp/",
        headers: {
            Authorization: `Bearer ${GITHUB_TOKEN}`,
            "X-MCP-Toolsets": "issues,pull_requests",
        },
    },
};

async function* createAgentTask() {
    yield {
        type: "user" as const,
        message: {
            role: "user" as const,
            content: "Find and fix all active errors from the last 24 hours.",
        },
        parent_tool_use_id: null,
        session_id: "bug-fix-session",
    };
}

const systemPrompt = `
You are an autonomous bug-fixing agent.

## Your Mission

1. Query PostHog for errors from the last 24 hours (include test accounts for demo)
2. For each error found:
   - Locate the bug in the codebase
   - Implement a fix
   - Create a pull request

## PR Creation Process
1. Analyze the current git state (status, diff, history)
2. Create a feature branch for the fix
3. Push changes and create PR via GitHub MCP
4. Return to main branch when complete

## PR Format
## Summary
- Brief description of the bug and fix

## Test Plan
- Steps to verify the fix works

Note: Skip bugs you cannot resolve. Use GitHub MCP for all GitHub operations.
`;

async function runBugFixingAgent() {
    const agentConfig = {
        prompt: createAgentTask(),
        options: {
            mcpServers,
            strictMcpConfig: true,
            model: "claude-sonnet-4-20250514",
            cwd: "../frontend",
            permissionMode: "bypassPermissions" as const,
            appendSystemPrompt: systemPrompt,
            hooks: {
                PreToolUse: [
                    {
                        hooks: [
                            async (input: HookInput) => {
                                if ("tool_name" in input) {
                                    console.log(
                                        `🔧 Using tool: ${input.tool_name}`,
                                    );
                                }
                                return { continue: true };
                            },
                        ],
                    },
                ],
                PostToolUse: [
                    {
                        hooks: [
                            async (input: HookInput) => {
                                if ("tool_name" in input) {
                                    console.log(
                                        `✅ Completed: ${input.tool_name}`,
                                    );
                                }
                                return { continue: true };
                            },
                        ],
                    },
                ],
            },
        },
    };

    return query(agentConfig);
}

class TodoTracker {
    private todos: any[] = [];

    displayProgress() {
        if (this.todos.length === 0) return;

        const completed = this.todos.filter(
            (t) => t.status === "completed",
        ).length;
        const inProgress = this.todos.filter(
            (t) => t.status === "in_progress",
        ).length;
        const total = this.todos.length;

        console.log(`\nProgress: ${completed}/${total} completed`);
        console.log(`Currently working on: ${inProgress} task(s)\n`);

        this.todos.forEach((todo, index) => {
            const icon =
                todo.status === "completed"
                    ? "✅"
                    : todo.status === "in_progress"
                      ? "🔧"
                      : "❌";
            const text =
                todo.status === "in_progress" ? todo.activeForm : todo.content;
            console.log(`${index + 1}. ${icon} ${text}`);
        });
        console.log("\n");
    }

    trackToolUse(block: BetaToolUseBlock) {
        this.todos = block.input.todos;
        this.displayProgress();
    }
}

const tracker = new TodoTracker();

function renderAssistantMessage(message: BetaContentBlock[]): string {
    const content = message.map((block) => {
        switch (block.type) {
            case "text":
                return block.text;
            case "tool_use":
                if (block.name === "TodoWrite") {
                    tracker.trackToolUse(block);
                    return "";
                }
                return `[Tool: ${block.name}(${JSON.stringify(block.input, null, 2)})]`;
            case "thinking":
                return `[Thinking: ${block.thinking}]`;
            default:
                return JSON.stringify(block);
        }
    });
    return content.join("\n");
}

async function main() {
    console.log("Starting Bug-Fixing Agent...\n");
    const result = await runBugFixingAgent();

    for await (const message of result) {
        switch (message.type) {
            case "system":
                if (message.subtype === "init") {
                    const failedServers = message.mcp_servers.filter(
                        (server) => server.status !== "connected",
                    );
                    if (failedServers.length > 0) {
                        console.warn("⚠️  Failed connections:", failedServers);
                    } else {
                        console.log("✅ All MCP servers connected\n");
                    }
                }
                break;

            case "assistant": {
                const content = renderAssistantMessage(message.message.content);
                content && console.log("Agent:", content, "\n");
                break;
            }

            case "result":
                if (message.subtype === "error_during_execution") {
                    console.error("❌ Execution failed");
                } else {
                    console.log("\n✨ Task completed successfully!\n");
                }
                break;
        }
    }
}

main().catch(console.error);
