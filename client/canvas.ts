export interface DrawingPoint {
    x: number;
    y: number;
}

export interface DrawingOperation {
    id: string;
    userId: string;
    userName?: string;
    color: string;
    width: number;
    tool: "brush" | "eraser";
    points: DrawingPoint[];
}

let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;

let drawing = false;

let currentPoints: DrawingPoint[] = [];

let currentColor = "#000000";
let currentWidth = 5;
let currentTool: "brush" | "eraser" = "brush";

let operations: DrawingOperation[] = [];

const remoteCursors =
    new Map<string, HTMLDivElement>();


export function setColor(color: string): void {
    currentColor = color;
}


export function setWidth(width: number): void {
    currentWidth = width;
}


export function setTool(
    tool: "brush" | "eraser"
): void {
    currentTool = tool;
}


function setupCanvas(): void {

    canvas =
        document.getElementById(
            "drawingCanvas"
        ) as HTMLCanvasElement;

    ctx =
        canvas.getContext("2d")!;


    resizeCanvas();


    window.addEventListener(
        "resize",
        resizeCanvas
    );


    canvas.addEventListener(
        "pointerdown",
        pointerDown
    );

    canvas.addEventListener(
        "pointermove",
        pointerMove
    );

    canvas.addEventListener(
        "pointerup",
        pointerUp
    );

    canvas.addEventListener(
        "pointercancel",
        pointerUp
    );


    canvas.addEventListener(
    "pointerleave",
    () => {
        // Do nothing for now.
    }
);
canvas.style.touchAction = "none";
}


export function resizeCanvas(): void {

    if (!canvas || !ctx) {
        return;
    }

    const rect =
        canvas.getBoundingClientRect();

    const width =
        Math.max(1, Math.floor(rect.width));

    const height =
        Math.max(1, Math.floor(rect.height));


    /*
     * Save the current logical drawing state.
     * We redraw from operations after resizing.
     */

    canvas.width =
        Math.floor(
            width * devicePixelRatio
        );

    canvas.height =
        Math.floor(
            height * devicePixelRatio
        );


    /*
     * Reset the transform before applying
     * the new device-pixel-ratio scale.
     */
    ctx.setTransform(
        devicePixelRatio,
        0,
        0,
        devicePixelRatio,
        0,
        0
    );


    ctx.lineCap =
        "round";

    ctx.lineJoin =
        "round";


    redraw();
}


function getPoint(
    event: PointerEvent
): DrawingPoint {

    const rect =
        canvas.getBoundingClientRect();


    return {
        x:
            event.clientX -
            rect.left,

        y:
            event.clientY -
            rect.top
    };
}

function pointerDown(
    event: PointerEvent
): void {

    event.preventDefault();

    drawing = true;

    canvas.setPointerCapture(
        event.pointerId
    );


    const point =
        getPoint(event);


    currentPoints = [
        point
    ];


    drawPoint(
        point,
        point
    );


    sendCursor(
        event.clientX,
        event.clientY
    );
}

function pointerMove(
    event: PointerEvent
): void {

    // Send cursor position to other users
    sendCursor(
        event.clientX,
        event.clientY
    );


    // If the user isn't drawing,
    // only send the cursor position.
    if (!drawing) {
        return;
    }


    event.preventDefault();


    const point =
        getPoint(event);


    const previous =
        currentPoints[
            currentPoints.length - 1
        ];


    currentPoints.push(
        point
    );


    drawSegment(
        previous,
        point
    );
}

function pointerUp(
    event: PointerEvent
): void {

    if (!drawing) {
        return;
    }


    drawing = false;


    try {
        canvas.releasePointerCapture(
            event.pointerId
        );
    } catch {
        // Pointer capture may already be released.
    }


    if (
        currentPoints.length === 0
    ) {
        return;
    }


    const operation:
        DrawingOperation = {

        id:
    `${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 10)}`,

        userId:
            window.collaborativeUserId,

        userName:
            window.collaborativeUserName,

        color:
            currentColor,

        width:
            currentWidth,

        tool:
            currentTool,

        points:
            [...currentPoints]
    };


    operations.push(
        operation
    );


    if (
        window.sendDrawingOperation
    ) {

        window.sendDrawingOperation(
            operation
        );
    }


    currentPoints = [];
}


function drawPoint(
    point: DrawingPoint,
    previous: DrawingPoint
): void {

    drawSegment(
        previous,
        point
    );
}


function drawSegment(
    from: DrawingPoint,
    to: DrawingPoint
): void {

    ctx.save();


    if (
        currentTool === "eraser"
    ) {

        ctx.globalCompositeOperation =
            "destination-out";

    } else {

        ctx.globalCompositeOperation =
            "source-over";
    }


    ctx.strokeStyle =
        currentColor;

    ctx.lineWidth =
        currentWidth;


    ctx.beginPath();

    ctx.moveTo(
        from.x,
        from.y
    );

    ctx.lineTo(
        to.x,
        to.y
    );

    ctx.stroke();


    ctx.restore();
}


export function addRemoteOperation(
    operation: DrawingOperation
): void {

    if (
        !operation ||
        !operation.points ||
        operation.points.length === 0
    ) {
        return;
    }

    operations.push(operation);

    redraw();
}


function drawOperation(
    operation: DrawingOperation
): void {

    if (
        !operation.points ||
        operation.points.length === 0
    ) {
        return;
    }


    ctx.save();


    if (
        operation.tool === "eraser"
    ) {

        ctx.globalCompositeOperation =
            "destination-out";

    } else {

        ctx.globalCompositeOperation =
            "source-over";
    }


    ctx.strokeStyle =
        operation.color || "#000000";

    ctx.lineWidth =
        operation.width || 5;

    ctx.lineCap =
        "round";

    ctx.lineJoin =
        "round";


    const points =
        operation.points;


    ctx.beginPath();


    /*
     * Single point.
     */
    if (
        points.length === 1
    ) {

        ctx.arc(
            points[0].x,
            points[0].y,
            (operation.width || 5) / 2,
            0,
            Math.PI * 2
        );

        ctx.fill();

    } else {

        ctx.moveTo(
            points[0].x,
            points[0].y
        );


        for (
            let i = 1;
            i < points.length;
            i++
        ) {

            ctx.lineTo(
                points[i].x,
                points[i].y
            );
        }


        ctx.stroke();
    }


    ctx.restore();
}


export function replaceOperations(
    newOperations: DrawingOperation[]
): void {

    operations =
        [...newOperations];

    redraw();
}


function redraw(): void {

    if (!ctx || !canvas) {
        return;
    }


    const width =
        canvas.width /
        devicePixelRatio;

    const height =
        canvas.height /
        devicePixelRatio;


    ctx.clearRect(
        0,
        0,
        width,
        height
    );


    for (
        const operation of operations
    ) {

        drawOperation(
            operation
        );
    }
}

function sendCursor(
    x: number,
    y: number
): void {

    if (
        window.sendCursorPosition
    ) {

        window.sendCursorPosition(
            x,
            y
        );
    }
}
export function updateRemoteCursor(
    userId: string,
    userName: string,
    x: number,
    y: number,
    color: string
): void {

    let cursor =
        remoteCursors.get(userId);


    if (!cursor) {

        cursor =
            document.createElement("div");

        remoteCursors.set(
            userId,
            cursor
        );

        document.body.appendChild(
            cursor
        );
    }


    /*
     * Force the cursor to be visible.
     */

    cursor.className =
        "remote-cursor";

    cursor.style.setProperty(
        "position",
        "fixed",
        "important"
    );

    cursor.style.setProperty(
        "display",
        "block",
        "important"
    );

    cursor.style.setProperty(
        "visibility",
        "visible",
        "important"
    );

    cursor.style.setProperty(
        "opacity",
        "1",
        "important"
    );

    cursor.style.setProperty(
        "left",
        `${x}px`,
        "important"
    );

    cursor.style.setProperty(
        "top",
        `${y}px`,
        "important"
    );

    cursor.style.setProperty(
        "width",
        "30px",
        "important"
    );

    cursor.style.setProperty(
        "height",
        "30px",
        "important"
    );

    cursor.style.setProperty(
        "background",
        color,
        "important"
    );

    cursor.style.setProperty(
        "border",
        "4px solid white",
        "important"
    );

    cursor.style.setProperty(
        "border-radius",
        "50%",
        "important"
    );

    cursor.style.setProperty(
        "box-shadow",
        "0 0 0 3px black",
        "important"
    );

    cursor.style.setProperty(
        "z-index",
        "2147483647",
        "important"
    );

    cursor.style.setProperty(
        "pointer-events",
        "none",
        "important"
    );

    cursor.style.setProperty(
        "transform",
        "translate(-50%, -50%)",
        "important"
    );


    /*
     * Create the user's name.
     */

    cursor.innerHTML = "";


    const label =
        document.createElement("div");


    label.textContent =
        userName;


    label.style.setProperty(
        "position",
        "absolute",
        "important"
    );

    label.style.setProperty(
        "left",
        "35px",
        "important"
    );

    label.style.setProperty(
        "top",
        "0",
        "important"
    );

    label.style.setProperty(
        "background",
        "#111827",
        "important"
    );

    label.style.setProperty(
        "color",
        "white",
        "important"
    );

    label.style.setProperty(
        "padding",
        "5px 8px",
        "important"
    );

    label.style.setProperty(
        "border-radius",
        "5px",
        "important"
    );

    label.style.setProperty(
        "font-size",
        "13px",
        "important"
    );

    label.style.setProperty(
        "font-family",
        "Arial, sans-serif",
        "important"
    );

    label.style.setProperty(
        "white-space",
        "nowrap",
        "important"
    );

    label.style.setProperty(
        "display",
        "block",
        "important"
    );


    cursor.appendChild(
        label
    );
}


export function removeRemoteCursor(
    userId: string
): void {

    const cursor =
        remoteCursors.get(
            userId
        );


    if (cursor) {

        cursor.remove();

        remoteCursors.delete(
            userId
        );
    }
}


setupCanvas();