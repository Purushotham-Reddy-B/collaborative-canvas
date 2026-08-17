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

export class DrawingState {

    private operations: DrawingOperation[] = [];

    private redoStack: DrawingOperation[] = [];


    add(
        operation: DrawingOperation
    ): void {

        this.operations.push(
            operation
        );

        // A new drawing invalidates
        // the previous redo history.
        this.redoStack = [];
    }


    undo(): DrawingOperation | null {

        if (
            this.operations.length === 0
        ) {
            return null;
        }

        const operation =
            this.operations.pop()!;

        this.redoStack.push(
            operation
        );

        return operation;
    }


    redo(): DrawingOperation | null {

        if (
            this.redoStack.length === 0
        ) {
            return null;
        }

        const operation =
            this.redoStack.pop()!;

        this.operations.push(
            operation
        );

        return operation;
    }


    getAll(): DrawingOperation[] {

        return [
            ...this.operations
        ];
    }


    clear(): void {

        this.operations = [];

        this.redoStack = [];
    }


    getOperationCount(): number {

        return this.operations.length;
    }
}