"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {isReleased} from "@/lib/citizenAvailability";
import { ArrowUp, Droplets, Map, Waves, CloudRain } from "lucide-react";
import remarkGfm from "remark-gfm";
import { useLanguage } from "@/context/LanguageContext";
import styles from "./EcoGeneChat.module.css";

const Markdown = dynamic(() => import("react-markdown"));

const markdownComponents = {
  img: () => null,
  table: ({children}) => <div className={styles.table}><table>{children}</table></div>,
  a: ({ children }) => <span>{children}</span>,
};
export default function EcoGeneChat({ district = "", block="", village="" }) {
  const { lang } = useLanguage(),
    kn = lang === "kn";
  const t = (en, ka) => (kn ? ka : en);
  const [messages, setMessages] = useState([]),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const composer = useRef(null);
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
          district,block,village,lang:kn?"kn":"en",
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
      <header className={styles.header}>
        <Image src="/images/ecogene-ai-mark.svg" alt="" width={42} height={42} />
        <div><strong>EcoGene AI</strong><p>{t("Water and environmental information for Karnataka", "ಕರ್ನಾಟಕದ ನೀರು ಮತ್ತು ಪರಿಸರ ಮಾಹಿತಿ")}</p></div>
      </header>
      <p className={styles.privacy}>
        {t(
          "Ask about tap samples, groundwater levels or labs. Leave out personal details. Optional Groq receives only language and question category.",
          "ನಳ್ಳಿ ಮಾದರಿ, ಅಂತರ್ಜಲ ಮಟ್ಟ ಅಥವಾ ಪ್ರಯೋಗಾಲಯಗಳ ಬಗ್ಗೆ ಕೇಳಿ. ವೈಯಕ್ತಿಕ ವಿವರ ಬೇಡ. Groq ಬಳಸಿದರೆ ಭಾಷೆ ಮತ್ತು ಪ್ರಶ್ನೆಯ ವರ್ಗ ಮಾತ್ರ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.",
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
            <Markdown skipHtml remarkPlugins={[remarkGfm]} components={markdownComponents}>
              {m.content}
            </Markdown>
            {m.records?.length > 0 && (
              <details className={styles.sources}>
                <summary>
                  {t("View source records", "ಮೂಲ ದಾಖಲೆಗಳು")} ({m.records.length}
                  )
                </summary>
                <ul>
                  {m.records.map((r, i) => (
                    <li key={i}>
                      {[
                        r.location,
                        r.address,
                        r.facilityType,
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
      {!messages.length && (
        <div className={styles.welcome}>
          <h3>{t("Understand Your Environment Better.", "ನಿಮ್ಮ ಪರಿಸರವನ್ನು ಇನ್ನಷ್ಟು ಚೆನ್ನಾಗಿ ತಿಳಿಯಿರಿ.")}</h3>
          <div className={styles.prompts}>
            {[
              [Waves, t("What is the latest groundwater reading in Kodagu?", "ಕೊಡಗು ಜಿಲ್ಲೆಯ ಇತ್ತೀಚಿನ ಅಂತರ್ಜಲ ಅಳತೆ ಏನು?")],
              ...(isReleased("rain")?[[CloudRain, t("How does rainfall affect groundwater?", "ಮಳೆಯು ಅಂತರ್ಜಲದ ಮೇಲೆ ಹೇಗೆ ಪರಿಣಾಮ ಬೀರುತ್ತದೆ?")]]:[]),
              [Droplets, t("Show Mysuru tap samples","Mysuru ನಳ್ಳಿ ಮಾದರಿಗಳನ್ನು ತೋರಿಸಿ")],
              [Map, t("Find laboratories in Mysuru","Mysuru ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")],
            ].map(([Icon, question]) => (
              <button type="button" disabled={busy} key={question} onClick={() => {setDraft(question); composer.current?.focus();}}>
                <Icon size={18} aria-hidden="true" /> {question}
              </button>
            ))}
          </div>
        </div>
      )}
      <form className={styles.composer} onSubmit={send}>
        <label>
          {t("Your question", "ನಿಮ್ಮ ಪ್ರಶ್ನೆ")}
          <textarea ref={composer} rows={2} required maxLength={2000} value={draft} disabled={busy}
            onChange={(e) => setDraft(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || !draft.trim()}>
          <ArrowUp size={18} aria-hidden="true" />
          {t("Send question", "ಪ್ರಶ್ನೆ ಕಳುಹಿಸಿ")}
        </button>
      </form>
      {busy && (
        <p role="status">
          {t("Preparing your answer…", "ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…")}
        </p>
      )}
      {error && <p className="eco-feedback" role="alert">{error}</p>}
      <small>
        {t(
          "AI explanations can contain errors. A station reading cannot establish whether household water is safe to drink.",
          "AI ವಿವರಣೆಯಲ್ಲಿ ತಪ್ಪುಗಳಿರಬಹುದು. ಕೇಂದ್ರದ ಅಳತೆಯಿಂದ ಮನೆಯ ನೀರಿನ ಸುರಕ್ಷತೆಯನ್ನು ನಿರ್ಧರಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
        )}
      </small>
    </div>
  );
}
