require("dotenv").config();

const API_URL = "https://api.brevo.com/v3/smtp/email";
const ACCOUNT_URL = "https://api.brevo.com/v3/account";
const API_KEY = process.env.BREVO_API_KEY;
const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
const SENDER_NAME = process.env.BREVO_SENDER_NAME || "Smart Store";

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);

const money = (value) =>
  "₹" + Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function shell(title, body) {
  return `<!doctype html><html><body style="margin:0;background:#f4f5fb;font-family:Arial,sans-serif;">
    <div style="max-width:540px;margin:24px auto;background:#fff;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#6d4aff,#ff7a45);padding:22px 28px;color:#fff;font-size:22px;font-weight:700">Smart Store</div>
      <div style="padding:28px"><h2 style="margin:0 0 14px;color:#1c1b2e">${title}</h2>${body}</div>
      <div style="padding:14px 28px;background:#fafaff;color:#888;font-size:12px">Automated email from Smart Store.</div>
    </div></body></html>`;
}

function checkConfig() {
  if (!API_KEY) throw new Error("BREVO_API_KEY is missing in the environment");
  if (!SENDER_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SENDER_EMAIL)) {
    throw new Error("BREVO_SENDER_EMAIL is missing or invalid");
  }
}

async function brevoRequest(url, options = {}) {
  checkConfig();
  const response = await fetch(url, {
    ...options,
    headers: {
      "api-key": API_KEY,
      "accept": "application/json",
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  if (!response.ok) {
    const message = data.message || data.error || `Brevo request failed (${response.status})`;
    console.error("BREVO API ERROR:", data);
    throw new Error(message);
  }
  return data;
}

async function verifyEmailConnection() {
  const account = await brevoRequest(ACCOUNT_URL, { method: "GET" });
  console.log("Brevo API connection successful");
  return account;
}

async function sendEmail({ to, subject, text, html }) {
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to))) {
    throw new Error("Invalid recipient email address");
  }
  const result = await brevoRequest(API_URL, {
    method: "POST",
    body: JSON.stringify({
      sender: { name: SENDER_NAME, email: SENDER_EMAIL },
      to: [{ email: String(to).trim() }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });
  return result;
}

async function sendOtpEmail(email, otp) {
  try {
    if (!/^\d{6}$/.test(String(otp))) throw new Error("OTP must contain exactly 6 digits");
    const code = esc(otp);
    const result = await sendEmail({
      to: email,
      subject: `${otp} is your Smart Store verification code`,
      text: `Your Smart Store OTP is ${otp}. It is valid for 5 minutes. Do not share it with anyone.`,
      html: shell("Verify your order", `<p style="color:#555">Use this 6-digit code to confirm your order. It expires in 5 minutes.</p>
        <div style="font-size:36px;letter-spacing:8px;font-weight:800;color:#6d4aff;background:#f1edff;border-radius:12px;padding:16px;text-align:center">${code}</div>
        <p style="color:#999;font-size:13px">Never share this code with anyone.</p>`),
    });
    console.log("OTP email accepted by Brevo:", result.messageId || "message accepted");
    return result;
  } catch (error) {
    console.error("OTP EMAIL ERROR:", error.message);
    throw error;
  }
}

async function sendOrderEmail(email, order) {
  try {
    if (!order || !Array.isArray(order.items)) throw new Error("Invalid order details");
    const rows = order.items.map((item) => `<tr>
      <td style="padding:9px 0;border-bottom:1px solid #eee">${esc(item.title)} × ${Number(item.quantity)}</td>
      <td style="padding:9px 0;border-bottom:1px solid #eee;text-align:right">${money(Number(item.price) * Number(item.quantity))}</td>
    </tr>`).join("");
    const result = await sendEmail({
      to: email,
      subject: `Order confirmed - ${order.orderNumber}`,
      text: `Your Smart Store order ${order.orderNumber} is confirmed. Total: ${money(order.total)}.`,
      html: shell("Your order is confirmed", `<p>Hi ${esc(order.customerName || "Customer")}, your order <b>${esc(order.orderNumber)}</b> has been confirmed.</p>
        <table style="width:100%;border-collapse:collapse">${rows}</table>
        <div style="display:flex;justify-content:space-between;padding-top:16px"><b>Order total</b><b>${money(order.total)}</b></div>
        <p style="margin-top:18px">Delivery address: ${esc(order.address || "As provided at checkout")}</p>`),
    });
    console.log("Order confirmation accepted by Brevo:", result.messageId || "message accepted");
    return result;
  } catch (error) {
    console.error("ORDER EMAIL ERROR:", error.message);
    throw error;
  }
}

module.exports = { sendOtpEmail, sendOrderEmail, verifyEmailConnection };
