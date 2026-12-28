const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ghs = (pesewas) => `GH₵${(pesewas / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const digitsOf = (text) => text.replace(/[\s()+-]/g, "").replace(/^233(?=\d{9}$)/, "0");
const spaced = (d) => [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(" ");
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)) ?? []; } catch { return []; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing */ } },
};

/* Older browsers don't know the command attribute that opens and closes dialogs. */
if (!("command" in HTMLButtonElement.prototype)) document.addEventListener("click", (e) => {
  const b = e.target.closest("[commandfor]");
  if (b) document.getElementById(b.getAttribute("commandfor"))[b.getAttribute("command") === "close" ? "close" : "showModal"]();
});

/* Numbers that roll. The digits are decoration, so the plain text is what assistive tech reads. */
function roll(el, text) {
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  let box = $(".roll", el);
  if (!box) {
    el.innerHTML = '<span class="sr"></span><span class="roll" aria-hidden="true"></span>';
    box = $(".roll", el);
  }
  $(".sr", el).textContent = text;
  const chars = [...text];
  while (box.children.length > chars.length) box.firstChild.remove();
  while (box.children.length < chars.length) box.prepend(document.createElement("span"));
  chars.forEach((c, i) => {
    const cell = box.children[i];
    if (!/\d/.test(c)) { cell.className = ""; cell.textContent = c === " " ? "\u00a0" : c; return; }
    if (cell.className !== "col") {
      cell.className = "col";
      cell.innerHTML = `<span class="strip">${"0123456789".replace(/./g, "<span>$&</span>")}</span>`;
      cell.offsetWidth; // start from zero, so that a new digit rolls in
    }
    cell.firstChild.style.transform = `translateY(-${c}em)`;
    cell.style.width = `${cell.firstChild.children[c].getBoundingClientRect().width / parseFloat(getComputedStyle(cell).fontSize)}em`; // digits aren't all equally wide
  });
}
$$("[data-roll]").forEach((el) => roll(el, el.textContent.trim()));

// Digits are measured, so measure them again once the font is there.
document.fonts?.ready.then(() => $$("[data-roll]").forEach((el) => { const t = el.dataset.text; el.dataset.text = ""; roll(el, t); }));

function toast(text, kind = "ok") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.setAttribute("role", kind === "ok" ? "status" : "alert");
  el.append(Object.assign(document.createElement("p"), { textContent: text }));
  $("#toasts").replaceChildren(el);
  leave(el, 3000);
}
const leave = (el, wait = 0) => setTimeout(() => { el.classList.add("leaving"); setTimeout(() => el.remove(), 220); }, wait);
$$(".toast.ok").forEach((el) => { if (!/password for/.test(el.textContent)) leave(el, 6000); });

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-dismiss], [data-theme-toggle], [data-copy], [data-reveal], [data-print], [data-forget]");
  if (!el) return;
  if ("dismiss" in el.dataset) leave(el.closest(".toast"));
  if ("themeToggle" in el.dataset) {
    const root = document.documentElement;
    const dark = (root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
    const flip = () => { root.dataset.theme = dark ? "light" : "dark"; };
    document.cookie = `theme=${dark ? "light" : "dark"};path=/;max-age=31536000;samesite=lax`;
    document.startViewTransition && !calm ? document.startViewTransition(flip) : flip();
  }
  if ("copy" in el.dataset) {
    try { await navigator.clipboard.writeText(el.dataset.copy); toast("Copied"); }
    catch { toast(`Couldn't copy. Select it yourself: ${el.dataset.copy}`, "error"); }
  }
  if ("reveal" in el.dataset) {
    const input = document.getElementById(el.dataset.reveal), show = input.type === "password";
    input.type = show ? "text" : "password";
    el.setAttribute("aria-pressed", show);
    el.setAttribute("aria-label", show ? "Hide password" : "Show password");
  }
  if ("print" in el.dataset) print();
  if ("forget" in el.dataset) { store.set("orders", []); store.set("phones", []); $("[data-history]").hidden = true; toast("List cleared"); }
});
$("[data-focus]")?.focus();

/* Buttons show that they're working, and recover if the person comes back with the back button. */
document.addEventListener("submit", (e) => { const b = $("[data-busy]", e.target); if (b && !e.defaultPrevented) b.setAttribute("aria-busy", "true"); });
addEventListener("pageshow", () => $$("[aria-busy]").forEach((b) => b.removeAttribute("aria-busy")));

/* Go-to palette on seller and admin pages: Ctrl K or the search button. */
const palette = $("#palette");
if (palette) {
  const input = $("input", palette), rows = $$("li", palette), order = $("[data-order]", palette);
  let on = 0;
  const visible = () => rows.filter((r) => !r.hidden);
  const mark = () => rows.forEach((r) => $("a", r).classList.toggle("on", r === visible()[on]));
  const filter = () => {
    const q = input.value.trim().toLowerCase(), code = /^by[0-9a-z]{6,}$/.test(q);
    rows.forEach((r) => { if (r !== order) r.hidden = !r.textContent.toLowerCase().includes(q); });
    order.hidden = !code;
    if (code) { $("a", order).href = `/orders/${q.toUpperCase()}`; $("span", order).textContent = `Open order ${q.toUpperCase()}`; }
    $(".palette-empty", palette).hidden = visible().length > 0;
    on = 0; mark();
  };
  input.addEventListener("input", filter);
  palette.addEventListener("keydown", (e) => {
    const list = visible();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); on = (on + (e.key === "ArrowDown" ? 1 : -1) + list.length) % Math.max(list.length, 1); mark(); }
    if (e.key === "Enter" && e.target === input) { e.preventDefault(); if (list[on]) $("a", list[on]).click(); }
  });
  palette.addEventListener("close", () => { input.value = ""; filter(); });
  addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); palette.open ? palette.close() : palette.showModal(); } });
  mark();
}

const PREFIXES = { MTN: ["024", "025", "053", "054", "055", "059"], TELECEL: ["020", "050"], AT: ["026", "027", "056", "057"] };
const familyOf = (d) => Object.keys(PREFIXES).find((k) => PREFIXES[k].includes(d.slice(0, 3)));
function setField(input, state, message) {
  const field = input.closest(".field"), hint = $("small", field);
  field.classList.toggle("bad", state === "bad");
  field.classList.toggle("ok", state === "ok");
  input.setAttribute("aria-invalid", state === "bad");
  hint.textContent = state === "bad" ? message : hint.dataset.hint;
}
const spacePhone = (input) => { if (input.selectionStart === input.value.length && /^[\d\s]*$/.test(input.value)) input.value = spaced(digitsOf(input.value)); };

const shop = $("#shop");
if (shop) {
  const phone = $("#phone"), email = $("#email"), review = $("#review"), ported = $("[name=ported]"), mismatch = $("[data-mismatch]"), jump = $("[data-switch]");
  const group = () => $("fieldset[data-group]:not([hidden])", shop);
  const chosen = () => $("input[name=package]:checked", group());
  const size = (t) => `${t.dataset.amount}${t.dataset.unit}`;

  /* The yard: bundles pile up as the size grows, and the kiosk is painted for the network. */
  const wake = (view) => $$("[data-src], [data-srcset]", view).forEach((el) => {
    for (const key of ["src", "srcset"]) if (el.dataset[key]) { el[key] = el.dataset[key]; delete el.dataset[key]; }
  });
  const views = $$("[data-view]", shop), pileNumber = (src) => +src.match(/-(\d)\.webp/)[1];
  let wanted = "";
  async function stack(src) {
    const heap = $("[data-heap]", shop);
    if (wanted === src || (!wanted && heap.getAttribute("src") === src)) return;
    wanted = src;
    const next = heap.cloneNode();
    next.src = src;
    try { await next.decode(); } catch { return; }
    if (wanted !== src) return; // another size was picked meanwhile
    const more = pileNumber(src) > pileNumber(heap.getAttribute("src"));
    heap.replaceWith(next);
    if (!calm) next.animate(more ? [{ translate: "0 -16%" }, { translate: "0 0", offset: .5, easing: "ease-out" }, { translate: "0 -2.5%", offset: .72, easing: "ease-in" }, { translate: "0 0" }] : [{ scale: "1 1.05" }, { scale: 1 }],
      { duration: more ? 380 : 160, easing: "ease-in" });
  }
  async function dress(name) {
    const view = views.find((v) => v.dataset.view === name);
    if (!view) return; // a holiday has one look for every network
    wake(view);
    await $("img", view).decode().catch(() => {});
    if (document.body.dataset.net === name) views.forEach((v) => v.classList.toggle("on", v === view));
  }
  // Fetch the other pictures once the page has settled, unless the person is saving data.
  addEventListener("load", () => setTimeout(() => {
    if (navigator.connection?.saveData) return;
    views.forEach(wake);
    new Set($$("input[data-pile]", group()).map((i) => i.dataset.pile)).forEach((src) => { new Image().src = src; });
  }, 1200));

  function paint() {
    const t = chosen(), g = group();
    $("[data-rate-text]").textContent = t.dataset.rate;
    $("[data-net-name]").textContent = g.dataset.name;
    $("[data-bar-size]").textContent = `${size(t)} ${g.dataset.name}`;
    const open = "stock" in t.dataset;
    $("[data-pay]").disabled = !open;
    $("[data-pay-text]").textContent = open ? `Pay ${t.dataset.price}` : "Out of stock";
    stack(t.dataset.pile);
  }

  /* The price tags. Swiping them picks the one in the middle, and picking one any other way brings it there. Wide screens show them all. */
  let aim = null; // the tag that is on its way to the middle, so that the ones it passes aren't picked
  const pullOf = (mark) => mark.closest("[data-pull]");
  const place = (mark) => mark.offsetLeft + mark.offsetWidth / 2 - pullOf(mark).clientWidth / 2;
  function pullTo(input, behavior = calm ? "instant" : "smooth") {
    const mark = input.closest(".mark"), pull = pullOf(mark);
    if (pull.scrollWidth <= pull.clientWidth) return;
    aim = Math.abs(pull.scrollLeft - place(mark)) > 1 ? mark : null;
    pull.scrollTo({ left: place(mark), behavior });
  }
  $$("[data-pull]", shop).forEach((pull) => {
    const marks = $$(".mark", pull);
    const nearest = () => marks.reduce((a, b) => (Math.abs(place(b) - pull.scrollLeft) < Math.abs(place(a) - pull.scrollLeft) ? b : a));
    pull.addEventListener("scroll", () => {
      if (pull.closest("[hidden]")) return;
      if (aim) { if (Math.abs(place(aim) - pull.scrollLeft) < 2) aim = null; return; }
      const input = $("input", nearest());
      if (input.checked) return;
      input.checked = true;
      navigator.vibrate?.(6); // a small click for each size, on phones that can
      paint();
    }, { passive: true });
    pull.addEventListener("scrollend", () => { aim = null; });
    for (const type of ["touchstart", "wheel"]) pull.addEventListener(type, () => { aim = null; }, { passive: true });
    // A mouse can't swipe, so let it drag.
    let from = null, moved = false;
    pull.addEventListener("pointerdown", (e) => { moved = false; if (e.pointerType === "mouse" && !e.button && pull.scrollWidth > pull.clientWidth) from = { x: e.clientX, left: pull.scrollLeft }; });
    addEventListener("pointermove", (e) => {
      if (!from || (!moved && Math.abs(e.clientX - from.x) < 5)) return;
      moved = true; aim = null;
      pull.classList.add("held");
      pull.scrollLeft = from.left + from.x - e.clientX;
    });
    addEventListener("pointerup", () => {
      if (from && moved) { const input = $("input", nearest()); pullTo(input); setTimeout(() => pull.classList.remove("held"), calm ? 0 : 350); }
      from = null;
    });
    pull.addEventListener("click", (e) => { if (moved && e.detail) e.preventDefault(); }, true);
    pull.addEventListener("dragstart", (e) => e.preventDefault());
  });
  let width = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; pullTo(chosen(), "instant"); } });

  function show(id) {
    const link = $(`[data-network="${id}"]`);
    if (!link || link.hasAttribute("aria-current")) return;
    const mb = +chosen().dataset.mb;
    $$("[data-network]").forEach((a) => a === link ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    $$("[data-group]", shop).forEach((g) => { g.hidden = g.disabled = g.dataset.group !== id; });
    $$("[data-shut]", shop).forEach((n) => { n.hidden = n.dataset.shut !== id; });
    $$("[data-prices-of]").forEach((l) => { l.hidden = l.dataset.pricesOf !== id; });
    // Radios share one group across networks, so carry the choice over to the closest size here.
    const tiles = $$("input[name=package]", group()), pool = tiles.some((t) => "stock" in t.dataset) ? tiles.filter((t) => "stock" in t.dataset) : tiles;
    const next = pool.reduce((a, b) => (Math.abs(b.dataset.mb - mb) < Math.abs(a.dataset.mb - mb) ? b : a));
    next.checked = true;
    shop.elements.network.value = id;
    document.body.dataset.net = link.dataset.net;
    dress(link.dataset.net);
    if (!document.documentElement.dataset.day) $("meta[name=theme-color]").content = getComputedStyle(link).getPropertyValue("--net");
    pullTo(next, "instant"); paint(); checkPhone();
  }
  function checkPhone(final) {
    const d = digitsOf(phone.value), whole = /^0[25]\d{8}$/.test(d);
    $("[data-bar-to]").textContent = whole ? `to ${spaced(d)}` : "Type a number above";
    setField(phone, whole ? "ok" : final ? "bad" : "", "Enter all 10 digits, for example 024 000 0000.");
    const found = familyOf(d), wrong = whole && found !== group().dataset.family;
    const news = wrong && mismatch.hidden;
    mismatch.hidden = !wrong;
    if (!wrong) { ported.checked = false; return whole; }
    $("[data-mismatch-text]").textContent = found ? `${spaced(d)} looks like ${{ MTN: "an MTN", TELECEL: "a Telecel", AT: "an AT" }[found]} number.` : "We don't recognise the start of this number.";
    const target = $$("fieldset[data-group]", shop).find((g) => g.dataset.family === found);
    jump.hidden = !target;
    if (target) { jump.textContent = `Switch to ${target.dataset.name}`; jump.onclick = () => { show(target.dataset.group); phone.focus(); }; }
    if (news) mismatch.scrollIntoView({ block: "nearest", behavior: calm ? "instant" : "smooth" }); // the pay bar would cover it
    return ported.checked;
  }
  const checkEmail = (final) => { const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()); setField(email, ok || (!email.value && !final) ? "" : "bad", email.value ? "Check this email address. It needs an @ and a dot." : "Enter your email so we can send a receipt."); return ok; };
  shop.noValidate = true; // the messages beside each field say more than the browser's own

  shop.addEventListener("change", (e) => { if (e.target.name === "package") { paint(); pullTo(e.target); } });
  // A price in the full list picks that bundle.
  $$("[data-pick]").forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.button) return;
    e.preventDefault(); $("#prices").close();
    const input = $(`input[value="${a.dataset.pick}"]`, group());
    input.checked = true; paint(); pullTo(input);
  }));
  $$("[data-network]").forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.button) return;
    e.preventDefault(); show(a.dataset.network); history.replaceState(null, "", a.href);
  }));
  phone.addEventListener("input", () => { spacePhone(phone); checkPhone(); });
  phone.addEventListener("blur", () => checkPhone(phone.value !== ""));
  email.addEventListener("blur", () => checkEmail());

  const phones = store.get("phones").filter((p) => /^0\d{9}$/.test(p));
  if (phones.length) {
    const box = $("[data-recent]");
    box.hidden = false;
    for (const p of phones) {
      const b = Object.assign(document.createElement("button"), { type: "button", className: "chip", textContent: spaced(p) });
      b.onclick = () => { phone.value = spaced(p); checkPhone(); };
      box.append(b);
    }
  }
  const contacts = $("[data-contacts]");
  if (navigator.contacts?.select) {
    contacts.hidden = false;
    contacts.addEventListener("click", async () => {
      const [person] = await navigator.contacts.select(["tel"]).catch(() => []);
      if (person?.tel?.[0]) { phone.value = spaced(digitsOf(person.tel[0])); checkPhone(true); }
    });
  }

  shop.addEventListener("submit", (e) => {
    const pay = $("[data-pay]");
    if (review.returnValue === "yes") { pay.setAttribute("aria-busy", "true"); return; }
    e.preventDefault();
    if (!checkPhone(true)) { if (mismatch.hidden) phone.focus(); else ported.focus(); return; }
    if (!checkEmail(true)) { email.focus(); return; }
    const t = chosen(), d = digitsOf(phone.value);
    $("[data-review-phone]").textContent = spaced(d);
    $("[data-review-bundle]").textContent = size(t);
    $("[data-review-network]").textContent = group().dataset.name;
    $("[data-review-price]").textContent = t.dataset.price;
    review.showModal();
  });
  $("[data-confirm]").addEventListener("click", () => {
    store.set("phones", [digitsOf(phone.value), ...phones.filter((p) => p !== digitsOf(phone.value))].slice(0, 4));
    review.close("yes");
    shop.requestSubmit();
  });
  addEventListener("pageshow", () => { review.returnValue = ""; });
  review.addEventListener("close", () => { if (review.returnValue !== "yes") $("[data-pay]").focus(); });

  // Coming back to this page, the browser restores the fields but not the tags' place.
  addEventListener("pageshow", () => { pullTo(chosen(), "instant"); paint(); checkPhone(); });
  pullTo(chosen(), "instant"); paint(); checkPhone();
}

const calc = $("[data-calc]");
if (calc) {
  const bundle = $("select", calc), price = $("[data-price-slider]", calc), count = $("[data-count-slider]", calc), fee = +calc.dataset.fee;
  const paint = () => {
    const p = +price.value;
    const { base } = bundle.selectedOptions[0].dataset, charge = Math.ceil((p * fee) / 10000), each = p - base - charge;
    for (const [key, value] of [["price", p], ["cost", base], ["fee", charge], ["each", each]]) $(`[data-calc-${key}]`, calc).textContent = ghs(value).replace("GH₵-", "-GH₵");
    $("[data-calc-count]", calc).textContent = count.value;
    roll($("[data-roll=calc]", calc), ghs(Math.max(each, 0) * count.value * 30));
  };
  bundle.addEventListener("change", () => {
    const { base, floor } = bundle.selectedOptions[0].dataset;
    price.min = floor; price.max = Math.ceil((base * 1.5) / 10) * 10; price.value = Math.ceil((base * 1.15) / 10) * 10;
    paint();
  });
  [price, count].forEach((el) => el.addEventListener("input", paint));
  paint();
}

/* Order page: remembers the order on this device and swaps in progress as it happens. */
if ($("#live")) {
  const { order, label, phone } = $("#live").dataset;
  store.set("orders", [{ order, label, phone, at: Date.now() }, ...store.get("orders").filter((o) => o.order !== order)].slice(0, 10));
  const check = async () => {
    const now = $("#live");
    if (!("live" in now.dataset)) return;
    if (!document.hidden) try {
      const res = await fetch(location.pathname);
      const next = $("#live", new DOMParser().parseFromString(await res.text(), "text/html"));
      if (res.ok && next && next.dataset.status !== now.dataset.status) {
        const swap = () => { now.replaceWith(next); $$("[data-roll]", next).forEach((el) => roll(el, el.textContent.trim())); };
        document.startViewTransition && !calm ? document.startViewTransition(swap) : swap();
      }
    } catch { /* offline: try again on the next round */ }
    setTimeout(check, 8000);
  };
  setTimeout(check, 5000);
}
const past = $("[data-history]");
if (past) {
  const orders = store.get("orders").filter((o) => /^BY[0-9A-Z]+$/.test(o.order));
  past.hidden = orders.length === 0;
  for (const o of orders) {
    const li = document.createElement("li"), main = document.createElement("div"), link = document.createElement("a");
    li.className = "row"; main.className = "row-main"; link.className = "row-link";
    link.href = `/orders/${o.order}`; link.setAttribute("aria-label", `Open order ${o.order}`);
    main.append(Object.assign(document.createElement("b"), { textContent: `${o.label} for ${spaced(o.phone)}` }), Object.assign(document.createElement("small"), { textContent: `${o.order}, ${new Date(o.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` }));
    li.append(main, link); $("ul", past).append(li);
  }
}

$$("[data-strength]").forEach((input) => {
  const meter = Object.assign(document.createElement("div"), { className: "strength", innerHTML: "<i></i><i></i><i></i><i></i>" });
  meter.setAttribute("aria-hidden", "true");
  input.closest(".control").after(meter);
  input.addEventListener("input", () => {
    const v = input.value;
    meter.dataset.level = !v ? 0 : v.length < 8 ? 1 : Math.min(4, 2 + (v.length >= 12) + (/\d/.test(v) && /[^\w\s]|[A-Z]/.test(v)));
  });
});
const slug = $("[data-slug]");
if (slug) $("#store").addEventListener("input", (e) => {
  const name = e.target.value.trim();
  slug.textContent = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "your-store";
  const sign = $("[data-sign]"), text = name || "Your store";
  sign.textContent = text;
  sign.setAttribute("font-size", Math.min(sign.dataset.high, Math.round(sign.dataset.wide / (text.length * 0.64))));
});

/* Search and status filters over lists. */
$$("[data-list]").forEach((list) => {
  const input = $("[data-filter]", list);
  if (!input) return;
  let tone = "";
  const run = () => {
    const q = input.value.toLowerCase().replace(/\s/g, "");
    let shown = 0;
    $$(".rows > li", list).forEach((li) => { li.hidden = !((!tone || li.dataset.toneOf === tone) && li.textContent.toLowerCase().replace(/\s/g, "").includes(q)); shown += !li.hidden; });
    $(".no-matches", list).hidden = shown > 0;
    $(".rows", list).hidden = shown === 0;
  };
  input.addEventListener("input", run);
  $$("[data-tone]", list).forEach((b) => b.addEventListener("click", () => { tone = b.dataset.tone; $$("[data-tone]", list).forEach((x) => x.setAttribute("aria-pressed", x === b)); run(); }));
});

const prices = $("[data-prices]");
if (prices) {
  const inputs = $$(".stepper input", prices), fee = +prices.dataset.fee;
  const read = (i) => Math.round(parseFloat(i.value) * 100);
  const paint = (i) => {
    const p = read(i), out = $("[data-profit]", i.closest(".row")), profit = p - i.dataset.base - Math.ceil((p * fee) / 10000), low = !(p >= +i.dataset.floor);
    i.closest(".stepper").classList.toggle("bad", low);
    out.classList.toggle("loss", low);
    out.textContent = Number.isNaN(p) ? "Enter a price" : low ? "Too low" : `+${ghs(profit)}`;
    const changed = inputs.filter((x) => read(x) !== Math.round(x.defaultValue * 100)).length;
    $("[data-changes]", prices).textContent = changed ? `${changed} ${changed === 1 ? "price" : "prices"} changed` : "No changes yet";
  };
  const set = (i, p) => { i.value = (Math.max(p, +i.dataset.floor) / 100).toFixed(2); paint(i); };
  inputs.forEach((i) => i.addEventListener("input", () => paint(i)));
  $$("[data-step]", prices).forEach((b) => b.addEventListener("click", () => { const i = $("input", b.parentElement); set(i, (read(i) || 0) + +b.dataset.step); }));
  $("[data-markup]", prices).addEventListener("input", (e) => {
    $("[data-markup-out]", prices).textContent = `${e.target.value}% above our price`;
    inputs.forEach((i) => set(i, Math.ceil((i.dataset.base * (100 + +e.target.value)) / 1000) * 10));
  });
}
const withdraw = $("[data-withdraw]");
if (withdraw) $$("[data-share]", withdraw).forEach((b) => b.addEventListener("click", () => {
  $("#amount").value = (Math.max(Math.floor(withdraw.dataset.balance * b.dataset.share), 1000) / 100).toFixed(2);
  $$("[data-share]", withdraw).forEach((x) => x.setAttribute("aria-pressed", x === b));
}));
const markups = $("[data-markups]");
if (markups) {
  const paint = () => {
    const r = +markups.elements.retail.value || 0, s = +markups.elements.seller.value || 0, up = (n) => Math.ceil(Math.round(n * 100) / 1000) * 10;
    const mine = up(1000 * (1 + r / 100));
    $("[data-example]", markups).textContent = `Example: a bundle that costs you GH₵10.00 sells for ${ghs(mine)} on your store, and you keep ${ghs(mine - 1000 - Math.ceil((mine * markups.dataset.fee) / 10000))}. Sellers get it for ${ghs(up(1000 * (1 + s / 100)))}.`;
  };
  $$("[data-pair]", markups).forEach((range) => {
    const box = markups.elements[range.dataset.pair];
    range.addEventListener("input", () => { box.value = range.value; paint(); });
    box.addEventListener("input", () => { range.value = box.value; paint(); });
  });
  paint();
}
