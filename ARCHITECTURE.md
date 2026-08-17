# Collaborative Drawing Canvas — Architecture

## 1. Overview

Collaborative Canvas is a real-time multi-user drawing application built using:

- Vanilla TypeScript
- HTML5 Canvas API
- Node.js
- WebSocket (`ws`)
- HTML/CSS

Users can join the same room and draw simultaneously. Drawing operations and cursor positions are synchronized in real time.

---

# 2. System Architecture

```text
                    ┌─────────────────────┐
                    │     Node.js Server   │
                    │                     │
                    │  HTTP + WebSocket   │
                    │                     │
                    │   Room Management   │
                    │   Drawing State     │
                    └──────────┬──────────┘
                               │
                    WebSocket Connection
                               │
             ┌─────────────────┴─────────────────┐
             │                                   │
      ┌──────▼──────┐                     ┌──────▼──────┐
      │   Client 1  │                     │   Client 2  │
      │              │                     │              │
      │ Canvas       │                     │ Canvas       │
      │ TypeScript   │                     │ TypeScript   │
      │ WebSocket    │                     │ WebSocket    │
      └──────────────┘                     └──────────────┘


      dataflow:
      User Pointer Event
       ↓
Canvas pointerdown / pointermove / pointerup
       ↓
Collect drawing points
       ↓
Create DrawingOperation
       ↓
WebSocket
       ↓
Node.js Server
       ↓
Store operation
       ↓
Broadcast to connected users
       ↓
Remote clients receive operation
       ↓
Canvas redraw


