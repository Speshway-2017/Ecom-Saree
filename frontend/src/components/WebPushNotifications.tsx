import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { apiBase, getToken } from "@/lib/auth";

export default function WebPushNotifications() {
  const lastTokenRef = useRef<string | null>(getToken());

  useEffect(() => {
    const requestBrowserPermission = () => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    };

    window.addEventListener("pointerdown", requestBrowserPermission, { once: true });
    return () => window.removeEventListener("pointerdown", requestBrowserPermission);
  }, []);

  useEffect(() => {
    let source: EventSource | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      if (source) {
        source.close();
        source = null;
      }

      const token = getToken();
      lastTokenRef.current = token;
      const query = token ? `?token=${encodeURIComponent(token)}` : "";
      const sseBase =
        apiBase ||
        (typeof window !== "undefined" && window.location.port === "8080"
          ? `${window.location.protocol}//${window.location.hostname}:3001`
          : "");
      const url = `${sseBase}/api/notifications/stream${query}`;

      try {
        source = new EventSource(url);
        source.addEventListener("notification", (event) => {
          try {
            const data = JSON.parse((event as MessageEvent).data);
            const title = data?.title || "Savitri Sarees";
            const body = data?.body || "";

            toast(title, { description: body });
            if (data?.type === "order") {
              window.dispatchEvent(
                new CustomEvent("savitri:order-updated", { detail: data })
              );
            }

            if (
              typeof window !== "undefined" &&
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              new Notification(title, {
                body,
                icon: "/favicon.ico",
              });
            }
          } catch {
            // Ignore malformed SSE event payload
          }
        });
      } catch {
        // Ignore EventSource construction errors
      }
    };

    connect();

    const interval = window.setInterval(() => {
      const current = getToken();
      if (current !== lastTokenRef.current) {
        connect();
      }
    }, 2000);

    return () => {
      closed = true;
      window.clearInterval(interval);
      if (source) source.close();
    };
  }, []);

  return null;
}

