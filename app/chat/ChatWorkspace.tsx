"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Meeting } from "../api/meetings/data";
import styles from "./chat.module.css";

type MessageStatus = "sending" | "sent" | "failed" | "received";

type ChatMessage = {
  id: string;
  text: string;
  author: "user" | "consultant";
  status: MessageStatus;
  createdAt: number;
};

type ConnectionStatus = "connecting" | "connected" | "disconnected";

const WS_URL = process.env.NEXT_PUBLIC_CHAT_WS_URL ?? "ws://localhost:8081";

async function fetchMeetings() {
  const response = await fetch("/api/meetings", { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Не удалось обновить встречи");
  }

  return (await response.json()) as Meeting[];
}

function formatMeetingDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function ChatWorkspace({
  initialMeetings,
}: {
  initialMeetings: Meeting[];
}) {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      text: "Здравствуйте. Напишите вопрос, консультант ответит в этом чате.",
      author: "consultant",
      status: "received",
      createdAt: Date.now(),
    },
  ]);
  const [text, setText] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(false);

  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["meetings"],
    queryFn: fetchMeetings,
    initialData: initialMeetings,
    staleTime: 30_000,
  });

  const pendingMessages = useMemo(
    () => messages.filter((message) => message.author === "user" && message.status === "failed"),
    [messages],
  );

  const sendThroughSocket = useCallback((message: ChatMessage) => {
    const socket = wsRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setMessages((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, status: "failed" } : item,
        ),
      );
      return false;
    }

    socket.send(JSON.stringify({ id: message.id, text: message.text }));
    return true;
  }, []);

  const retryMessage = useCallback(
    (id: string) => {
      const message = messages.find((item) => item.id === id);

      if (!message) {
        return;
      }

      setMessages((current) =>
        current.map((item) =>
          item.id === id ? { ...item, status: "sending" } : item,
        ),
      );
      sendThroughSocket({ ...message, status: "sending" });
    },
    [messages, sendThroughSocket],
  );

  const flushPendingMessages = useCallback(() => {
    setMessages((current) => {
      const failed = current.filter(
        (message) => message.author === "user" && message.status === "failed",
      );

      failed.forEach((message) => {
        window.setTimeout(() => sendThroughSocket(message), 0);
      });

      return current.map((message) =>
        message.author === "user" && message.status === "failed"
          ? { ...message, status: "sending" }
          : message,
      );
    });
  }, [sendThroughSocket]);

  const connect = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.CONNECTING ||
        wsRef.current.readyState === WebSocket.OPEN)
    ) {
      return;
    }

    setConnectionStatus("connecting");
    const socket = new WebSocket(WS_URL);
    wsRef.current = socket;

    socket.onopen = () => {
      setConnectionStatus("connected");
      flushPendingMessages();
    };

    socket.onmessage = (event) => {
      let payload: { id?: string; text?: string } = {};

      try {
        payload = JSON.parse(event.data);
      } catch {
        payload = { text: String(event.data) };
      }

      const replyText = payload.text;

      if (!replyText) {
        return;
      }

      setMessages((current) => {
        const acknowledged = payload.id
          ? current.map((message) =>
              message.id === payload.id && message.author === "user"
                ? { ...message, status: "sent" as const }
                : message,
            )
          : current;

        return [
          ...acknowledged,
          {
            id: `echo-${payload.id ?? createId()}`,
            text: replyText,
            author: "consultant",
            status: "received",
            createdAt: Date.now(),
          },
        ];
      });
    };

    socket.onclose = () => {
      if (wsRef.current === socket) {
        wsRef.current = null;
      }

      setConnectionStatus("disconnected");
      setMessages((current) =>
        current.map((message) =>
          message.author === "user" && message.status === "sending"
            ? { ...message, status: "failed" }
            : message,
        ),
      );

      if (mountedRef.current) {
        reconnectTimerRef.current = window.setTimeout(connect, 1500);
      }
    };

    socket.onerror = () => {
      socket.close();
    };
  }, [flushPendingMessages]);

  useEffect(() => {
    mountedRef.current = true;
    connect();

    return () => {
      mountedRef.current = false;

      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }

      wsRef.current?.close();
    };
  }, [connect]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = text.trim();

    if (!trimmed) {
      return;
    }

    const message: ChatMessage = {
      id: createId(),
      text: trimmed,
      author: "user",
      status: "sending",
      createdAt: Date.now(),
    };

    setMessages((current) => [...current, message]);
    setText("");
    sendThroughSocket(message);
  };

  const connectionLabel =
    connectionStatus === "connected"
      ? "на связи"
      : connectionStatus === "connecting"
        ? "подключение"
        : "нет связи";

  return (
    <main className={styles.page}>
      <section className={styles.meetings} aria-labelledby="meetings-title">
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>Встречи</p>
            <h1 id="meetings-title">Чат с консультантом</h1>
          </div>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Обновляем" : "Обновить"}
          </button>
        </div>

        {error ? (
          <p className={styles.errorText}>Не удалось получить свежий список.</p>
        ) : null}

        <ul className={styles.meetingList}>
          {data.map((meeting) => (
            <li className={styles.meetingItem} key={meeting.id}>
              <div>
                <h2>{meeting.title}</h2>
                <p>{formatMeetingDate(meeting.date)}</p>
              </div>
              <span className={styles.status}>{meeting.status}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.chat} aria-labelledby="chat-title">
        <div className={styles.chatHeader}>
          <div>
            <p className={styles.eyebrow}>Консультант</p>
            <h2 id="chat-title">Диалог</h2>
          </div>
          <span
            className={`${styles.connection} ${
              connectionStatus === "connected" ? styles.connected : styles.offline
            }`}
          >
            {connectionLabel}
          </span>
        </div>

        <div className={styles.messages} aria-live="polite">
          {messages.map((message) => (
            <article
              className={`${styles.message} ${
                message.author === "user" ? styles.userMessage : styles.consultantMessage
              }`}
              key={message.id}
            >
              <p>{message.text}</p>
              {message.author === "user" ? (
                <div className={styles.messageMeta}>
                  <span>
                    {message.status === "failed"
                      ? "не отправлено"
                      : message.status === "sending"
                        ? "отправка"
                        : "отправлено"}
                  </span>
                  {message.status === "failed" ? (
                    <button type="button" onClick={() => retryMessage(message.id)}>
                      повторить
                    </button>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>

        {pendingMessages.length > 0 ? (
          <div className={styles.pendingBar}>
            <span>Сообщений в очереди: {pendingMessages.length}</span>
            <button type="button" onClick={flushPendingMessages}>
              отправить снова
            </button>
          </div>
        ) : null}

        <form className={styles.composer} onSubmit={onSubmit}>
          <input
            aria-label="Сообщение консультанту"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Напишите сообщение"
          />
          <button type="submit">Отправить</button>
        </form>
      </section>
    </main>
  );
}
