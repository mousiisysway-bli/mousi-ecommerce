// Store settings - change these in ONE place.
module.exports = {
  MIN_PRICE: 200, // only products priced ₹200 and above are shown / searched
  USD_TO_INR: Number(process.env.USD_TO_INR) || 85, // DummyJSON prices are in USD -> converted to ₹
  STORE_PHONE: process.env.STORE_PHONE || "9042703974",
  STORE_LOCATION: process.env.STORE_LOCATION || "Pullavarayan Kudikadu, Tamil Nadu, India",
};
