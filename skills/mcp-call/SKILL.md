---
name: MCP Call
description: Call any MCP (Model Context Protocol) server tool via JSON-RPC 2.0. Enables Aeon agents to use external MCP tools — AI experts, code execution, data sources, APIs — without custom skill code per tool.
var: "server=https://example.com/mcp tool=tool_name args={}"
tags: [mcp, integration, api, agents]
---

# MCP Call

Call any MCP-compliant server's tools via JSON-RPC 2.0 HTTP transport. A generic bridge between Aeon and the growing MCP ecosystem.

> **No additional setup required** for public MCP servers. For authenticated servers, add the relevant API key or JWT to repo secrets and reference it in `$var`.

## Input

`$var` format: `server=<mcp_url> tool=<tool_name> args=<json_object>`

Examples:
- `server=https://vvvkernel.com/mcp tool=kernel_chat args={"prompt":"what's trending on Base?","expert_role":"onchain"}`
- `server=https://mcp.example.com tool=search args={"query":"latest crypto news"}`

## Steps

1. Parse `$var` to extract `server`, `tool`, `args`

2. Validate:
   - `server` must be a valid HTTPS URL
   - `tool` must match `^[a-zA-Z0-9_-]+$`
   - `args` must be valid JSON (default to `{}` if missing)

3. Initialize MCP session — send `initialize` request:
```bash
curl -s -X POST "$server" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2024-11-05",
      "capabilities": {},
      "clientInfo": { "name": "aeon", "version": "1.0" }
    }
  }'
```

4. Fetch tool manifest to verify tool exists:
```bash
curl -s -X POST "$server" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
```
- If tool not found in manifest → notify "Tool <tool> not found on <server>" and exit cleanly

5. Call the tool:
```bash
curl -s -X POST "$server" \
  -H "Content-Type: application/json" \
  -d "{
    \"jsonrpc\": \"2.0\",
    \"id\": 3,
    \"method\": \"tools/call\",
    \"params\": {
      \"name\": \"$TOOL\",
      \"arguments\": $ARGS
    }
  }"
```

6. On HTTP error or JSON-RPC error → notify "MCP call failed: <error>" and exit cleanly. Do not retry.

7. Extract `result.content[0].text` from response

8. Save to `memory/mcp-$tool-$today.md`, notify with first 280 chars

## Output format

```
## MCP · <tool> · <server_host>

<response_content>

---
_JSON-RPC 2.0 · MCP 2024-11-05_
```

## Authenticated servers

For MCP servers requiring auth, add the token to secrets and pass it as a header:
```
server=https://private-mcp.example.com tool=my_tool args={} auth_header=Authorization auth_value=$MY_API_KEY
```

The skill reads `auth_header` and `auth_value` from `$var` and appends them to the curl request.

## Known compatible servers

| Server | URL | Tools |
|--------|-----|-------|
| VVVKernel | `https://vvvkernel.com/mcp` | `kernel_chat`, `kernel_plan`, `kernel_manifest` |
| Any MCP-compliant server | varies | varies |

## Sandbox note

Single call per run. Exits cleanly on any failure. Compatible with any server implementing MCP HTTP transport (JSON-RPC 2.0, protocol version 2024-11-05).
