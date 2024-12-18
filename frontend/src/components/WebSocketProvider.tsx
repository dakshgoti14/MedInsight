"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';

type WebSocketContextType = {
    socket: WebSocket | null;
    messages: string[];
    sendMessage: (msg: string) => void;
    isConnected: boolean;
};

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export const WebSocketProvider = ({ children, clientId }: { children: ReactNode, clientId: string }) => {
    const [socket, setSocket] = useState<WebSocket | null>(null);
    const [messages, setMessages] = useState<string[]>([]);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        // Connect to WebSocket server — derive from API URL env var
        const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8003/api/v1";
        const wsBase = apiUrl.replace(/^http/, "ws").replace("/api/v1", "");
        const ws = new WebSocket(`${wsBase}/api/v1/websockets/ws/${clientId}`);

        ws.onopen = () => {
            console.log('Connected to WebSocket');
            setIsConnected(true);
        };

        ws.onmessage = (event) => {
            console.log('Message from server: ', event.data);
            setMessages((prev) => [...prev, event.data]);
        };

        ws.onclose = () => {
            console.log('Disconnected from WebSocket');
            setIsConnected(false);
        };

        setSocket(ws);

        return () => {
            ws.close();
        };
    }, [clientId]);

    const sendMessage = (msg: string) => {
        if (socket && isConnected) {
            socket.send(msg);
        }
    };

    return (
        <WebSocketContext.Provider value={{ socket, messages, sendMessage, isConnected }}>
            {children}
        </WebSocketContext.Provider>
    );
};

export const useWebSocket = () => {
    const context = useContext(WebSocketContext);
    if (context === undefined) {
        throw new Error('useWebSocket must be used within a WebSocketProvider');
    }
    return context;
};
