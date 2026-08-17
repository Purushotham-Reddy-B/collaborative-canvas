export class DrawingState {
    constructor() {
        this.operations = [];
        this.redoStack = [];
    }
    add(operation) {
        this.operations.push(operation);
        // A new drawing invalidates
        // the previous redo history.
        this.redoStack = [];
    }
    undo() {
        if (this.operations.length === 0) {
            return null;
        }
        const operation = this.operations.pop();
        this.redoStack.push(operation);
        return operation;
    }
    redo() {
        if (this.redoStack.length === 0) {
            return null;
        }
        const operation = this.redoStack.pop();
        this.operations.push(operation);
        return operation;
    }
    getAll() {
        return [
            ...this.operations
        ];
    }
    clear() {
        this.operations = [];
        this.redoStack = [];
    }
    getOperationCount() {
        return this.operations.length;
    }
}
