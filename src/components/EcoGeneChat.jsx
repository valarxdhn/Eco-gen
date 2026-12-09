"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
const Markdown = dynamic(() => import("react-markdown"));
import { useLanguage } from "@/context/LanguageContext";
import styles from "./EcoGeneChat.module.css";

const markdownComponents = {
  img: () => null,
  a: ({ children }) => <span>{children}</span>,
};
export default function EcoGeneChat({ district = "" }) {
  const { lang } = useLanguage(),
    kn = lang === "kn";
  const t = (en, ka) => (kn ? ka : en);
  const [messages, setMessages] = useState([]),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function send(e) {
    e.preventDefault();
    if (pending.current || !draft.trim()) return;
    const controller = new AbortController();
    pending.current = controller;
    const question = { role: "user", content: draft.trim() };
    setBusy(true);
    setError("");
    try {
      const history = messages
        .slice(-6)
        .map(({ role, content }) => ({
          role,
          content: content.slice(0, 2000),
        }));
      const response = await fetch("/api/ecogene-ai", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district,
          messages: [...history, question],
        }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Please retry.");
      setMessages((old) => [
        ...old.slice(-18),
        question,
        {
          role: "assistant",
          content: data.reply,
          records: data.records,
          notes: data.notes,
        },
      ]);
      setDraft("");
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message || "Unable to connect.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className={styles.chat}>
      <p>
        {t(
          "Ask about a Karnataka district or a water-quality term. Your question, recent messages and matching public records are sent for AI processing. Leave out personal details.",
          "ಕರ್ನಾಟಕದ ಜಿಲ್ಲೆ ಅಥವಾ ನೀರಿನ ಗುಣಮಟ್ಟದ ಬಗ್ಗೆ ಕೇಳಿ. ಪ್ರಶ್ನೆ, ಇತ್ತೀಚಿನ ಸಂದೇಶಗಳು ಮತ್ತು ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು AI ಸೇವೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ವೈಯಕ್ತಿಕ ಮಾಹಿತಿ ಸೇರಿಸಬೇಡಿ.",
        )}
      </p>
      <div className={styles.actions}>
        {messages.length > 0 && (
          <button
            disabled={busy}
            onClick={() => {
              setMessages([]);
              setDraft("");
              setError("");
            }}
          >
            {t("Clear conversation", "ಸಂಭಾಷಣೆ ಅಳಿಸಿ")}
          </button>
        )}
      </div>
      <div role="log" aria-live="polite">
        {messages.map((m, i) => (
          <article key={i} data-speaker={m.role} className={styles.message}>
            <strong>
              {m.role === "user" ? t("You", "ನೀವು") : "EcoGene AI"}
            </strong>
            <Markdown skipHtml components={markdownComponents}>
              {m.content}
            </Markdown>
            {m.records?.length > 0 && (
              <details>
                <summary>
                  {t("View source records", "ಮೂಲ ದಾಖಲೆಗಳು")} ({m.records.length}
                  )
                </summary>
                <ul>
                  {m.records.map((r, i) => (
                    <li key={i}>
                      {[
                        r.location,
                        r.district,
                        r.parameter,
                        r.value,
                        r.unit,
                        r.date,
                        r.source,
                      ]
                        .filter((v) => v != null)
                        .join(" · ")}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {m.notes?.map((n) => (
              <small key={n}>{n} </small>
            ))}
          </article>
        ))}
      </div>
      <div className={styles.actions}>
        {[
          t("What does TDS mean?", "TDS ಎಂದರೇನು?"),
          t(
            "Latest groundwater reading in Udupi?",
            "Udupi ಜಿಲ್ಲೆಯ ಅಂತರ್ಜಲದ ಇತ್ತೀಚಿನ ಅಳತೆ ಏನು?",
          ),
        ].map((q) => (
          <button disabled={busy} key={q} onClick={() => setDraft(q)}>
            {q}
          </button>
        ))}
      </div>
      <form onSubmit={send}>
        <label>
          {t("Your question", "ನಿಮ್ಮ ಪ್ರಶ್ನೆ")}
          <textarea
            rows={3}
            required
            maxLength={2000}
            value={draft}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <button disabled={busy || !draft.trim()}>
          {t("Send question", "ಪ್ರಶ್ನೆ ಕಳುಹಿಸಿ")}
        </button>
      </form>
      {busy && (
        <p role="status">
          {t("Preparing your answer…", "ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…")}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <small>
        {t(
          "AI explanations can contain errors. A station reading cannot establish whether household water is safe to drink.",
          "AI ವಿವರಣೆಯಲ್ಲಿ ತಪ್ಪುಗಳಿರಬಹುದು. ಕೇಂದ್ರದ ಅಳತೆಯಿಂದ ಮನೆಯ ನೀರಿನ ಸುರಕ್ಷತೆಯನ್ನು ನಿರ್ಧರಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
        )}
      </small>
    </div>
  );
}
