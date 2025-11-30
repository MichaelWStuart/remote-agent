# Remote Agent

Control Claude Code CLI from your phone via a web browser.

## Install

```bash
# Prerequisites
# - Node.js >= 20
# - pnpm
# - ngrok CLI (authenticated)
# - Claude Code CLI

# Clone and install
git clone https://github.com/MichaelWStuart/remote-agent.git
cd remote-agent
pnpm install

# Copy env file
cp .env.example .env
# Edit .env and add a SESSION_SECRET (any random string)

# Build
pnpm build
```

## Run

From any project directory you want Claude to work in:

```bash
node ~/remote-agent/dist/server/index.js --agent claude
```

This starts a server and creates an ngrok tunnel. Copy the URL it prints and open it in your phone's browser.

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
