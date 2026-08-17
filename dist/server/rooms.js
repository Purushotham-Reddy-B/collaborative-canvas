import WebSocket from "ws";
export class Room {
    constructor() {
        this.users = new Map();
    }
    addUser(user) {
        this.users.set(user.id, user);
    }
    removeUser(userId) {
        this.users.delete(userId);
    }
    getUserCount() {
        return this.users.size;
    }
    broadcast(message, excludeUserId) {
        const data = JSON.stringify(message);
        for (const user of this.users.values()) {
            if (user.id ===
                excludeUserId) {
                continue;
            }
            if (user.socket.readyState ===
                WebSocket.OPEN) {
                user.socket.send(data);
            }
        }
    }
}
