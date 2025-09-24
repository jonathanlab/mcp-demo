import {
    type HookInput,
    type McpServerConfig,
    query,
} from "@anthropic-ai/claude-code";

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

async function main() {
    console.log("🚀 Starting Autonomous Bug-Fixing Agent\n");

    const result = await runBugFixingAgent();

    for await (const message of result) {
        const typedMessage = message;

        switch (typedMessage.type) {
            case "system":
                if (typedMessage.subtype === "init") {
                    const failedServers = typedMessage.mcp_servers.filter(
                        (server) => server.status !== "connected",
                    );
                    if (failedServers.length > 0) {
                        console.warn("⚠️  Failed connections:", failedServers);
                    } else {
                        console.log("✅ All MCP servers connected\n");
                    }
                }
                break;

            case "assistant":
                console.log(
                    "🤖 Agent:",
                    JSON.stringify(typedMessage.message.content, null, 2),
                );
                break;

            case "result":
                if (typedMessage.subtype === "error_during_execution") {
                    console.error("❌ Execution failed");
                } else {
                    console.log("\n✨ Task completed successfully!\n");
                }
                break;
        }
    }
}

main().catch(console.error);
