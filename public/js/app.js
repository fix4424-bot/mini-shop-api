const state = {
  products: [],
  cart: [], // { product, quantity }
};

const grid = document.getElementById("grid");
const cartToggle = document.getElementById("cartToggle");
const cartDrawer = document.getElementById("cartDrawer");
const overlay = document.getElementById("overlay");
const cartClose = document.getElementById("cartClose");
const cartItemsEl = document.getElementById("cartItems");
const cartTotalEl = document.getElementById("cartTotal");
const cartCountEl = document.getElementById("cartCount");
const checkoutBtn = document.getElementById("checkoutBtn");
const checkoutOverlay = document.getElementById("checkoutOverlay");
const checkoutClose = document.getElementById("checkoutClose");
const checkoutForm = document.getElementById("checkoutForm");
const checkoutError = document.getElementById("checkoutError");
const toast = document.getElementById("toast");

function formatPrice(cents) {
  return (cents / 100).toLocaleString("uk-UA", { maximumFractionDigits: 0 }) + " ₴";
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2200);
}

async function loadProducts() {
  const res = await fetch("/api/products");
  state.products = await res.json();
  renderGrid();
}

function renderGrid() {
  grid.innerHTML = "";
  for (const product of state.products) {
    const card = document.createElement("div");
    card.className = "card";

    const stockLabel =
      product.stock === 0 ? "Немає в наявності" : product.stock <= 5 ? `Залишилось ${product.stock}` : "В наявності";
    const stockClass = product.stock === 0 ? "out" : product.stock <= 5 ? "low" : "";

    card.innerHTML = `
      <div class="card-img-wrap"><img src="${product.image_url}" alt="${product.name}" loading="lazy" /></div>
      <div class="card-body">
        <h4>${product.name}</h4>
        <p class="card-desc">${product.description}</p>
        <span class="stock-badge ${stockClass}">${stockLabel}</span>
        <div class="card-footer">
          <span class="price">${formatPrice(product.price_cents)}</span>
          <button class="add-btn" ${product.stock === 0 ? "disabled" : ""} aria-label="Додати в кошик">+</button>
        </div>
      </div>
    `;
    card.querySelector(".add-btn").addEventListener("click", () => addToCart(product));
    grid.appendChild(card);
  }
}

function addToCart(product) {
  const existing = state.cart.find((i) => i.product.id === product.id);
  const currentQty = existing ? existing.quantity : 0;
  if (currentQty >= product.stock) {
    showToast("Досягнуто максимум доступної кількості");
    return;
  }
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ product, quantity: 1 });
  }
  renderCart();
  showToast(`Додано: ${product.name}`);
  openCart();
}

function changeQty(productId, delta) {
  const item = state.cart.find((i) => i.product.id === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) {
    state.cart = state.cart.filter((i) => i.product.id !== productId);
  } else if (item.quantity > item.product.stock) {
    item.quantity = item.product.stock;
  }
  renderCart();
}

function renderCart() {
  const count = state.cart.reduce((sum, i) => sum + i.quantity, 0);
  cartCountEl.textContent = count;

  if (state.cart.length === 0) {
    cartItemsEl.innerHTML = `<p class="cart-empty">Кошик порожній</p>`;
    checkoutBtn.disabled = true;
    cartTotalEl.textContent = formatPrice(0);
    return;
  }

  checkoutBtn.disabled = false;
  let total = 0;
  cartItemsEl.innerHTML = "";
  for (const { product, quantity } of state.cart) {
    total += product.price_cents * quantity;
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `
      <img src="${product.image_url}" alt="${product.name}" />
      <div class="cart-item-info">
        <h5>${product.name}</h5>
        <span class="price">${formatPrice(product.price_cents)}</span>
        <div class="qty-controls">
          <button data-action="dec">−</button>
          <span>${quantity}</span>
          <button data-action="inc">+</button>
        </div>
      </div>
    `;
    row.querySelector('[data-action="dec"]').addEventListener("click", () => changeQty(product.id, -1));
    row.querySelector('[data-action="inc"]').addEventListener("click", () => changeQty(product.id, 1));
    cartItemsEl.appendChild(row);
  }
  cartTotalEl.textContent = formatPrice(total);
}

function openCart() {
  cartDrawer.classList.add("open");
  overlay.classList.add("open");
}
function closeCart() {
  cartDrawer.classList.remove("open");
  overlay.classList.remove("open");
}

cartToggle.addEventListener("click", openCart);
cartClose.addEventListener("click", closeCart);
overlay.addEventListener("click", () => {
  closeCart();
  closeCheckout();
});

function openCheckout() {
  checkoutError.textContent = "";
  checkoutOverlay.classList.add("open");
}
function closeCheckout() {
  checkoutOverlay.classList.remove("open");
}

checkoutBtn.addEventListener("click", () => {
  closeCart();
  openCheckout();
});
checkoutClose.addEventListener("click", closeCheckout);

checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  checkoutError.textContent = "";
  const formData = new FormData(checkoutForm);
  const payload = {
    customer_name: formData.get("customer_name"),
    customer_email: formData.get("customer_email"),
    items: state.cart.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
  };

  const submitBtn = checkoutForm.querySelector("button[type=submit]");
  submitBtn.disabled = true;
  submitBtn.textContent = "Оформлюємо...";

  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      checkoutError.textContent = data.error || "Не вдалося оформити замовлення";
      return;
    }
    state.cart = [];
    renderCart();
    closeCheckout();
    checkoutForm.reset();
    showToast(`Замовлення #${data.order_id} оформлено!`);
    await loadProducts();
  } catch {
    checkoutError.textContent = "Помилка з'єднання з сервером";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Підтвердити замовлення";
  }
});

loadProducts();
