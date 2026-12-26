// Local browser fixture. No Stripe account, remote requests or real payment data.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const app = "http://127.0.0.1:3491";
const fixture = "http://127.0.0.1:3492";
const sessions = new Map();
const prices = { price_monthly: [699, "month"], price_annual: [7000, "year"] };

createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const id = path.split("/").pop();
  const session = sessions.get(id);
  const json = (data) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  if (path.startsWith("/v1/")) {
    if (req.headers.authorization !== "Bearer sk_test_local_only") {
      res.writeHead(401).end();
      return;
    }
    if (path.startsWith("/v1/prices/") && Object.hasOwn(prices, id)) {
      const [amount, interval] = prices[id];
      return json({ id, currency: "usd", active: true, unit_amount: amount,
        billing_scheme: "per_unit", recurring: { interval, interval_count: 1, usage_type: "licensed" } });
    }
    if (path === "/v1/customers") return json({ id: "cus_" + randomUUID() });
    if (path === "/v1/checkout/sessions") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const form = new URLSearchParams(raw);
      const key = "cs_" + randomUUID();
      const price = form.get("line_items[0][price]");
      if (!Object.hasOwn(prices, price) || form.get("line_items[0][quantity]") !== "1" ||
          form.get("success_url") !== app + "/subscribe/success?session_id={CHECKOUT_SESSION_ID}" ||
          form.get("cancel_url") !== app + "/subscribe") return res.writeHead(400).end();
      sessions.set(key, { id: key, customer: form.get("customer"), mode: form.get("mode"),
        metadata: { userId: form.get("metadata[userId]") }, price, status: "open", payment_status: "unpaid" });
      return json({ id: key, url: fixture + "/pay/" + key });
    }
    if (path.startsWith("/v1/checkout/sessions/") && session) return json(session);
  }
  if (session && path.startsWith("/pay/")) {
    res.setHeader("Content-Type", "text/html");
    return res.end("Local test only. USD " + prices[session.price][0] / 100 +
      ["cancel", "unpaid", "paid"].map(result => ' <a href="/' + result + '/' + id + '">' + result + '</a>').join(""));
  }
  if (session && /^\/(cancel|paid|unpaid)\//.test(path)) {
    if (path.startsWith("/paid/")) Object.assign(session, { status: "complete", payment_status: "paid",
      subscription: { id: "sub_" + id, customer: session.customer, status: "active",
        items: { data: [{ current_period_end: Math.floor(Date.now()/1000) + 86400 }] } } });
    res.writeHead(303, { Location: app + (path.startsWith("/cancel/") ? "/subscribe" : "/subscribe/success?session_id=" + id) });
    return res.end();
  }
  res.writeHead(404).end();
}).listen(3492, "127.0.0.1");
