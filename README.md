# Smart Store

React (Vite) + Node/Express + MySQL.  Customer places order -> **email OTP** -> order saved -> **stock reduced** -> confirmation email.

## 1. First time setup
1. Start MySQL (XAMPP) and create an empty database called `smart_store` in phpMyAdmin.
   (Tables are created automatically when the server starts.)
2. Copy `backend/.env.example` to `backend/.env` and fill EMAIL_USER / EMAIL_PASS (Gmail App Password) and DB_* values.
3. Install:
   ```
   npm install
   cd backend && npm install
   ```

## 2. Run (development)
Two terminals:
```
cd backend && npm run dev     # http://localhost:5000
npm run dev                   # http://localhost:5173
```

## 3. Get an https link
### A) Quick link (your PC must stay on) – Cloudflare Tunnel
```
npm run build
cd backend && npm start
cloudflared tunnel --url http://localhost:5000     # prints https://xxxx.trycloudflare.com
```
### B) Permanent link – Render + cloud MySQL
* Push this folder to GitHub.
* Create a free MySQL (Aiven / TiDB Cloud / Railway) and note host, port, user, password, db name.
* Render -> New Web Service -> your repo:
  * Build command: `npm install --include=dev && npm run build && cd backend && npm install`
  * Start command: `node backend/server.js`
  * Environment: EMAIL_USER, EMAIL_PASS, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL=true
* Render gives you `https://your-app.onrender.com`.

## 4. Chatbot
A chat button (bottom right) answers customer questions automatically: product search, price, stock, categories, order status (`ORD-...`), how to order, OTP, delivery, returns.
* Backend brain: `backend/chatbot.js` (add new answers to the `FAQ` list)
* Chat window: `src/ChatBot.jsx` + `src/ChatBot.css`
* API: `POST /api/chat` with `{message}`

## API
| Method | Route | What |
|---|---|---|
| GET | /api/products | list products |
| GET/POST | /api/products/sync | import products from DummyJSON |
| POST | /api/send-email-otp | `{email, cart}` -> sends OTP mail |
| POST | /api/verify-email-otp | `{email, otp, customer, cart}` -> verifies, places order, reduces stock |

## UI and order-history update (Dec 2, 2026)
- Responsive product grid with fixed image area and consistent product-card alignment.
- Added **My Orders** header action.
- Order history lookup uses the checkout email and phone number and returns order items, totals, saved order status, and a status-step display.
- Chatbot product search now matches keyword alternatives and ranks title/category/description matches, rather than requiring every search word to occur.
- Chatbot OTP facts now match backend settings (5-minute expiry, 30-second resend wait, 5 attempts).
- Chatbot clearly states that courier live tracking and online payment are not connected in this project.

Order status is sourced from the `orders.status` database field. Orders currently start as `Confirmed`; a store/admin status-update workflow and courier tracking integration are not included.

## Flipkart-style redesign (Dec 2, 2026)
- Flipkart-like layout: blue header + search, category strip, banner, left filters (category / price / rating), sort bar, product cards with rating badge, price, MRP and % off, quick-view popup, "Visit & Contact Us" map section, dark footer.
- Product names always take exactly 2 lines, so every card and price row is aligned.
- Only products priced **₹200 and above** are shown (website + chatbot). Change `MIN_PRICE` in `backend/config.js`.
- DummyJSON prices are USD, so they are converted to ₹ (`USD_TO_INR`, default 85) when products sync. The server re-syncs on start; stock is never reset.
- Contact number **9042703974** and location: edit `src/storeConfig.js` (website) and `backend/config.js` (chatbot).
- Chatbot, email OTP, stock reduction and My Orders / order tracking are unchanged.
