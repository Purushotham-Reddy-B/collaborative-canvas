import {
    DrawingOperation,
    addRemoteOperation,
    replaceOperations,
    updateRemoteCursor
} from "./canvas.js";


interface ServerMessage {
    type: string;
    [key: string]: any;
}


let socket: WebSocket | null = null;

let roomId = "default";

const connectionStatus =
    document.getElementById(
        "connectionStatus"
    )!;

const latencyElement =
    document.getElementById(
        "latency"
    )!;


/* =========================
   ROOM
========================= */

export function setRoomId(
    id: string
): void {

    roomId = id;
}


/* =========================
   WEBSOCKET URL
========================= */

function getWebSocketURL(): string {

    const protocol =
        window.location.protocol === "https:"
            ? "wss:"
            : "ws:";

    const host =
        window.location.hostname +
        ":" +
        window.location.port;

    return `${protocol}//${host}`;
}


/* =========================
   CONNECT
========================= */

export function connectWebSocket(): void {

    socket =
        new WebSocket(
            getWebSocketURL()
        );


    socket.addEventListener(
    "open",
    () => {

        console.log("WEBSOCKET CONNECTED");

        connectionStatus.textContent =
            "● Connected";

        connectionStatus.style.color =
            "#22c55e";

        socket?.send(
            JSON.stringify({

                type: "join",

                userId:
                    window.collaborativeUserId,

                userName:
                    window.collaborativeUserName,

                roomId:
                    roomId
            })
        );
    }
);



    socket.addEventListener(
        "message",
        event => {

            try {

                const message:
                    ServerMessage =
                    JSON.parse(
                        event.data
                    );


                handleMessage(
                    message
                );

            } catch (error) {

                console.error(
                    "Invalid server message:",
                    error
                );
            }
        }
    );


    socket.addEventListener(
        "close",
        () => {

            connectionStatus.textContent =
                "● Disconnected";

            connectionStatus.style.color =
                "#ef4444";
        }
    );


    socket.addEventListener(
        "error",
        error => {

            console.error(
                "WebSocket error:",
                error
            );
        }
    );
}


/* =========================
   HANDLE SERVER MESSAGES
========================= */

function handleMessage(
    message: ServerMessage
): void {

    switch (
        message.type
    ) {

        /* =====================
           INITIAL CANVAS STATE
        ===================== */

        case "initial-state":

            replaceOperations(
                message.operations || []
            );

            updateUserCount(
                Number(
                    message.users || 0
                )
            );

            break;


        /* =====================
           REMOTE DRAWING
        ===================== */

        case "draw":

            if (
                message.operation &&
                message.operation.userId !==
                    window.collaborativeUserId
            ) {

                addRemoteOperation(
                    message.operation
                );
            }

            break;


        /* =====================
           UNDO / REDO STATE
        ===================== */

        case "state":

            replaceOperations(
                message.operations || []
            );

            break;


        /* =====================
           USER COUNT
        ===================== */

        case "users":

            updateUserCount(
                Number(
                    message.users || 0
                )
            );

            break;


        /* =====================
           REMOTE CURSOR
        ===================== */

        case "cursor":

    if (
        message.userId !==
        window.collaborativeUserId
    ) {

        

        updateRemoteCursor(
            message.userId,
            message.userName || "User",
            Number(message.x),
            Number(message.y),
            message.color || "#2563eb"
        );
    }

    break;

            if (
                message.userId &&
                message.userId !==
                    window.collaborativeUserId
            ) {

                updateRemoteCursor(

                    String(
                        message.userId
                    ),

                    String(
                        message.userName ||
                        "User"
                    ),

                    Number(
                        message.x
                    ),

                    Number(
                        message.y
                    ),

                    String(
                        message.color ||
                        "#2563eb"
                    )
                );
            }

            break;


        /* =====================
           LATENCY
        ===================== */

        case "pong":

            latencyElement.textContent =
                `${Date.now() - Number(message.time)} ms`;

            break;
    }
}


/* =========================
   SEND DRAWING
========================= */

export function sendDrawingOperation(
    operation: DrawingOperation
): void {

    if (
        !socket ||
        socket.readyState !==
            WebSocket.OPEN
    ) {
        return;
    }


    socket.send(
        JSON.stringify({

            type: "draw",

            roomId:
                roomId,

            operation:
                operation

        })
    );
}


/* =========================
   UNDO
========================= */

export function sendUndo(): void {

    if (
        !socket ||
        socket.readyState !==
            WebSocket.OPEN
    ) {
        return;
    }


    socket.send(
        JSON.stringify({

            type: "undo",

            roomId:
                roomId

        })
    );
}


/* =========================
   REDO
========================= */

export function sendRedo(): void {

    if (
        !socket ||
        socket.readyState !==
            WebSocket.OPEN
    ) {
        return;
    }


    socket.send(
        JSON.stringify({

            type: "redo",

            roomId:
                roomId

        })
    );
}


/* =========================
   SEND CURSOR
========================= */

export function sendCursorPosition(
    x: number,
    y: number
): void {

    if (
        !socket ||
        socket.readyState !==
            WebSocket.OPEN
    ) {
        return;
    }


    socket.send(
        JSON.stringify({

            type: "cursor",

            roomId:
                roomId,

            userId:
                window.collaborativeUserId,

            userName:
                window.collaborativeUserName,

            x:
                x,

            y:
                y,

            color:
                "#2563eb"

        })
    );
}


/* =========================
   USER COUNT
========================= */

function updateUserCount(
    users: number
): void {

    const element =
        document.getElementById(
            "userCount"
        );


    if (element) {

        element.textContent =
            String(users);
    }
}


/* =========================
   PING / LATENCY
========================= */

setInterval(
    () => {

        if (
            socket &&
            socket.readyState ===
                WebSocket.OPEN
        ) {

            socket.send(
                JSON.stringify({

                    type:
                        "ping",

                    time:
                        Date.now()

                })
            );
        }

    },
    3000
);


/* =========================
   GLOBAL FUNCTIONS
========================= */

window.sendDrawingOperation =
    sendDrawingOperation;

window.sendUndo =
    sendUndo;

window.sendRedo =
    sendRedo;

window.sendCursorPosition =
    sendCursorPosition;