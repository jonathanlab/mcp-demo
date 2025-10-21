import type {
    BetaContentBlock,
    BetaToolUseBlock,
} from "@anthropic-ai/sdk/resources/beta.mjs";

export interface Todo {
    content: string;
    status: "pending" | "in_progress" | "completed";
    activeForm: string;
}

export interface McpServer {
    status: string;
    [key: string]: unknown;
}

export interface McpStatusMessage {
    mcp_servers: McpServer[];
    [key: string]: unknown;
}

export interface ExecutionResultMessage {
    subtype: string;
    [key: string]: unknown;
}

export type { BetaContentBlock, BetaToolUseBlock };
