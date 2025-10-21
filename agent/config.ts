import type { McpServerConfig } from "@anthropic-ai/claude-code";

export interface AppConfig {
    posthogApiKey: string;
    githubToken: string;
}

export function loadConfig(): AppConfig {
    const posthogApiKey = process.env.POSTHOG_PERSONAL_API_KEY || "";
    const githubToken = process.env.GITHUB_PERSONAL_ACCESS_TOKEN || "";

    if (!posthogApiKey || !githubToken) {
        throw new Error("Missing required API keys");
    }

    return { posthogApiKey, githubToken };
}

export function createMcpServers(config: AppConfig): Record<string, McpServerConfig> {
    return {
        posthog: {
            type: "stdio",
            command: "npx",
            args: [
                "-y",
                "mcp-remote@latest",
                "https://mcp.posthog.com/sse?features=workspace,error-tracking,insights",
                "--header",
                `Authorization:Bearer ${config.posthogApiKey}`,
            ],
        },
        github: {
            type: "http",
            url: "https://api.githubcopilot.com/mcp/",
            headers: {
                Authorization: `Bearer ${config.githubToken}`,
                "X-MCP-Toolsets": "issues,pull_requests",
            },
        },
    };
}
