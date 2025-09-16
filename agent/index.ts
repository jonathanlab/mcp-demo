import { type McpServerConfig, query } from "@anthropic-ai/claude-code";

// const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
// if (!ANTHROPIC_API_KEY) {
//     throw new Error("ANTHROPIC_API_KEY is not set");
// }

const POSTHOG_PERSONAL_API_KEY = process.env.POSTHOG_PERSONAL_API_KEY;
if (!POSTHOG_PERSONAL_API_KEY) {
    throw new Error("POSTHOG_PERSONAL_API_KEY is not set");
}

const GITHUB_PERSONAL_ACCESS_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN;
if (!GITHUB_PERSONAL_ACCESS_TOKEN) {
    throw new Error("GITHUB_PERSONAL_ACCESS_TOKEN is not set");
}

const MCP_CONFIG: Record<string, McpServerConfig> = {
    posthog: {
        type: "stdio",
        command: "npx",
        args: [
            "-y",
            "mcp-remote@latest",
            "https://mcp.posthog.com/sse?features=workspace,error-tracking,insights",
            "--header",
            `Authorization:Bearer ${POSTHOG_PERSONAL_API_KEY}`,
        ],
    },
    github: {
        type: "http",
        url: "https://api.githubcopilot.com/mcp/",
        headers: {
            Authorization: `Bearer ${GITHUB_PERSONAL_ACCESS_TOKEN}`,
            "X-MCP-Toolsets": "issues,pull_requests",
        },
    },
};

async function* generateMessages() {
    yield {
        type: "user" as const,
        message: {
            role: "user" as const,
            content: `Retrieve errors and fix them.`,
        },
        parent_tool_use_id: null,
        session_id: "agent-session",
    };
}

const systemPrompt = `
You are a helpful assistant that can help with fixing bugs in a GitHub repository.
You'll discover bugs by querying PostHog for the active errors in the last 24 hours, for testing purposes, do not filter test accounts.

For each error, you'll do the following:

- Find the bug.
- Fix the bug.
- Create a separate PR for each bug.

If you can't resolve the bug, don't do anything.

### PR creation workflow:

  1. First, run these commands in parallel to understand the current state:
    - git status - see untracked files
    - git diff - see staged/unstaged changes
    - Check if branch tracks remote and needs pushing
    - git log and git diff [base-branch]...HEAD - understand full commit history since branch diverged
  2. Analyze all changes that will be included in the PR (not just latest commit, but ALL commits)
  3. Then run in parallel:
    - Create new branch if needed
    - Push to remote with -u flag if needed
    - Create PR using GitHub MCP server with a semantic commit title and this format for the description:

  ## Summary
  <1-3 bullet points>

  ## Test plan
  [Checklist of TODOs for testing the pull request...]
 
  4. Checkout to the base branch once done.

  Important notes:
  - You'll use the GitHub MCP server for all GitHub tasks.
  - You won't use the gh command via Bash tool for all GitHub tasks.
  - You never update git config
  - You return the PR URL when done
  - You use a HEREDOC to pass the body to ensure correct formatting
`;

const result = await query({
    prompt: generateMessages(),
    options: {
        mcpServers: MCP_CONFIG,
        strictMcpConfig: true,
        model: "claude-sonnet-4-20250514",
        cwd: "../frontend",
        permissionMode: "bypassPermissions",
        appendSystemPrompt: systemPrompt,
        hooks: {
            PreToolUse: [
                {
                    hooks: [
                        async (input, toolUseId, { signal }) => {
                            if (input.hook_event_name === "PreToolUse") {
                                console.log(`Tool request: ${input.tool_name}`);

                                // Parse and validate tool input yourself
                                if (input.tool_name === "Bash") {
                                }
                            }

                            return { continue: true };
                        },
                    ],
                },
            ],

            PostToolUse: [
                {
                    hooks: [
                        async (input, toolUseId, { signal }) => {
                            if (input.hook_event_name === "PostToolUse") {
                                console.log(
                                    `Tool completed: ${input.tool_name}`,
                                );
                                // Log or audit tool results
                            }
                            return { continue: true };
                        },
                    ],
                },
            ],
        },
    },
});

for await (const message of result) {
    if (message.type === "system" && message.subtype === "init") {
        const failedServers = message.mcp_servers.filter(
            (s) => s.status !== "connected",
        );

        if (failedServers.length > 0) {
            console.warn("Failed to connect:", failedServers);
        }
    }

    if (message.type === "assistant") {
        console.log(JSON.stringify(message.message.content, null, 2));
    }

    if (
        message.type === "result" &&
        message.subtype === "error_during_execution"
    ) {
        console.error("Execution failed");
    }

    if (message.type === "result" && message.subtype === "success") {
        console.log(message.result);

        console.log("\n=== Usage Information ===");
        console.log("Total cost (USD):", message.total_cost_usd);
        console.log("Duration (ms):", message.duration_ms);
        console.log("API Duration (ms):", message.duration_api_ms);
        console.log("\nToken usage:", message.usage);

        console.log("\nModel usage breakdown:");
        for (const [modelName, modelUsage] of Object.entries(
            message.modelUsage,
        )) {
            console.log(`\n${modelName}:`);
            console.log("  Input tokens:", modelUsage.inputTokens);
            console.log("  Output tokens:", modelUsage.outputTokens);
            console.log(
                "  Cache read tokens:",
                modelUsage.cacheReadInputTokens,
            );
            console.log(
                "  Cache creation tokens:",
                modelUsage.cacheCreationInputTokens,
            );
            console.log("  Web search requests:", modelUsage.webSearchRequests);
            console.log("  Cost (USD):", modelUsage.costUSD);
        }
    }
}
