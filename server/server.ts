import http from "http";
import fs from "fs";
import path from "path";

import WebSocket, {
    WebSocketServer
} from "ws";

import {
    DrawingState,
    DrawingOperation
} from "./drawing-state.js";

import {
    Room
} from "./rooms.js";


const PORT =
    Number(process.env.PORT) || 3000;


const projectRoot =
    process.cwd();


const clientPath =
    path.join(
        projectRoot,
        "client"
    );


const distClientPath =
    path.join(
        projectRoot,
        "dist",
        "client"
    );


const server =
    http.createServer(
        (req, res) => {

            let requestPath =
                req.url?.split("?")[0] || "/";


            if (
                requestPath === "/"
            ) {

                requestPath =
                    "/index.html";
            }


            /*
             * HTML and CSS come from client/
             *
             * Compiled JavaScript comes from
             * dist/client/
             */

            let filePath: string;


            if (
                requestPath.endsWith(".js")
            ) {

                filePath =
                    path.join(
                        distClientPath,
                        path.basename(
                            requestPath
                        )
                    );

            } else {

                filePath =
                    path.join(
                        clientPath,
                        requestPath
                    );
            }


            if (
                !filePath.startsWith(
                    projectRoot
                )
            ) {

                res.writeHead(403);

                res.end("Forbidden");

                return;
            }


            fs.readFile(
                filePath,
                (error, data) => {

                    if (error) {

                        console.log(
                            "File not found:",
                            filePath
                        );

                        res.writeHead(
                            404
                        );

                        res.end(
                            "Not found"
                        );

                        return;
                    }


                    const extension =
                        path.extname(
                            filePath
                        );


                    const contentTypes:
                        Record<string, string> = {

                        ".html":
                            "text/html",

                        ".css":
                            "text/css",

                        ".js":
                            "application/javascript"
                    };


                    res.writeHead(
                        200,
                        {
                            "Content-Type":
                                contentTypes[
                                    extension
                                ] ||
                                "text/plain"
                        }
                    );


                    res.end(data);
                }
            );
        }
    );


const websocketServer =
    new WebSocketServer({
        server
    });


const room =
    new Room();


const drawingState =
    new DrawingState();


websocketServer.on(
    "connection",
    socket => {

        let userId = "";

        let userName =
            "Anonymous";


        socket.on(
            "message",
            rawMessage => {

                try {

                    const message =
                        JSON.parse(
                            rawMessage.toString()
                        );


                    switch (
                        message.type
                    ) {

                        case "join":

                            handleJoin(
                                socket,
                                message
                            );

                            break;


                        case "draw":

                            handleDraw(
                                message.operation
                            );

                            break;


                       case "cursor": {

    

    room.broadcast(
        {
            type: "cursor",

            userId:
                message.userId,

            userName:
                message.userName,

            x:
                message.x,

            y:
                message.y,

            color:
                message.color || "#2563eb"
        },

        message.userId
    );

    break;
}

                            room.broadcast({

                                type:
                                    "cursor",

                                userId:
                                    message.userId,

                                userName:
                                    message.userName ||
                                    "User",

                                x:
                                    Number(
                                        message.x
                                    ),

                                y:
                                    Number(
                                        message.y
                                    ),

                                color:
                                    "#2563eb"
                            });

                            break;


                        case "undo":

                            handleUndo();

                            break;


                        case "redo":

                            handleRedo();

                            break;


                        case "ping":

                            socket.send(
                                JSON.stringify({

                                    type:
                                        "pong",

                                    time:
                                        message.time
                                })
                            );

                            break;
                    }

                } catch (error) {

                    console.error(
                        "Invalid message:",
                        error
                    );
                }
            }
        );


        socket.on(
            "close",
            () => {

                if (userId) {

                    room.removeUser(
                        userId
                    );

                    broadcastUserCount();
                }
            }
        );


        function handleJoin(
            ws: WebSocket,
            message: any
        ): void {

            userId =
                String(
                    message.userId
                );


            userName =
                String(
                    message.userName ||
                    "Anonymous"
                );


            room.addUser({

                id:
                    userId,

                name:
                    userName,

                socket:
                    ws
            });


            ws.send(
                JSON.stringify({

                    type:
                        "initial-state",

                    operations:
                        drawingState.getAll(),

                    users:
                        room.getUserCount()
                })
            );


            broadcastUserCount();
        }
    }
);


function handleDraw(
    operation: DrawingOperation
): void {

    if (
        !operation ||
        !operation.id ||
        !operation.userId ||
        !Array.isArray(
            operation.points
        )
    ) {

        return;
    }


    drawingState.add(
        operation
    );


    room.broadcast({

        type:
            "draw",

        operation
    });
}


function handleUndo(): void {

    const operation =
        drawingState.undo();


    if (!operation) {

        return;
    }


    room.broadcast({

        type:
            "state",

        operations:
            drawingState.getAll()
    });
}


function handleRedo(): void {

    const operation =
        drawingState.redo();


    if (!operation) {

        return;
    }


    room.broadcast({

        type:
            "state",

        operations:
            drawingState.getAll()
    });
}


function broadcastUserCount(): void {

    room.broadcast({

        type:
            "users",

        users:
            room.getUserCount()
    });
}


server.listen(
    PORT,
    "0.0.0.0",
    () => {

        console.log(
            `Collaborative Canvas running on http://localhost:${PORT}`
        );

        console.log(
            "WebSocket server is ready."
        );
    }
);