/**
 * Dispatch automated notifications for Critical alerts or Offline device transitions
 * via configured Webhook URL or Resend API. Fails soft so ingestion is never blocked.
 */
export async function dispatchCriticalNotification({ title, body, metadata = {} }) {
  const webhookUrl = process.env.ALERT_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY;
  const recipient = process.env.ALERT_RECIPIENT_EMAIL;

  const jobs = [];
  function checkDelivery(response) {
    if (!response.ok) throw new Error("Delivery provider returned HTTP " + response.status);
  }

  if (webhookUrl) {
    jobs.push(
      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "ecogene-watch",
          title,
          body,
          metadata,
          sent_at_utc: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(5000),
      }).then(checkDelivery).catch((err) => console.error("[notifications] webhook error:", err.message))
    );
  }

  if (resendKey && recipient) {
    jobs.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "EcoGene Watch <alerts@ecogene-watch.local>",
          to: [recipient],
          subject: `[EcoGene Watch] ${title}`,
          text: `${body}\n\nTimestamp (UTC): ${new Date().toISOString()}`,
        }),
        signal: AbortSignal.timeout(5000),
      }).then(checkDelivery).catch((err) => console.error("[notifications] resend error:", err.message))
    );
  }

  if (jobs.length > 0) {
    await Promise.allSettled(jobs);
  }
}
