import {
    setColor,
    setWidth,
    setTool,
    resizeCanvas
} from "./canvas.js";

import {
    connectWebSocket,
    setRoomId
} from "./websocket.js";


declare global {

    interface Window {

    collaborativeUserId: string;

    collaborativeUserName: string;

    collaborativeRoomId: string;

    sendDrawingOperation:
        (operation: any) => void;

    sendCursorPosition:
        (x: number, y: number) => void;

    sendUndo:
        () => void;

    sendRedo:
        () => void;
}
}


const joinPanel =
    document.getElementById(
        "joinPanel"
    )!;

const appPanel =
    document.getElementById(
        "appPanel"
    )!;


const userNameInput =
    document.getElementById(
        "userNameInput"
    ) as HTMLInputElement;


const roomIdInput =
    document.getElementById(
        "roomIdInput"
    ) as HTMLInputElement;


const joinBtn =
    document.getElementById(
        "joinBtn"
    )!;


const roomInfo =
    document.getElementById(
        "roomInfo"
    )!;


const brushBtn =
    document.getElementById(
        "brushBtn"
    )!;


const eraserBtn =
    document.getElementById(
        "eraserBtn"
    )!;


const colorPicker =
    document.getElementById(
        "colorPicker"
    ) as HTMLInputElement;


const widthPicker =
    document.getElementById(
        "widthPicker"
    ) as HTMLInputElement;


const widthValue =
    document.getElementById(
        "widthValue"
    )!;


const undoBtn =
    document.getElementById(
        "undoBtn"
    )!;


const redoBtn =
    document.getElementById(
        "redoBtn"
    )!;


function joinCanvas(): void {

    const name =
        userNameInput.value.trim();

    const room =
        roomIdInput.value.trim();
        console.log(
    "JOIN CLICKED:",
    name,
    room
);


    if (!name) {

        alert(
            "Please enter your name."
        );

        return;
    }


    if (!room) {

        alert(
            "Please enter a room ID."
        );

        return;
    }


    window.collaborativeUserId =
    `${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 10)}`;


    window.collaborativeUserName =
        name;


    window.collaborativeRoomId =
        room;


    roomInfo.textContent =
        `Room: ${room}`;


    joinPanel.classList.add(
    "hidden"
);

appPanel.classList.remove(
    "hidden"
);


/*
 * The canvas was hidden when the page
 * initially loaded, so its dimensions
 * were zero.
 *
 * Wait until the browser has rendered
 * the visible editor, then calculate
 * the real canvas dimensions.
 */
requestAnimationFrame(() => {

    resizeCanvas();

});


setRoomId(room);

connectWebSocket();
}


joinBtn.addEventListener(
    "click",
    () => {

        console.log("JOIN BUTTON CLICKED");

        joinCanvas();
    }
);


userNameInput.addEventListener(
    "keydown",
    event => {

        if (
            event.key === "Enter"
        ) {

            joinCanvas();
        }
    }
);


roomIdInput.addEventListener(
    "keydown",
    event => {

        if (
            event.key === "Enter"
        ) {

            joinCanvas();
        }
    }
);


brushBtn.addEventListener(
    "click",
    () => {

        setTool("brush");

        brushBtn.classList.add(
            "active"
        );

        eraserBtn.classList.remove(
            "active"
        );
    }
);


eraserBtn.addEventListener(
    "click",
    () => {

        setTool("eraser");

        eraserBtn.classList.add(
            "active"
        );

        brushBtn.classList.remove(
            "active"
        );
    }
);


colorPicker.addEventListener(
    "input",
    () => {

        setColor(
            colorPicker.value
        );

        setTool("brush");

        brushBtn.classList.add(
            "active"
        );

        eraserBtn.classList.remove(
            "active"
        );
    }
);


widthPicker.addEventListener(
    "input",
    () => {

        const width =
            Number(
                widthPicker.value
            );

        setWidth(width);

        widthValue.textContent =
            String(width);
    }
);


undoBtn.addEventListener(
    "click",
    () => {

        if (
            window.sendUndo
        ) {

            window.sendUndo();
        }
    }
);


redoBtn.addEventListener(
    "click",
    () => {

        if (
            window.sendRedo
        ) {

            window.sendRedo();
        }
    }
);