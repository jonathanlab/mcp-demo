import type {
    BetaContentBlock,
    BetaToolUseBlock,
} from "@anthropic-ai/sdk/resources/beta.mjs";

interface Todo {
    content: string;
    status: "pending" | "in_progress" | "completed";
    activeForm: string;
}

export class TodoTracker {
    private todos: Todo[] = [];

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
                      ? "🔄"
                      : "-";
            const text =
                todo.status === "in_progress" ? todo.activeForm : todo.content;
            console.log(`${index + 1}. ${icon} ${text}`);
        });
        console.log("\n");
    }

    trackToolUse(block: BetaToolUseBlock) {
        const input = block.input as { todos: Todo[] };
        this.todos = input.todos;
        this.displayProgress();
    }
}

export function renderAssistantMessage(
    message: BetaContentBlock[],
    tracker: TodoTracker,
): string {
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

interface McpServer {
    status: string;
    [key: string]: unknown;
}

interface McpStatusMessage {
    mcp_servers: McpServer[];
    [key: string]: unknown;
}

export function logMcpServerStatus(message: McpStatusMessage) {
    const failedServers = message.mcp_servers.filter(
        (server) => server.status !== "connected",
    );
    if (failedServers.length > 0) {
        console.warn("�  Failed connections:", failedServers);
    } else {
        console.log(" All MCP servers connected\n");
    }
}

interface ExecutionResultMessage {
    subtype: string;
    [key: string]: unknown;
}

export function logExecutionResult(message: ExecutionResultMessage) {
    if (message.subtype === "error_during_execution") {
        console.error("L Execution failed");
    } else {
        console.log("\n( Task completed successfully!\n");
    }
}
