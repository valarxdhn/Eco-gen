"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { classifyConversation } from "@/lib/ecogene-ai/question";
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
    const history = messages.slice(-6).map(({role,content})=>({role,content:content.slice(0,2000)}));
    const payload = {district,block,village,lang:kn?"kn":"en",messages:[...history,question]};
    // Drop complete oldest pairs if multibyte history exceeds the API byte limit.
    while (payload.messages.length > 1 && new TextEncoder().encode(JSON.stringify(payload)).length > 24000)
      payload.messages.splice(0,2);
    const plan = classifyConversation(payload);
    setBusy(plan.lookup && plan.area?.district ? "records" : "answer");
    setError("");
    try {
      const response = await fetch("/api/ecogene-ai", {
        method: "POST",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError(response.status===429 ? t("Too many questions. Try again in a minute.","ಹಲವು ಪ್ರಶ್ನೆಗಳು ಬಂದಿವೆ. ಒಂದು ನಿಮಿಷದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.") :
          response.status===400 || response.status===413 ? t("Check the location or shorten your question and try again.","ಸ್ಥಳ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಪ್ರಶ್ನೆ ಚಿಕ್ಕದಾಗಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.") :
          t("The service is unavailable. Please retry.","ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."));
        return;
      }
      const data = await response.json();
      if (!data.reply?.trim()) throw Error();
      setMessages((old) => [
        ...old.slice(-18),
        question,
        {
          role: "assistant",
          content: data.reply,
          records: data.records,
          notes: data.notes,
          kind: data.kind,
          lang: data.lang,
        },
      ]);
      setDraft("");
    } catch {
      if (!controller.signal.aborted) setError(t("Could not get an answer. Check your connection and retry.","ಉತ್ತರ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."));
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        requestAnimationFrame(()=>composer.current?.focus({preventScroll:true}));
      }
    }
  }
  return (
    <div className={styles.chat}>
      <header className={styles.header}>
        <Image src="/images/ecogene-ai-mark.svg" alt="" width={42} height={42} />
        <div><h1>EcoGene AI</h1><p>{t("Water and environmental information for Karnataka", "ಕರ್ನಾಟಕದ ನೀರು ಮತ್ತು ಪರಿಸರ ಮಾಹಿತಿ")}</p></div>
      </header>
      <p className={styles.privacy}>
        {t(
          "Ask about pollution, water tests or local records. Only local lookups need a place. Leave out personal details. Optional Groq receives only language and question category.",
          "ಮಾಲಿನ್ಯ, ನೀರಿನ ಪರೀಕ್ಷೆ ಅಥವಾ ಸ್ಥಳೀಯ ದಾಖಲೆಗಳ ಬಗ್ಗೆ ಕೇಳಿ. ಸ್ಥಳೀಯ ಮಾಹಿತಿಗೆ ಮಾತ್ರ ಸ್ಥಳ ಬೇಕು. ವೈಯಕ್ತಿಕ ವಿವರ ಬೇಡ. Groq ಬಳಸಿದರೆ ಭಾಷೆ ಮತ್ತು ಪ್ರಶ್ನೆಯ ವರ್ಗ ಮಾತ್ರ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.",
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
              composer.current?.focus();
            }}
          >
            {t("Clear conversation", "ಸಂಭಾಷಣೆ ಅಳಿಸಿ")}
          </button>
        )}
      </div>
      <div role="log" aria-live="polite">
        {messages.map((m, i) => (
          <article lang={m.lang === "kn" ? "kn-IN" : m.lang} key={i} data-speaker={m.role} className={styles.message}>
            <strong>
              {m.role === "user" ? t("You", "ನೀವು") : "EcoGene AI"}
            </strong>
            {m.kind && <small className={styles.kind}>{
              m.kind==="education"?t("General explanation","ಸಾಮಾನ್ಯ ವಿವರಣೆ"):
              m.kind==="observations"?t("Published records","ಪ್ರಕಟಿತ ದಾಖಲೆಗಳು"):
              m.kind==="directory"?t("Laboratory directory","ಪ್ರಯೋಗಾಲಯಗಳ ಪಟ್ಟಿ"):
              m.kind==="unavailable"?t("Answer unavailable","ಉತ್ತರ ಲಭ್ಯವಿಲ್ಲ"):t("Guidance","ಮಾರ್ಗದರ್ಶನ")
            }</small>}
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
                      {/^https:\/\//i.test(r.reference || "") && <> · <a href={r.reference} target="_blank" rel="noopener noreferrer">{t("Source","ಮೂಲ")}</a></>}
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
          <details className="home-area-fields">
            <summary>{t("Try a suggested question","ಉದಾಹರಣೆ ಪ್ರಶ್ನೆಗಳನ್ನು ನೋಡಿ")}</summary>
          <div className={styles.prompts}>
            {[
              [Droplets, t("What is pollution?", "ಮಾಲಿನ್ಯ ಎಂದರೇನು?")],
              [Waves, t("What is the latest groundwater reading in Kodagu?", "ಕೊಡಗು ಜಿಲ್ಲೆಯ ಇತ್ತೀಚಿನ ಅಂತರ್ಜಲ ಅಳತೆ ಏನು?")],
              [CloudRain, t("How does rainfall affect groundwater?", "ಮಳೆಯು ಅಂತರ್ಜಲದ ಮೇಲೆ ಹೇಗೆ ಪರಿಣಾಮ ಬೀರುತ್ತದೆ?")],
              [Droplets, t("Show Mysuru tap samples","Mysuru ನಳ್ಳಿ ಮಾದರಿಗಳನ್ನು ತೋರಿಸಿ")],
              [Map, t("Find laboratories in Mysuru","Mysuru ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")],
            ].map(([Icon, question]) => (
              <button type="button" disabled={busy} key={question} onClick={() => {setDraft(question); composer.current?.focus();}}>
                <Icon size={18} aria-hidden="true" /> {question}
              </button>
            ))}
          </div>
          </details>
        </div>
      )}
      <form className={styles.composer} onSubmit={send}>
        <label>
          {t("Your question", "ನಿಮ್ಮ ಪ್ರಶ್ನೆ")}
          <textarea placeholder={t("Ask a question or follow up…","ಪ್ರಶ್ನೆ ಕೇಳಿ ಅಥವಾ ಮಾತು ಮುಂದುವರಿಸಿ…")}
            onKeyDown={event=>{
              if(event.key==="Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches){
                event.preventDefault();
                event.currentTarget.form.requestSubmit();
              }
            }} ref={composer} rows={2} required maxLength={2000} value={draft} disabled={busy}
            onChange={(e) => {setDraft(e.target.value);setError("")}} />
        </label>
        <button type="submit" disabled={busy || !draft.trim()}>
          <ArrowUp size={18} aria-hidden="true" />
          {error?t("Retry","ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ"):t("Send question", "ಪ್ರಶ್ನೆ ಕಳುಹಿಸಿ")}
        </button>
      </form>
      {busy && (
        <p role="status">
          {busy==="records"?t("Checking published records…","ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…"):t("Preparing your answer…", "ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…")}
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
