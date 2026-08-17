# 🎨 Real-Time Collaborative Drawing Canvas

A real-time multi-user drawing application built using **Vanilla TypeScript, HTML5 Canvas, Node.js, and WebSockets**.

Multiple users can join the same room and draw simultaneously. Drawing operations, cursor positions, user presence, and undo/redo state are synchronized in real time.

---

## 🚀 Features

### Drawing

- 🖌️ Brush tool
- 🧹 Eraser tool
- 🎨 Color selection
- 📏 Adjustable stroke width
- ✏️ Smooth pointer-based drawing
- 📱 Mouse and touch support

### Real-Time Collaboration

- 👥 Multiple users can work on the same canvas
- ⚡ Drawing appears in real time
- 🔵 See other users' cursor positions
- 🏷️ Cursor displays the user's name
- 🟢 User count / connection status
- 🏠 Room-based collaboration

### Canvas State

- ↩️ Global undo
- ↪️ Global redo
- 🔄 Synchronized canvas state
- ⚡ Local drawing for low perceived latency

### Reliability

- WebSocket connection handling
- Invalid message handling
- Pointer cancellation handling
- Canvas resizing support
- High-DPI display support

---

# 🛠️ Technology Stack

## Frontend

- HTML5
- CSS3
- Vanilla TypeScript
- HTML5 Canvas API
- Pointer Events API

## Backend

- Node.js
- TypeScript
- WebSocket (`ws`)
- HTTP server

No frontend frameworks or drawing libraries are used.

---

# 📁 Project Structure

```text
collaborative-canvas/
│
├── client/
│   ├── index.html
│   ├── style.css
│   ├── canvas.ts
│   ├── websocket.ts
│   └── main.ts
│
├── server/
│   ├── server.ts
│   ├── rooms.ts
│   └── drawing-state.ts
│
├── dist/
│
├── package.json
├── tsconfig.json
├── README.md
└── ARCHITECTURE.md