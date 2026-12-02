import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import "./flipkart.css";
import ChatBot from "./ChatBot.jsx";
import { STORE } from "./storeConfig.js";

// Dev: Vite proxies /api -> http://localhost:5000.  Production: same domain.
const API = import.meta.env.VITE_API_URL || "";
const PAGE_SIZE = 12;

const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const rupee = (n) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });
// original (MRP) price calculated from the discount %
const mrpOf = (p) => (Number(p.discount) > 0 ? Math.round(Number(p.price) / (1 - Number(p.discount) / 100)) : null);

const PRICE_RANGES = [
  { label: "All prices", min: 0, max: Infinity },
  { label: "₹200 – ₹500", min: 200, max: 500 },
  { label: "₹500 – ₹1,000", min: 500, max: 1000 },
  { label: "₹1,000 – ₹2,500", min: 1000, max: 2500 },
  { label: "₹2,500 & above", min: 2500, max: Infinity },
];
const SORTS = [
  ["relevance", "Relevance"],
  ["low", "Price -- Low to High"],
  ["high", "Price -- High to Low"],
  ["rating", "Rating"],
];
const SLIDES = [
  { cls: "s1", title: "Big deals on top products", text: "Prices from ₹200 · Top rated picks" },
  { cls: "s2", title: "Order in 3 easy steps", text: "Add to cart → Verify email OTP → Confirmation mail" },
  { cls: "s3", title: `Need help? Call ${STORE.phone}`, text: `📍 ${STORE.location}` },
];

async function api(path, options) {
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new Error("Cannot reach the server. Please make sure the backend is running.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* not json */
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data;
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("smart-store-cart") || "[]");
  } catch {
    return [];
  }
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState(loadCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [toast, setToast] = useState("");
  const [sort, setSort] = useState("relevance");
  const [priceIdx, setPriceIdx] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [quickView, setQuickView] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [slide, setSlide] = useState(0);

  async function loadProducts(showLoader = true) {
    try {
      if (showLoader) setLoading(true);
      setLoadError("");
      const data = await api("/api/products");
      setProducts(data.products || []);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("smart-store-cart", JSON.stringify(cart));
    } catch {
      /* ignore */
    }
  }, [cart]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [search, category, priceIdx, minRating, sort]);

  useEffect(() => {
    const t = setInterval(() => setSlide((i) => (i + 1) % SLIDES.length), 4500);
    return () => clearInterval(t);
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((p) => p.category).filter(Boolean))],
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const range = PRICE_RANGES[priceIdx];
    const list = products.filter(
      (p) =>
        (category === "All" || p.category === category) &&
        Number(p.price) >= range.min &&
        Number(p.price) < range.max &&
        Number(p.rating || 0) >= minRating &&
        (!q || p.title.toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q))
    );
    if (sort === "low") list.sort((x, y) => x.price - y.price);
    if (sort === "high") list.sort((x, y) => y.price - x.price);
    if (sort === "rating") list.sort((x, y) => Number(y.rating || 0) - Number(x.rating || 0));
    return list;
  }, [products, search, category, priceIdx, minRating, sort]);

  const catThumb = (c) => products.find((p) => p.category === c)?.thumbnail;
  const clearFilters = () => { setCategory("All"); setPriceIdx(0); setMinRating(0); setSearch(""); setSort("relevance"); };
  const goResults = () => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });

  const itemCount = cart.reduce((s, i) => s + i.quantity, 0);
  const total = cart.reduce((s, i) => s + Number(i.price) * i.quantity, 0);

  function qtyInCart(id) {
    return cart.find((i) => i.id === id)?.quantity || 0;
  }

  function addToCart(p) {
    const current = qtyInCart(p.id);
    if (current >= p.stock) {
      setToast(`Only ${p.stock} in stock`);
      return;
    }
    setCart((prev) =>
      current
        ? prev.map((i) => (i.id === p.id ? { ...i, quantity: i.quantity + 1, stock: p.stock } : i))
        : [
            ...prev,
            { id: p.id, title: p.title, price: Number(p.price), thumbnail: p.thumbnail, quantity: 1, stock: p.stock },
          ]
    );
    setToast(`${p.title} added to cart`);
  }

  function changeQty(id, delta) {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id !== id) return i;
          const q = i.quantity + delta;
          if (delta > 0 && q > i.stock) {
            setToast(`Only ${i.stock} in stock`);
            return i;
          }
          return { ...i, quantity: q };
        })
        .filter((i) => i.quantity > 0)
    );
  }

  function removeItem(id) {
    setCart((prev) => prev.filter((i) => i.id !== id));
  }

  function openCheckout() {
    setCartOpen(false);
    setCheckoutOpen(true);
  }

  return (
    <div className="app">
      {/* ---------- HEADER (Flipkart style) ---------- */}
      <header className="fk-header">
        <div className="fk-header-inner">
          <a className="fk-logo" href="/" aria-label="Mousi Ecommerce home">
            <img src="/mousi-ecommerce-logo.png" alt="Mousi Ecommerce - Shop Smart, Live Better" />
          </a>
          <div className="fk-search">
            <input
              type="search"
              placeholder="Search for products, categories and more"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </div>
          <a className="fk-link fk-call" href={`tel:${STORE.phoneIntl}`}>📞 <span>{STORE.phone}</span></a>
          <button className="fk-link" onClick={() => setOrdersOpen(true)} aria-label="View my orders">📦 <span>My Orders</span></button>
          <button className="fk-link fk-cart" onClick={() => setCartOpen(true)} aria-label="Open cart">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6 5 3H2" /><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" />
            </svg>
            <span>Cart</span>
            {itemCount > 0 && <b className="fk-badge">{itemCount}</b>}
          </button>
        </div>
      </header>

      {/* ---------- CATEGORY STRIP ---------- */}
      {categories.length > 1 && (
        <nav className="fk-cats" aria-label="Categories">
          {categories.map((c) => (
            <button key={c} className={`fk-cat-item ${c === category ? "active" : ""}`} onClick={() => { setCategory(c); goResults(); }}>
              {c === "All" ? <span className="fk-cat-all">🛍️</span> : <img src={catThumb(c)} alt="" loading="lazy" />}
              <span>{c === "All" ? "All" : c.replace(/-/g, " ")}</span>
            </button>
          ))}
        </nav>
      )}

      {/* ---------- HERO BANNER ---------- */}
      <section className="fk-hero">
        {SLIDES.map((sl, i) => (
          <div key={sl.cls} className={`fk-slide ${sl.cls} ${i === slide ? "on" : ""}`} aria-hidden={i !== slide}>
            <div>
              <h1>{sl.title}</h1>
              <p>{sl.text}</p>
              <button onClick={goResults}>Shop now</button>
            </div>
          </div>
        ))}
        <div className="fk-dots">
          {SLIDES.map((sl, i) => (
            <button key={sl.cls} className={i === slide ? "on" : ""} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} />
          ))}
        </div>
      </section>

      <main className="fk-main" id="results">
        {/* ---------- FILTERS ---------- */}
        <aside className={`fk-filters ${filtersOpen ? "open" : ""}`}>
          <div className="fk-filters-head">
            <h3>Filters</h3>
            <button onClick={clearFilters}>CLEAR ALL</button>
          </div>
          <div className="fk-fgroup">
            <h4>CATEGORIES</h4>
            {categories.map((c) => (
              <label key={c}>
                <input type="radio" name="cat" checked={category === c} onChange={() => setCategory(c)} />
                {c === "All" ? "All products" : c.replace(/-/g, " ")}
              </label>
            ))}
          </div>
          <div className="fk-fgroup">
            <h4>PRICE</h4>
            {PRICE_RANGES.map((r, i) => (
              <label key={r.label}>
                <input type="radio" name="price" checked={priceIdx === i} onChange={() => setPriceIdx(i)} />
                {r.label}
              </label>
            ))}
          </div>
          <div className="fk-fgroup">
            <h4>CUSTOMER RATINGS</h4>
            {[[0, "All ratings"], [4, "4★ & above"], [3, "3★ & above"]].map(([v, l]) => (
              <label key={v}>
                <input type="radio" name="rating" checked={minRating === v} onChange={() => setMinRating(v)} />
                {l}
              </label>
            ))}
          </div>
        </aside>

        {/* ---------- PRODUCTS ---------- */}
        <section className="fk-results">
          <div className="fk-sortbar">
            <div className="fk-sort-title">
              <strong>{category === "All" ? "All Products" : category.replace(/-/g, " ")}</strong>
              {!loading && <span>Showing {filtered.length} products</span>}
            </div>
            <button className="fk-filter-toggle" onClick={() => setFiltersOpen((o) => !o)}>⚙ Filters</button>
            <div className="fk-sorts">
              <span>Sort By</span>
              {SORTS.map(([k, l]) => (
                <button key={k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>{l}</button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="fk-grid">
              {Array.from({ length: 8 }).map((_, i) => <div className="fk-card skeleton" key={i} />)}
            </div>
          ) : loadError ? (
            <div className="state-box">
              <div className="state-emoji">😕</div>
              <h3>Couldn't load products</h3>
              <p>{loadError}</p>
              <button className="btn primary" onClick={() => loadProducts()}>Try again</button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="state-box">
              <div className="state-emoji">🔍</div>
              <h3>Sorry, no results found!</h3>
              <p>Try a different search or clear the filters.</p>
              <button className="btn primary" onClick={clearFilters}>Clear filters</button>
            </div>
          ) : (
            <>
              <div className="fk-grid">
                {filtered.slice(0, visible).map((p) => (
                  <ProductCard key={p.id} p={p} inCart={qtyInCart(p.id)} onAdd={addToCart} onQty={changeQty} onOpen={setQuickView} />
                ))}
              </div>
              {visible < filtered.length && (
                <div className="center">
                  <button className="btn ghost" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    Load more ({filtered.length - visible} more)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* ---------- VISIT & CONTACT ---------- */}
      <section className="fk-visit" id="contact">
        <div className="fk-visit-card">
          <h2>Visit &amp; Contact Us</h2>
          <p>📍 {STORE.location}</p>
          <p>📞 <a href={`tel:${STORE.phoneIntl}`}>{STORE.phone}</a></p>
          <div className="fk-visit-btns">
            <a className="fk-btn call" href={`tel:${STORE.phoneIntl}`}>Call now</a>
            <a className="fk-btn wa" href={`https://wa.me/${STORE.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="fk-btn map" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STORE.location)}`} target="_blank" rel="noreferrer">Get directions</a>
          </div>
        </div>
        <iframe
          title="Store location map"
          loading="lazy"
          src={`https://www.google.com/maps?q=${encodeURIComponent(STORE.location)}&output=embed`}
        />
      </section>

      <footer className="fk-footer">
        <div className="fk-footer-inner">
          <div>
            <h5>ABOUT</h5>
            <p>{STORE.name} — simple, secure online shopping with email OTP checkout.</p>
          </div>
          <div>
            <h5>SHOP</h5>
            {categories.filter((c) => c !== "All").slice(0, 6).map((c) => (
              <button key={c} onClick={() => { setCategory(c); goResults(); }}>{c.replace(/-/g, " ")}</button>
            ))}
          </div>
          <div>
            <h5>HELP</h5>
            <button onClick={() => setOrdersOpen(true)}>My Orders</button>
            <p>Questions? Use the 💬 chat button.</p>
          </div>
          <div>
            <h5>CONTACT US</h5>
            <a href={`tel:${STORE.phoneIntl}`}>📞 {STORE.phone}</a>
            <p>📍 {STORE.location}</p>
          </div>
        </div>
        <div className="fk-footer-bottom">© {new Date().getFullYear()} {STORE.name}. All rights reserved.</div>
      </footer>

      {quickView && (
        <QuickView
          p={products.find((x) => x.id === quickView.id) || quickView}
          inCart={qtyInCart(quickView.id)}
          onAdd={addToCart}
          onQty={changeQty}
          onClose={() => setQuickView(null)}
        />
      )}

      {/* ---------- CART DRAWER ---------- */}
      <div className={`backdrop ${cartOpen ? "show" : ""}`} onClick={() => setCartOpen(false)} />
      <aside className={`drawer ${cartOpen ? "open" : ""}`} aria-hidden={!cartOpen}>
        <div className="drawer-head">
          <h3>Your Cart ({itemCount})</h3>
          <button className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close cart">
            ✕
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="state-box">
            <div className="state-emoji">🛒</div>
            <h3>Your cart is empty</h3>
            <p>Add something you like!</p>
          </div>
        ) : (
          <>
            <div className="drawer-items">
              {cart.map((i) => (
                <div className="cart-row" key={i.id}>
                  <img src={i.thumbnail} alt="" />
                  <div className="cart-info">
                    <strong>{i.title}</strong>
                    <span>{money(i.price)}</span>
                    <div className="stepper small">
                      <button onClick={() => changeQty(i.id, -1)}>−</button>
                      <span>{i.quantity}</span>
                      <button onClick={() => changeQty(i.id, 1)}>+</button>
                    </div>
                  </div>
                  <div className="cart-right">
                    <strong>{money(i.price * i.quantity)}</strong>
                    <button className="link-danger" onClick={() => removeItem(i.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="drawer-foot">
              <div className="total-row">
                <span>Total</span>
                <strong>{money(total)}</strong>
              </div>
              <button className="btn primary block" onClick={openCheckout}>
                Proceed to Checkout
              </button>
            </div>
          </>
        )}
      </aside>

      {ordersOpen && <OrdersPanel onClose={() => setOrdersOpen(false)} />}

      {checkoutOpen && (
        <Checkout
          cart={cart}
          total={total}
          onClose={() => setCheckoutOpen(false)}
          onDone={() => {
            setCart([]);
            loadProducts(false); // refresh so reduced stock is shown
          }}
        />
      )}

      <ChatBot onAddToCart={addToCart} />

      <div className={`toast ${toast ? "show" : ""}`}>{toast}</div>
    </div>
  );
}

/* =====================================================================
   PRODUCT CARD  (name always 2 lines -> every card is aligned)
   ===================================================================== */
function Rating({ value }) {
  if (!value) return null;
  return <span className="fk-rating">{Number(value).toFixed(1)} ★</span>;
}

function Actions({ p, inCart, onAdd, onQty }) {
  const out = p.stock <= 0;
  return inCart > 0 ? (
    <div className="stepper">
      <button onClick={() => onQty(p.id, -1)} aria-label="Decrease">−</button>
      <span>{inCart}</span>
      <button onClick={() => onQty(p.id, 1)} aria-label="Increase">+</button>
    </div>
  ) : (
    <button className="fk-add" disabled={out} onClick={() => onAdd(p)}>
      {out ? "SOLD OUT" : "ADD TO CART"}
    </button>
  );
}

function ProductCard({ p, inCart, onAdd, onQty, onOpen }) {
  const out = p.stock <= 0;
  const mrp = mrpOf(p);
  return (
    <article className="fk-card">
      <button className="fk-card-img" onClick={() => onOpen(p)} aria-label={`View ${p.title}`}>
        {out ? <span className="fk-tag out">Out of stock</span> : p.stock <= 10 ? <span className="fk-tag low">Only {p.stock} left</span> : null}
        <img src={p.thumbnail} alt={p.title} loading="lazy" />
      </button>
      <div className="fk-card-body">
        <h3 className="fk-title" title={p.title} onClick={() => onOpen(p)}>{p.title}</h3>
        <div className="fk-cat">{(p.category || "").replace(/-/g, " ")}</div>
        <div className="fk-meta"><Rating value={p.rating} /></div>
        <div className="fk-price-row">
          <span className="fk-price">{rupee(p.price)}</span>
          {mrp && <s>{rupee(mrp)}</s>}
          {mrp && <span className="fk-off">{Math.round(p.discount)}% off</span>}
        </div>
        <div className="fk-assure">✔ Secure OTP checkout</div>
        <Actions p={p} inCart={inCart} onAdd={onAdd} onQty={onQty} />
      </div>
    </article>
  );
}

function QuickView({ p, inCart, onAdd, onQty, onClose }) {
  const mrp = mrpOf(p);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal fk-qv">
        <button className="icon-btn close" onClick={onClose} aria-label="Close">✕</button>
        <div className="fk-qv-img"><img src={p.thumbnail} alt={p.title} /></div>
        <div className="fk-qv-info">
          <div className="fk-cat">{(p.category || "").replace(/-/g, " ")}</div>
          <h2>{p.title}</h2>
          <div className="fk-meta"><Rating value={p.rating} /></div>
          <div className="fk-price-row big">
            <span className="fk-price">{rupee(p.price)}</span>
            {mrp && <s>{rupee(mrp)}</s>}
            {mrp && <span className="fk-off">{Math.round(p.discount)}% off</span>}
          </div>
          <p className="fk-desc">{p.description}</p>
          <div className={`stock ${p.stock <= 0 ? "bad" : p.stock <= 10 ? "warn" : ""}`}>
            {p.stock <= 0 ? "Currently unavailable" : `${p.stock} in stock`}
          </div>
          <Actions p={p} inCart={inCart} onAdd={onAdd} onQty={onQty} />
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   MY ORDERS (verified with checkout email + phone)
   ===================================================================== */
function OrdersPanel({ onClose }) {
  const [email, setEmail] = useState(() => {
    try { return JSON.parse(localStorage.getItem("smart-store-customer"))?.email || ""; } catch { return ""; }
  });
  const [phone, setPhone] = useState(() => {
    try { return JSON.parse(localStorage.getItem("smart-store-customer"))?.phone || ""; } catch { return ""; }
  });
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function lookup(e) {
    e.preventDefault(); setBusy(true); setError(""); setSearched(true);
    try {
      const result = await api("/api/orders/lookup", { method: "POST", body: JSON.stringify({ email, phone }) });
      setOrders(result.orders || []);
    } catch (err) { setOrders([]); setError(err.message); }
    finally { setBusy(false); }
  }

  const stages = ["Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"];
  return (
    <div className="overlay orders-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal orders-modal" role="dialog" aria-modal="true" aria-label="My orders">
        <button className="icon-btn close" onClick={onClose} aria-label="Close">×</button>
        <div className="orders-heading"><span className="orders-kicker">SMART STORE ACCOUNT</span><h2>My Orders</h2><p>Enter the same email and phone number used at checkout.</p></div>
        <form className="orders-search" onSubmit={lookup}>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="Your order email" /></label>
          <label>Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="Checkout phone number" /></label>
          <button className="btn primary" disabled={busy}>{busy ? "Searching..." : "Find my orders"}</button>
        </form>
        {error && <div className="alert">{error}</div>}
        {searched && !busy && !error && orders.length === 0 && <div className="orders-empty"><h3>No orders found</h3><p>Check the email and phone number, then try again.</p></div>}
        <div className="orders-list">
          {orders.map((o) => {
            const status = String(o.status || "Confirmed");
            const stage = stages.indexOf(status);
            return <article className="order-card" key={o.id}>
              <div className="order-card-top"><div><small>ORDER NUMBER</small><strong>{o.order_number}</strong></div><span className={`order-status ${status.toLowerCase().replace(/\s+/g, "-")}`}>{status}</span></div>
              <div className="order-item-lines">{(o.items || []).map((item, idx) => <div key={idx}><span>{item.name} × {item.quantity}</span><b>{money(Number(item.price) * Number(item.quantity))}</b></div>)}</div>
              <div className="order-total-line"><span>Order total</span><strong>{money(o.total)}</strong></div>
              <div className="tracking-line">{stages.map((st, i) => <div key={st} className={`tracking-step ${stage >= i && stage >= 0 ? "complete" : ""}`}><i /> <span>{st}</span></div>)}</div>
              <small className="order-date">Placed {new Date(o.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</small>
            </article>;
          })}
        </div>
      </section>
    </div>
  );
}

/* =====================================================================
   CHECKOUT  (details -> email OTP -> success)
   ===================================================================== */

function Checkout({ cart, total, onClose, onDone }) {
  const [step, setStep] = useState("details"); // details | otp | done
  const [customer, setCustomer] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("smart-store-customer")) || { name: "", email: "", phone: "", address: "" };
    } catch {
      return { name: "", email: "", phone: "", address: "" };
    }
  });
  const [digits, setDigits] = useState(Array(6).fill(""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [order, setOrder] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function onField(e) {
    setCustomer((c) => ({ ...c, [e.target.name]: e.target.value }));
  }

  async function sendOtp(e) {
    e?.preventDefault();
    setError("");
    const phoneOk = /^[+\d][\d\s-]{6,18}$/.test(customer.phone.trim());
    if (!phoneOk) return setError("Please enter a valid phone number");
    if (customer.address.trim().length < 8) return setError("Please enter your full delivery address");

    try {
      setBusy(true);
      await api("/api/send-email-otp", {
        method: "POST",
        body: JSON.stringify({ email: customer.email, cart }),
      });
      try {
        localStorage.setItem("smart-store-customer", JSON.stringify(customer));
      } catch {
        /* ignore */
      }
      setDigits(Array(6).fill(""));
      setCooldown(30);
      setStep("otp");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e?.preventDefault();
    const otp = digits.join("");
    if (otp.length !== 6) return setError("Please enter the 6-digit OTP");
    setError("");
    try {
      setBusy(true);
      const data = await api("/api/verify-email-otp", {
        method: "POST",
        body: JSON.stringify({ email: customer.email, otp, customer, cart }),
      });
      setOrder(data);
      setStep("done");
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const stepIndex = step === "details" ? 0 : step === "otp" ? 1 : 2;

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && step !== "otp" && onClose()}>
      <div className="modal">
        {step !== "done" && (
          <button className="icon-btn close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        )}

        <div className="steps">
          {["Details", "Verify", "Done"].map((s, i) => (
            <div key={s} className={`step ${i <= stepIndex ? "on" : ""}`}>
              <span>{i < stepIndex ? "✓" : i + 1}</span>
              {s}
            </div>
          ))}
        </div>

        {error && <div className="alert">{error}</div>}

        {step === "details" && (
          <form onSubmit={sendOtp}>
            <h2>Delivery details</h2>
            <label>
              Full name
              <input name="name" value={customer.name} onChange={onField} placeholder="Your name" required />
            </label>
            <label>
              Email (OTP will be sent here)
              <input name="email" type="email" value={customer.email} onChange={onField} placeholder="you@example.com" required />
            </label>
            <label>
              Phone number
              <input name="phone" type="tel" value={customer.phone} onChange={onField} placeholder="98765 43210" required />
            </label>
            <label>
              Delivery address
              <textarea name="address" rows="3" value={customer.address} onChange={onField} placeholder="House no, street, city, pincode" required />
            </label>

            <div className="summary">
              <span>
                {cart.reduce((s, i) => s + i.quantity, 0)} item(s) · Total
              </span>
              <strong>{money(total)}</strong>
            </div>

            <button className="btn primary block" disabled={busy}>
              {busy ? "Sending OTP..." : "Send Email OTP"}
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={verify}>
            <h2>Enter the OTP</h2>
            <p className="muted">
              We sent a 6-digit code to <strong>{customer.email}</strong>. It is valid for 5 minutes.
            </p>

            <OtpInput digits={digits} setDigits={setDigits} disabled={busy} onChange={() => setError("")} />

            <button className="btn primary block" disabled={busy || digits.join("").length !== 6}>
              {busy ? "Placing order..." : `Verify & Place Order · ${money(total)}`}
            </button>

            <div className="otp-links">
              <button type="button" className="link" onClick={() => { setError(""); setStep("details"); }}>
                ← Change details
              </button>
              <button type="button" className="link" disabled={cooldown > 0 || busy} onClick={sendOtp}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {step === "done" && order && (
          <div className="success">
            <div className="tick">
              <svg viewBox="0 0 52 52">
                <circle cx="26" cy="26" r="24" fill="none" />
                <path d="M14 27l8 8 16-17" fill="none" />
              </svg>
            </div>
            <h2>Order placed!</h2>
            <p className="muted">
              Thank you, {customer.name.split(" ")[0]}. A confirmation email has been sent to <strong>{customer.email}</strong>.
            </p>
            <div className="order-box">
              <div>
                <span>Order number</span>
                <strong>{order.orderNumber}</strong>
              </div>
              <div>
                <span>Amount</span>
                <strong>{money(order.total)}</strong>
              </div>
            </div>
            <button className="btn primary block" onClick={onClose}>
              Continue shopping
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function OtpInput({ digits, setDigits, disabled, onChange }) {
  const refs = useRef([]);

  function update(i, ch) {
    setDigits((d) => d.map((x, idx) => (idx === i ? ch : x)));
    onChange?.();
  }

  return (
    <div
      className="otp-boxes"
      onPaste={(e) => {
        const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
        if (!t) return;
        e.preventDefault();
        setDigits(Array.from({ length: 6 }, (_, i) => t[i] || ""));
        refs.current[Math.min(t.length, 5)]?.focus();
        onChange?.();
      }}
    >
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className="otp-box"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={d}
          disabled={disabled}
          autoFocus={i === 0}
          onChange={(e) => {
            const ch = e.target.value.replace(/\D/g, "").slice(-1);
            update(i, ch);
            if (ch && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
          }}
        />
      ))}
    </div>
  );
}
