const canvas = document.getElementById("drawingCanvas");
const wrapper = document.getElementById("canvasWrapper");
const ctx = canvas.getContext("2d");
const brushButton = document.getElementById("brushButton");
const eraserButton = document.getElementById("eraserButton");
const colorPicker = document.getElementById("colorPicker");
const selectedColor = document.getElementById("selectedColor");
const widthSlider = document.getElementById("widthSlider");
const widthValue = document.getElementById("widthValue");
const undoButton = document.getElementById("undoButton");
const redoButton = document.getElementById("redoButton");
const userNameInput = document.getElementById("userName");
const roomNameInput = document.getElementById("roomName");
const joinRoomButton = document.getElementById("joinRoomButton");
const usersList = document.getElementById("usersList");
const userCount = document.getElementById("userCount");
const remoteCursors = document.getElementById("remoteCursors");
const connectionDot = document.getElementById("connectionDot");
const connectionText = document.getElementById("connectionText");
const roomDisplay = document.getElementById("roomDisplay");
const activityText = document.getElementById("activityText");
const fpsValue = document.getElementById("fpsValue");
const latencyValue = document.getElementById("latencyValue");
const strokeCount = document.getElementById("strokeCount");
/* ---------------------------------------------------------
   APPLICATION STATE
--------------------------------------------------------- */
let socket = null;
let userId = "";
let userName = localStorage.getItem("collab-name") ||
    `User-${Math.floor(Math.random() * 9000 + 1000)}`;
let roomName = localStorage.getItem("collab-room") ||
    "main";
let myColor = "#2563eb";
let currentTool = "brush";
let currentColor = "#2563eb";
let currentWidth = 5;
let drawing = false;
let currentStroke = null;
let strokes = [];
let remoteUsers = new Map();
let reconnectTimer = null;
let lastCursorSend = 0;
let lastPointerEventTime = 0;
let frameCount = 0;
let fps = 60;
let lastFpsTime = performance.now();
/* ---------------------------------------------------------
   INITIAL UI
--------------------------------------------------------- */
userNameInput.value = userName;
roomNameInput.value = roomName;
selectedColor.textContent = currentColor.toUpperCase();
widthValue.textContent = `${currentWidth}px`;
/* ---------------------------------------------------------
   CANVAS SETUP
--------------------------------------------------------- */
function resizeCanvas() {
    const rect = wrapper.getBoundingClientRect();
    const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * devicePixelRatio);
    canvas.height = Math.floor(rect.height * devicePixelRatio);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    redrawCanvas();
}
window.addEventListener("resize", resizeCanvas);
/* ---------------------------------------------------------
   DRAWING FUNCTIONS
--------------------------------------------------------- */
function clearCanvas() {
    const rect = wrapper.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
}
function drawStroke(stroke) {
    if (stroke.points.length === 0) {
        return;
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = stroke.width;
    if (stroke.tool === "eraser") {
        ctx.globalCompositeOperation =
            "destination-out";
    }
    else {
        ctx.globalCompositeOperation =
            "source-over";
        ctx.strokeStyle = stroke.color;
    }
    const first = stroke.points[0];
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    if (stroke.points.length === 1) {
        ctx.lineTo(first.x + 0.01, first.y + 0.01);
    }
    else {
        for (let i = 1; i < stroke.points.length; i++) {
            const point = stroke.points[i];
            ctx.lineTo(point.x, point.y);
        }
    }
    ctx.stroke();
    ctx.restore();
}
function redrawCanvas() {
    clearCanvas();
    for (const stroke of strokes) {
        drawStroke(stroke);
    }
    strokeCount.textContent =
        String(strokes.length);
}
/* ---------------------------------------------------------
   POINTER COORDINATES
--------------------------------------------------------- */
function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}
/* ---------------------------------------------------------
   POINTER DOWN
--------------------------------------------------------- */
canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    const point = getCanvasPoint(event);
    const stroke = {
        id: createId(),
        userId,
        color: currentColor,
        width: currentWidth,
        tool: currentTool,
        points: [point]
    };
    currentStroke = stroke;
    /*
      Local rendering happens immediately.
      This is client-side prediction:
      the user should not wait for the server
      before seeing their own drawing.
    */
    drawStroke(stroke);
    send({
        type: "stroke-start",
        stroke
    });
    sendCursor(point);
});
/* ---------------------------------------------------------
   POINTER MOVE
--------------------------------------------------------- */
canvas.addEventListener("pointermove", (event) => {
    event.preventDefault();
    const now = performance.now();
    /*
      Cursor updates are throttled to reduce
      unnecessary WebSocket traffic.
    */
    if (now - lastCursorSend >= 33) {
        const point = getCanvasPoint(event);
        sendCursor(point);
        lastCursorSend = now;
    }
    if (!drawing ||
        !currentStroke) {
        return;
    }
    /*
      High-frequency pointer events are handled
      directly for responsive drawing.
    */
    const point = getCanvasPoint(event);
    const lastPoint = currentStroke.points[currentStroke.points.length - 1];
    /*
      Ignore extremely tiny movements.
      This reduces unnecessary points.
    */
    const distance = Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
    if (distance < 1) {
        return;
    }
    currentStroke.points.push(point);
    drawSegment(lastPoint, point, currentStroke);
    /*
      Send only the newest point instead of
      repeatedly sending the complete stroke.
    */
    send({
        type: "stroke-point",
        strokeId: currentStroke.id,
        point
    });
    lastPointerEventTime = now;
});
/* ---------------------------------------------------------
   POINTER UP
--------------------------------------------------------- */
canvas.addEventListener("pointerup", finishStroke);
canvas.addEventListener("pointercancel", finishStroke);
function finishStroke(event) {
    if (!drawing || !currentStroke) {
        return;
    }
    event.preventDefault();
    const stroke = currentStroke;
    drawing = false;
    currentStroke = null;
    strokes.push(stroke);
    send({
        type: "stroke-end",
        stroke
    });
    activityText.textContent =
        "Stroke synchronized";
    redrawCanvas();
}
/* ---------------------------------------------------------
   OPTIMIZED SEGMENT DRAWING
--------------------------------------------------------- */
function drawSegment(from, to, stroke) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = stroke.width;
    if (stroke.tool === "eraser") {
        ctx.globalCompositeOperation =
            "destination-out";
    }
    else {
        ctx.globalCompositeOperation =
            "source-over";
        ctx.strokeStyle = stroke.color;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
}
/* ---------------------------------------------------------
   REMOTE STROKE HANDLING
--------------------------------------------------------- */
function handleRemoteStrokeStart(stroke) {
    if (stroke.userId === userId) {
        return;
    }
    drawStroke(stroke);
}
function handleRemoteStrokePoint(strokeId, point) {
    if (!remoteUsers) {
        return;
    }
    const remoteStroke = remoteLiveStrokes.get(strokeId);
    if (!remoteStroke) {
        return;
    }
    const previous = remoteStroke.points[remoteStroke.points.length - 1];
    remoteStroke.points.push(point);
    drawSegment(previous, point, remoteStroke);
}
function handleRemoteStrokeEnd(stroke) {
    if (stroke.userId === userId) {
        return;
    }
    remoteLiveStrokes.delete(stroke.id);
    strokes.push(stroke);
    redrawCanvas();
}
/*
  Live remote strokes are kept separately from
  completed history.
*/
const remoteLiveStrokes = new Map();
/* ---------------------------------------------------------
   WEBSOCKET
--------------------------------------------------------- */
function connect() {
    if (socket &&
        (socket.readyState === WebSocket.OPEN ||
            socket.readyState === WebSocket.CONNECTING)) {
        return;
    }
    setConnection(false, "Connecting...");
    const protocol = location.protocol === "https:"
        ? "wss:"
        : "ws:";
    const encodedName = encodeURIComponent(userName);
    const encodedRoom = encodeURIComponent(roomName);
    const url = `${protocol}//${location.host}` +
        `/ws?room=${encodedRoom}&name=${encodedName}`;
    socket = new WebSocket(url);
    socket.addEventListener("open", () => {
        setConnection(true, "Connected");
        activityText.textContent =
            `Connected to ${roomName}`;
        if (reconnectTimer !== null) {
            window.clearTimeout(reconnectTimer);
            reconnectTimer = null;
        }
    });
    socket.addEventListener("message", (event) => {
        try {
            const message = JSON.parse(event.data);
            handleServerMessage(message);
        }
        catch (error) {
            console.error("Invalid server message", error);
        }
    });
    socket.addEventListener("close", () => {
        setConnection(false, "Disconnected");
        scheduleReconnect();
    });
    socket.addEventListener("error", (error) => {
        console.error("WebSocket error", error);
    });
}
function scheduleReconnect() {
    if (reconnectTimer !== null) {
        return;
    }
    reconnectTimer =
        window.setTimeout(() => {
            reconnectTimer = null;
            connect();
        }, 1500);
}
function send(message) {
    if (socket &&
        socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
    }
}
/* ---------------------------------------------------------
   SERVER MESSAGE HANDLING
--------------------------------------------------------- */
function handleServerMessage(message) {
    switch (message.type) {
        case "welcome": {
            userId =
                String(message.userId);
            myColor =
                String(message.color);
            if (typeof message.strokes !==
                "undefined") {
                strokes =
                    message.strokes;
            }
            if (Array.isArray(message.users)) {
                updateUsers(message.users);
            }
            redrawCanvas();
            break;
        }
        case "users": {
            if (Array.isArray(message.users)) {
                updateUsers(message.users);
            }
            break;
        }
        case "stroke-start": {
            const stroke = message.stroke;
            if (stroke.userId === userId) {
                break;
            }
            remoteLiveStrokes.set(stroke.id, stroke);
            drawStroke(stroke);
            break;
        }
        case "stroke-point": {
            const strokeId = String(message.strokeId);
            const point = message.point;
            handleRemoteStrokePoint(strokeId, point);
            break;
        }
        case "stroke-end": {
            const stroke = message.stroke;
            handleRemoteStrokeEnd(stroke);
            break;
        }
        case "state": {
            strokes =
                message.strokes;
            remoteLiveStrokes.clear();
            redrawCanvas();
            break;
        }
        case "cursor": {
            const remoteUser = {
                id: String(message.userId),
                name: String(message.name),
                color: String(message.color),
                x: Number(message.x),
                y: Number(message.y)
            };
            if (remoteUser.id !== userId) {
                remoteUsers.set(remoteUser.id, remoteUser);
                renderRemoteCursors();
            }
            break;
        }
        case "latency": {
            const sent = Number(message.sent);
            const latency = Math.max(0, Math.round(performance.now() - sent));
            latencyValue.textContent =
                `${latency} ms`;
            break;
        }
        case "error": {
            console.error("Server error:", message.message);
            activityText.textContent =
                String(message.message);
            break;
        }
    }
}
/* ---------------------------------------------------------
   CURSORS
--------------------------------------------------------- */
function sendCursor(point) {
    send({
        type: "cursor",
        x: point.x,
        y: point.y,
        sent: performance.now()
    });
}
function renderRemoteCursors() {
    remoteCursors.innerHTML = "";
    for (const user of remoteUsers.values()) {
        const cursor = document.createElement("div");
        cursor.className =
            "remote-cursor";
        cursor.style.left =
            `${user.x}px`;
        cursor.style.top =
            `${user.y}px`;
        cursor.style.setProperty("--cursor-color", user.color);
        const pointer = document.createElement("div");
        pointer.className =
            "cursor-pointer";
        const label = document.createElement("div");
        label.className =
            "cursor-label";
        label.textContent =
            user.name;
        cursor.appendChild(pointer);
        cursor.appendChild(label);
        remoteCursors.appendChild(cursor);
    }
}
/* ---------------------------------------------------------
   USERS
--------------------------------------------------------- */
function updateUsers(users) {
    remoteUsers.clear();
    for (const user of users) {
        if (user.id !== userId) {
            remoteUsers.set(user.id, user);
        }
    }
    usersList.innerHTML = "";
    userCount.textContent =
        String(users.length);
    for (const user of users) {
        const item = document.createElement("div");
        item.className =
            "user-item";
        const color = document.createElement("span");
        color.className =
            "user-color";
        color.style.background =
            user.color;
        const name = document.createElement("span");
        name.className =
            "user-name";
        name.textContent =
            user.name;
        const label = document.createElement("span");
        label.className =
            "you-label";
        if (user.id === userId) {
            label.textContent =
                "You";
        }
        item.appendChild(color);
        item.appendChild(name);
        item.appendChild(label);
        usersList.appendChild(item);
    }
    renderRemoteCursors();
}
/* ---------------------------------------------------------
   TOOLBAR
--------------------------------------------------------- */
brushButton.addEventListener("click", () => {
    currentTool = "brush";
    brushButton.classList.add("active");
    eraserButton.classList.remove("active");
    activityText.textContent =
        "Brush selected";
});
eraserButton.addEventListener("click", () => {
    currentTool = "eraser";
    eraserButton.classList.add("active");
    brushButton.classList.remove("active");
    activityText.textContent =
        "Eraser selected";
});
colorPicker.addEventListener("input", () => {
    currentColor =
        colorPicker.value;
    selectedColor.textContent =
        currentColor.toUpperCase();
    currentTool = "brush";
    brushButton.classList.add("active");
    eraserButton.classList.remove("active");
});
widthSlider.addEventListener("input", () => {
    currentWidth =
        Number(widthSlider.value);
    widthValue.textContent =
        `${currentWidth}px`;
});
/* ---------------------------------------------------------
   UNDO / REDO
--------------------------------------------------------- */
undoButton.addEventListener("click", () => {
    send({
        type: "undo"
    });
});
redoButton.addEventListener("click", () => {
    send({
        type: "redo"
    });
});
/* ---------------------------------------------------------
   ROOM MANAGEMENT
--------------------------------------------------------- */
joinRoomButton.addEventListener("click", () => {
    const newRoom = roomNameInput.value
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "");
    if (!newRoom) {
        return;
    }
    roomName =
        newRoom;
    userName =
        userNameInput.value
            .trim()
            .slice(0, 20) ||
            userName;
    localStorage.setItem("collab-room", roomName);
    localStorage.setItem("collab-name", userName);
    roomDisplay.textContent =
        `Room: ${roomName}`;
    strokes = [];
    redrawCanvas();
    if (socket) {
        socket.close();
    }
    connect();
});
/* ---------------------------------------------------------
   PERFORMANCE
--------------------------------------------------------- */
function updateFPS() {
    frameCount++;
    const now = performance.now();
    if (now - lastFpsTime >= 1000) {
        fps =
            frameCount;
        frameCount = 0;
        lastFpsTime =
            now;
        fpsValue.textContent =
            String(fps);
    }
    requestAnimationFrame(updateFPS);
}
/* ---------------------------------------------------------
   CONNECTION STATUS
--------------------------------------------------------- */
function setConnection(connected, text) {
    connectionText.textContent =
        text;
    connectionDot.classList.toggle("online", connected);
    connectionDot.classList.toggle("offline", !connected);
}
/* ---------------------------------------------------------
   ID GENERATOR
--------------------------------------------------------- */
function createId() {
    if (typeof crypto !== "undefined" &&
        crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return (`${Date.now()}-` +
        `${Math.random()
            .toString(36)
            .slice(2)}`);
}
/* ---------------------------------------------------------
   INITIALIZATION
--------------------------------------------------------- */
roomDisplay.textContent =
    `Room: ${roomName}`;
resizeCanvas();
updateFPS();
connect();
export {};
