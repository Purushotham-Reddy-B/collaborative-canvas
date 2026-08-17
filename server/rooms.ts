import WebSocket from "ws";

export interface User {
    id: string;
    name: string;
    socket: WebSocket;
}

export class Room {

    private users:
        Map<string, User> =
        new Map();

    addUser(
        user: User
    ): void {

        this.users.set(
            user.id,
            user
        );
    }

    removeUser(
        userId: string
    ): void {

        this.users.delete(
            userId
        );
    }

    getUserCount(): number {

        return this.users.size;
    }

    broadcast(
        message: object,
        excludeUserId?: string
    ): void {

        const data =
            JSON.stringify(message);

        for (
            const user of this.users.values()
        ) {

            if (
                user.id ===
                excludeUserId
            ) {
                continue;
            }

            if (
                user.socket.readyState ===
                WebSocket.OPEN
            ) {

                user.socket.send(data);
            }
        }
    }
}