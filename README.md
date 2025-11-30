# Remote Agent

Control Claude Code CLI from your phone. Start Claude on your laptop, leave, and keep coding from anywhere via ngrok tunnel.

## Install

```bash
# Prerequisites
# - Node.js >= 20
# - pnpm
# - ngrok CLI (authenticated)
# - Claude Code CLI

# Clone and install
git clone <repo-url>
cd remote-agent
pnpm install

# Copy env file
cp .env.example .env
# Edit .env and add a SESSION_SECRET (any random string)

# Build
pnpm build
```

## Run

```bash
node dist/server/index.js
```

This starts a server on port 4123 and creates an ngrok tunnel. Open the printed URL on your phone.

## How It Works

```
Phone Browser <--WebSocket--> Node.js Server <--PTY--> Claude Code CLI
                                   |
                              ngrok tunnel
```

1. **Server** spawns Claude Code in a PTY (pseudo-terminal) using `node-pty`
2. **Headless xterm.js** on the server processes all terminal escape codes and tracks screen state
3. **Snapshots** of the terminal are sent to connected clients every 150ms when active
4. **Client** displays snapshots as plain text with native scrolling and text selection
5. **Loading indicator** shows when Claude is actively outputting

The key insight: instead of streaming raw terminal data (which breaks due to cursor movement/redraws), we render the terminal server-side and send screen snapshots. This gives you a clean, readable view of exactly what the terminal shows.

## License

MIT
