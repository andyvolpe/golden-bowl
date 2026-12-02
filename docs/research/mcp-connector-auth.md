# MCP connector auth and stateless Streamable HTTP on Netlify

Researched 2026-12-02 against primary sources only (Anthropic/Claude docs and support, modelcontextprotocol.io spec, the `modelcontextprotocol/typescript-sdk` repo, docs.netlify.com).

## Answers

**Q1. Custom connector auth in the Claude apps.** OAuth is not the only option. The "Add custom connector" dialog has three parts: **Authentication** ("Sign in now", "Sign in when needed", "No sign-in"), **OAuth client** ("Use Claude's published identity", "Register automatically", "Use your own OAuth client"), and **Request headers**, where the owner stores a fixed credential such as an `Authorization: Bearer ...` or `x-api-key` header that Claude sends on every request. A server that only needs a static token is configured as "No sign-in" plus a request header. Two caveats: Claude's docs say request-header auth "is in beta and available to a limited set of organizations", so the section may be absent from a given account, and custom header names outside the standard list (`authorization`, `x-api-key`, `x-auth-token`) need Anthropic approval. Connectors are configured once at the account level (claude.ai web or desktop) and used from every client including the mobile apps, with Claude connecting from Anthropic's cloud, not the phone. Claude Code's `claude mcp add --transport http --header "Authorization: Bearer ..."` is the same idea without the beta gate, and if the header is set Claude Code does not fall back to OAuth. If you do want OAuth instead, the spec's minimum server surface is: Protected Resource Metadata (RFC 9728, MUST), Authorization Server Metadata or OIDC Discovery (MUST), OAuth 2.1 with PKCE S256 advertised via `code_challenge_methods_supported` (clients MUST refuse otherwise), resource indicators (RFC 8707), and a client registration path. Dynamic Client Registration is now only MAY (deprecated in 2026-07-28); a single-user server may hard-code one pre-registered client, which the UI supports via "Use your own OAuth client" with callback `https://claude.ai/api/mcp/auth_callback`.

**Q2. Stateless Streamable HTTP on Netlify Functions.** Yes. In `@modelcontextprotocol/sdk` (v1 line, latest 1.32.2) you pass `sessionIdGenerator: undefined` to `StreamableHTTPServerTransport` (or `WebStandardStreamableHTTPServerTransport`, whose `handleRequest(req: Request): Promise<Response>` matches Netlify's handler shape) and create a fresh server plus transport per request; the SDK throws if a stateless transport is reused. `enableJsonResponse: true` makes the server answer POSTs with plain JSON instead of an SSE stream. Caveats: with no session there is no standalone GET stream, so server-initiated notifications and requests not tied to an in-flight request have nowhere to go (the SDK silently drops them unless an `eventStore` is set, and the stateless example returns 405 for GET and DELETE); resumability needs sessions. Netlify synchronous functions have a fixed 60 second limit and do support streaming (`ReadableStream` body, 20 MB cap, same 60 second limit), so request-scoped SSE is viable but a long-lived standalone stream is not. JSON response mode is the safer default on Netlify. Note that spec revision 2026-07-28 removed sessions and the GET stream from Streamable HTTP entirely, so stateless-per-POST is now the protocol's own shape and the SDK v2 handler is stateless by default.

## Evidence: Q1

**Claim: the dialog offers "No sign-in" plus request headers for API keys and bearer tokens.**
Source: https://claude.com/docs/connectors/custom/add-unlisted (section "Choose authentication settings")
Quote: "**No sign-in**: anyone with access to the server URL can use the connector. If the server uses an API key, choose **No sign-in** and add the key under **Request headers**. Claude stores the key as the connector's credential"

**Claim: a bearer token goes in an `Authorization` request header, entered with the scheme.**
Source: https://claude.com/docs/connectors/custom/add-unlisted (section "Authenticate with request headers")
Quote: "If your MCP server authenticates with an API key, bearer token, or other fixed credential instead of OAuth, configure it in the **Request headers** section of the **Add custom connector** dialog. Claude stores each header value securely, doesn't show it again after you save, and sends it on every request to your server."
Quote: "The list offers standard authentication and routing header names such as `authorization`, `x-api-key`, and `x-auth-token`, which every connector can use."
Quote: "For an `Authorization` header, include the scheme in the value ... `Bearer your-token` | `Authorization: Bearer your-token`"

**Claim: request-header auth is gated as a beta, and custom names need approval.**
Source: https://claude.com/docs/connectors/custom/add-unlisted
Quote: "Request header authentication is in beta and available to a limited set of organizations. If you don't see the **Request headers** section in the **Add custom connector** dialog, your organization doesn't have access yet."
Quote: "Anthropic reviews and approves each custom header name before Claude sends it to a third-party server. ... If you enter a header name that isn't approved, Claude rejects the save with an error."

**Claim: the support article describes the same three settings.**
Source: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
Quote: "Under Authentication, choose how people connect to the server: 'Sign in now,' 'Sign in when needed,' or 'No sign in.'"
Quote: "Under Request headers, add fixed credentials such as API keys that Claude sends on every request if your MCP server authenticates with an API key, bearer token, or other fixed credential instead of OAuth. ... If that's the only credential, choose 'No sign in' under Authentication."

**Claim: the OAuth path supports a pre-registered client id and secret.**
Source: same support article
Quote: "Choose 'Use your own OAuth client' only if the server's documentation says it requires a client you register yourself. Enter both the Client ID and the Client Secret if the server issued a secret, and register https://claude.ai/api/mcp/auth_callback as the redirect URL for that client."

**Claim: connectors are used from mobile, with Claude connecting from Anthropic's cloud.**
Source: same support article (section "Network requirements")
Quote: "Custom connectors using remote MCP are available on Claude, Cowork, and Claude Desktop for users on Free, Pro, Max, Ultra, Team, and Enterprise plans."
Quote: "When you add a custom connector, Claude connects to your remote MCP server from Anthropic's cloud infrastructure, rather than from your local device. This is true across every Claude client, including claude.ai, Claude Desktop, Cowork, and the mobile apps."
Note: neither page states that the "Add custom connector" dialog itself is present in the iOS/Android apps; add it on web or desktop and it is available on the phone.

**Claim: Claude Code accepts a static bearer header and does not fall back to OAuth when one is set.**
Source: https://code.claude.com/docs/en/mcp
Quote: "claude mcp add --transport http secure-api https://api.example.com/mcp \ --header \"Authorization: Bearer your-token\""
Quote: "If you configured `headers.Authorization` for the server and the server rejects that header, Claude Code reports the connection as failed instead of falling back to OAuth."
Quote: "Use `--client-id` to pass your app's client ID. The `--client-secret` flag prompts for the secret with masked input"

**Claim: minimum OAuth server surface per the current spec (2026-07-28).**
Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/index.md
Quote: "Authorization servers **MUST** implement OAuth 2.1 with appropriate security measures for both confidential and public clients."
Quote: "Authorization servers and MCP clients **MAY** support the OAuth 2.0 Dynamic Client Registration Protocol (RFC7591). Note that Dynamic Client Registration is deprecated and retained for backwards compatibility"
Quote: "MCP servers **MUST** implement OAuth 2.0 Protected Resource Metadata (RFC9728)."
Quote: "MCP authorization servers **MUST** provide at least one of the following discovery mechanisms: OAuth 2.0 Authorization Server Metadata (RFC8414), OpenID Connect Discovery 1.0"

**Claim: PKCE is mandatory and must be advertised.**
Source: https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization (identical requirement carried into 2026-07-28 security considerations)
Quote: "MCP clients **MUST** implement PKCE according to OAuth 2.1 Section 7.5.2 and **MUST** verify PKCE support before proceeding with authorization."
Quote: "If `code_challenge_methods_supported` is absent, the authorization server does not support PKCE and MCP clients **MUST** refuse to proceed."

**Claim: a single-user server may hard-code one client.**
Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration.md
Quote: "MCP clients **SHOULD** support an option for static client credentials such as those supplied by a pre-registration flow. This could be: 1. Hardcode a client ID (and, if applicable, client credentials) ... or 2. Present a UI to users that allows them to enter these details"
Quote: "Clients supporting all options **SHOULD** use the following priority order: 1. Use pre-registered client information for the server if the client has it available"

## Evidence: Q2

**Claim: `sessionIdGenerator: undefined` is stateless mode; `enableJsonResponse` switches off SSE.**
Source: https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/1.32.2/src/server/webStandardStreamableHttp.ts (`WebStandardStreamableHTTPServerTransportOptions`; `StreamableHTTPServerTransportOptions` is an alias of it)
Quote (`sessionIdGenerator`): "If not provided, session management is disabled (stateless mode)."
Quote (`enableJsonResponse`): "If true, the server will return JSON responses instead of starting an SSE stream." Default `false`.
Quote (class doc, stateless): "No Session ID is included in any responses" and "No session validation is performed".
Quote (`eventStore`): "If provided, resumability will be enabled, allowing clients to reconnect and resume messages"

**Claim: one transport per request; the SDK enforces it.**
Source: same file
Quote: "// In stateless mode (no sessionIdGenerator), each request must use a fresh transport. // Reusing a stateless transport causes message ID collisions between clients." Error: "Stateless transport cannot be reused across requests. Create a new transport per request."
Quote: "export class WebStandardStreamableHTTPServerTransport implements Transport {" with "async handleRequest(req: Request, options?: HandleRequestOptions): Promise<Response>"

**Claim: the official stateless example sets `sessionIdGenerator: undefined` and rejects GET and DELETE.**
Source: https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/1.32.2/src/examples/server/simpleStatelessStreamableHttp.ts
Quote: "new StreamableHTTPServerTransport({ sessionIdGenerator: undefined" ; GET and DELETE handlers: "res.writeHead(405).end(" with "message: 'Method not allowed.'"

**Claim: server-initiated messages with no related request are dropped when no standalone stream exists.**
Source: webStandardStreamableHttp.ts `send()`
Finding: a message with no `relatedRequestId` and no open standalone SSE stream is stored only if an `eventStore` is configured, otherwise `send()` returns silently. Comment: "Stream is disconnected - event is stored for replay, nothing more to do."
Source: https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/1.32.2/README.md
Quote (examples table): stateless server "No session tracking; good for simple API-style servers"; JSON mode "Streamable HTTP with JSON responses only and limited notifications".

**Claim: the spec allows JSON-only POST responses and 405 on GET, and makes sessions optional (2025-06-18, the revision v1 implements).**
Source: https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
Quote: "If the input is a JSON-RPC *request*, the server **MUST** either return `Content-Type: text/event-stream`, to initiate an SSE stream, or `Content-Type: application/json`, to return one JSON object. The client **MUST** support both these cases."
Quote: "The server **MUST** either return `Content-Type: text/event-stream` in response to this HTTP GET, or else return HTTP 405 Method Not Allowed"
Quote: "A server using the Streamable HTTP transport **MAY** assign a session ID at initialization time"

**Claim: the 2026-07-28 revision removed sessions and the GET stream.**
Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
Quote: "Revision 2026-07-28 changed the behavior of Streamable HTTP. ... Removal of the GET stream endpoint. Removal of protocol-level sessions."
Quote: "HTTP GET or DELETE to the MCP endpoint: respond with `405 Method Not Allowed`."
Source: https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/main/docs/serving/sessions-state-scaling.md (SDK v2)
Quote: "builds a fresh server instance from your factory for every HTTP request and holds nothing between requests"

**Claim: Netlify synchronous functions have a 60 second limit and support streaming.**
Source: https://docs.netlify.com/build/functions/configuration.md ("Default values" table)
Quote: "Synchronous execution limit | 60 seconds | No" and "Streamed response payload | 20 MB | No"
Source: https://docs.netlify.com/build/functions/api.md ("Streaming responses")
Quote: "To stream a response, return a `ReadableStream` as the `body` of the `Response`."
Quote: "Streaming functions have a 60-second execution limit and a 20 MB response size limit."
Note: the older 10 second figure applies only to the deprecated Lambda compatibility mode (https://docs.netlify.com/build/functions/lambda-compatibility.md: "Lambda compatibility mode is deprecated. As of **July 1, 2027**, deploys containing functions in this mode will no longer be accepted.").

## What this decides

- **Does the phone path need OAuth? No.** The connector is added at the account level with "No sign-in" plus an `Authorization: Bearer <token>` request header, and the mobile apps use it through Anthropic's cloud. Confidence: high that the mechanism exists and is documented; medium that it is enabled for this account today, because the docs call it a beta for "a limited set of organizations". Check the dialog for a **Request headers** section (possibly under **Advanced**). If it is missing, the fallback is OAuth with one hard-coded pre-registered client, which the UI supports.
- **Does stateless Streamable HTTP work on Netlify Functions? Yes.** Use `sessionIdGenerator: undefined`, a new server and transport per invocation, and `enableJsonResponse: true`; return 405 for GET and DELETE. Accept that server-initiated notifications outside a request are not deliverable and that tool calls must finish inside 60 seconds. Request-scoped SSE is possible within the same limit but adds nothing for a single-user tool server. Confidence: high.
