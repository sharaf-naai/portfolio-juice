import gsap from 'gsap';
import { bottleImage, content, flavours, type FlavourId } from '../content';
import { icons } from '../icons';

/**
 * Shop panel: slides in from the right when "Shop all" or "Order now" is clicked.
 * Two tabs: a demo shop (flavours, pack sizes, a basket) and a store finder for Marrakech
 * with an illustrated map. Nothing is sold: checkout shows a friendly demo note.
 */
export const shopConfig = {
  open: { duration: 0.55, ease: 'power3.out', stagger: 0.05 },
  close: { duration: 0.35, ease: 'power2.in' },
  bump: { scale: 1.35, duration: 0.4 }, // basket counter pop on add
};

type ProductId = FlavourId | 'mixed';
type Line = { id: ProductId; size: number; qty: number };

const shop = content.shop;
const basket: Line[] = [];
const chosenSize: Record<string, number> = {};
let panel: HTMLElement;
let lastFocus: HTMLElement | null = null;
let openTl: gsap.core.Timeline | undefined;
let hooks: { onOpen(): void; onClose(): void } = { onOpen() {}, onClose() {} };

const money = (n: number) => `${n} ${shop.currency}`;
const priceOf = (size: number) => shop.packs.find((p) => p.size === size)!.price;

function thumb(id: ProductId): string {
  const img = (f: FlavourId, cls = '') =>
    `<img class="${cls}" src="${flavours[f].still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" loading="lazy" />`;
  return id === 'mixed'
    ? `<span class="product__thumb product__thumb--mixed">${img('mojito')}${img('orange')}${img('grape')}</span>`
    : `<span class="product__thumb">${img(id)}</span>`;
}

function mapSvg(): string {
  const s = shop.stores;
  // An illustrated, not-to-scale Marrakech: the walled Médina, the Guéliz grid, the palm grove.
  return `<svg class="map" viewBox="0 0 400 280" role="img" aria-label="Map of jouci spots in ${s.city}">
  <rect class="map__ground" width="400" height="280" rx="18"/>
  <path class="map__palms" d="M280 20 C 330 8, 392 20, 392 60 C 392 92, 352 104, 316 92 C 284 82, 260 40, 280 20 Z"/>
  <path class="map__medina" d="M214 128 C 236 110, 292 112, 312 132 C 330 150, 326 206, 300 222 C 272 238, 228 232, 212 210 C 196 186, 194 144, 214 128 Z"/>
  <g class="map__grid">
    <path d="M70 60 H180 M64 84 H186 M60 108 H184 M66 132 H176 M88 44 V146 M116 40 V150 M144 42 V150 M170 50 V140"/>
  </g>
  <path class="map__road" d="M40 236 C 120 230, 150 180, 214 170 M132 150 C 160 150, 190 150, 214 160 M182 96 C 220 96, 250 90, 290 70 M300 222 C 330 246, 360 256, 392 258"/>
  <text class="map__label" x="78" y="34">Guéliz</text>
  <text class="map__label" x="232" y="104">Médina</text>
  <text class="map__label" x="120" y="250">Hivernage</text>
  <text class="map__label" x="300" y="116">Palmeraie</text>
  ${s.list
    .map(
      (st) => `<g class="map__pin" data-store="${st.id}" transform="translate(${st.x} ${st.y})">
    <path d="M0 0 C -9 -12, -12 -18, -12 -24 A12 12 0 1 1 12 -24 C 12 -18, 9 -12, 0 0 Z"/>
    <circle cx="0" cy="-24" r="4.5"/>
  </g>`,
    )
    .join('')}
</svg>`;
}

export function renderShop(): string {
  return `<div class="shop" id="shop" hidden>
  <div class="shop__backdrop" data-shop-close></div>
  <aside class="shop__panel" role="dialog" aria-modal="true" aria-labelledby="shop-title">
    <header class="shop__head">
      <h2 class="display shop__title" id="shop-title">${shop.title}</h2>
      <button class="shop__close" type="button" data-shop-close aria-label="${shop.close}">${icons.close}</button>
    </header>
    <div class="shop__tabs" role="tablist">
      <button class="shop__tab" role="tab" id="tab-shop" aria-controls="pane-shop" aria-selected="true" data-tab="shop">${shop.tabs.shop}</button>
      <button class="shop__tab" role="tab" id="tab-stores" aria-controls="pane-stores" aria-selected="false" data-tab="stores" tabindex="-1">${shop.tabs.stores}</button>
    </div>

    <div class="shop__body" data-lenis-prevent>
      <section class="shop__pane" id="pane-shop" role="tabpanel" aria-labelledby="tab-shop">
        <ul class="products">
          ${shop.products
            .map(
              (p) => `<li class="product" data-product="${p.id}">
            ${thumb(p.id as ProductId)}
            <div class="product__info">
              <h3 class="product__name">${p.name}</h3>
              <p class="product__line">${p.line}</p>
              <div class="product__packs" role="radiogroup" aria-label="Pack size for ${p.name}">
                ${shop.packs
                  .map(
                    (k, i) =>
                      `<button type="button" class="chip" role="radio" aria-checked="${i === 0}" data-size="${k.size}">${shop.packLabel(k.size)}</button>`,
                  )
                  .join('')}
              </div>
            </div>
            <div class="product__buy">
              <span class="product__price">${money(shop.packs[0].price)}</span>
              <button type="button" class="pill pill--ink product__add" data-add="${p.id}"><span class="arrow">${icons.plus}</span>${shop.add}</button>
            </div>
          </li>`,
            )
            .join('')}
        </ul>
      </section>

      <section class="shop__pane" id="pane-stores" role="tabpanel" aria-labelledby="tab-stores" hidden>
        <p class="stores__intro">${shop.stores.intro}</p>
        <label class="stores__search">
          <span class="sr-only">${shop.stores.search}</span>
          ${icons.search}
          <input type="search" placeholder="${shop.stores.search}" autocomplete="off" />
        </label>
        ${mapSvg()}
        <ul class="stores">
          ${shop.stores.list
            .map(
              (st) => `<li class="store" data-store="${st.id}" tabindex="0">
            <span class="store__pin">${icons.pin}</span>
            <span class="store__text">
              <strong>${st.name} · ${st.area}</strong>
              <span>${st.where}</span>
              <span class="store__hours">${st.hours}</span>
            </span>
          </li>`,
            )
            .join('')}
        </ul>
        <p class="stores__none" hidden>${shop.stores.none}</p>
      </section>
    </div>

    <footer class="shop__basket">
      <h3 class="shop__basket-title">${shop.basket.title}</h3>
      <ul class="basket"></ul>
      <p class="basket__empty">${shop.basket.empty}</p>
      <div class="basket__total"><span>${shop.basket.total}</span><strong class="basket__sum">${money(0)}</strong></div>
      <button type="button" class="pill pill--ink shop__checkout" disabled><span class="arrow">${icons.arrowRight}</span>${shop.checkout}</button>
      <p class="shop__demo" role="status" hidden>${shop.demo}</p>
    </footer>
  </aside>
</div>`;
}

// --- Basket ---------------------------------------------------------------------

function renderBasket() {
  const list = panel.querySelector<HTMLElement>('.basket')!;
  const name = (id: ProductId) => shop.products.find((p) => p.id === id)!.name;
  list.innerHTML = basket
    .map(
      (l, i) => `<li class="basket__line">
      <span>${l.qty} × ${name(l.id)} <small>${shop.packLabel(l.size)}</small></span>
      <span class="basket__price">${money(priceOf(l.size) * l.qty)}</span>
      <button type="button" class="basket__remove" data-remove="${i}" aria-label="${shop.basket.remove} ${name(l.id)}">${icons.close}</button>
    </li>`,
    )
    .join('');
  const count = basket.reduce((n, l) => n + l.qty, 0);
  const total = basket.reduce((n, l) => n + priceOf(l.size) * l.qty, 0);
  panel.querySelector('.basket__sum')!.textContent = money(total);
  panel.querySelector<HTMLElement>('.basket__empty')!.hidden = count > 0;
  panel.querySelector<HTMLButtonElement>('.shop__checkout')!.disabled = count === 0;
  panel.querySelector<HTMLElement>('.shop__demo')!.hidden = true;
  document.querySelectorAll<HTMLElement>('.basket-count').forEach((b) => {
    b.textContent = String(count);
    b.hidden = count === 0;
  });
}

function add(id: ProductId) {
  const size = chosenSize[id] ?? shop.packs[0].size;
  const line = basket.find((l) => l.id === id && l.size === size);
  if (line) line.qty++;
  else basket.push({ id, size, qty: 1 });
  renderBasket();
  const b = shopConfig.bump;
  gsap.fromTo('.basket-count', { scale: b.scale }, { scale: 1, duration: b.duration, ease: 'back.out(3)' });
}

// --- Store finder -----------------------------------------------------------------

function focusStore(id: string | null) {
  panel.querySelectorAll<HTMLElement>('[data-store]').forEach((el) => el.classList.toggle('is-active', el.dataset.store === id));
}

function filterStores(q: string) {
  const query = q.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  let shown = 0;
  for (const st of shop.stores.list) {
    const hit = !query || norm(`${st.area} ${st.name} ${st.where}`).includes(query);
    panel.querySelectorAll<HTMLElement>(`[data-store="${st.id}"]`).forEach((el) => el.classList.toggle('is-hidden', !hit));
    if (hit) shown++;
  }
  panel.querySelector<HTMLElement>('.stores__none')!.hidden = shown > 0;
  const first = shop.stores.list.find((st) => !panel.querySelector(`.store[data-store="${st.id}"]`)!.classList.contains('is-hidden'));
  focusStore(query && first ? first.id : null);
}

// --- Open / close ------------------------------------------------------------------

function selectTab(tab: 'shop' | 'stores') {
  panel.querySelectorAll<HTMLButtonElement>('.shop__tab').forEach((t) => {
    const on = t.dataset.tab === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
  });
  panel.querySelector<HTMLElement>('#pane-shop')!.hidden = tab !== 'shop';
  panel.querySelector<HTMLElement>('#pane-stores')!.hidden = tab !== 'stores';
}

export function openShop(focus?: string) {
  const root = document.getElementById('shop')!;
  if (!root.hidden) return;
  lastFocus = document.activeElement as HTMLElement;
  root.hidden = false;
  document.getElementById('show')!.inert = true;
  hooks.onOpen();
  selectTab('shop');
  const o = shopConfig.open;
  openTl?.kill();
  openTl = gsap
    .timeline()
    .fromTo('.shop__backdrop', { autoAlpha: 0 }, { autoAlpha: 1, duration: o.duration })
    .fromTo('.shop__panel', { xPercent: 100 }, { xPercent: 0, duration: o.duration, ease: o.ease }, 0)
    .fromTo('.product', { x: 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: o.duration, stagger: o.stagger, ease: o.ease }, 0.12);
  const target = focus ? panel.querySelector<HTMLElement>(`.product[data-product="${focus}"]`) : null;
  panel.querySelectorAll('.product').forEach((p) => p.classList.toggle('is-picked', p === target));
  (target ? target.querySelector<HTMLElement>('.product__add')! : panel.querySelector<HTMLElement>('.shop__close')!).focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'nearest' });
}

export function closeShop() {
  const root = document.getElementById('shop')!;
  if (root.hidden) return;
  const c = shopConfig.close;
  openTl?.kill();
  gsap
    .timeline({
      onComplete: () => {
        root.hidden = true;
        document.getElementById('show')!.inert = false;
        hooks.onClose();
        lastFocus?.focus({ preventScroll: true });
      },
    })
    .to('.shop__panel', { xPercent: 100, duration: c.duration, ease: c.ease })
    .to('.shop__backdrop', { autoAlpha: 0, duration: c.duration }, 0);
}

/** Wires the panel once. `onOpen`/`onClose` pause and resume page scrolling. */
export function bindShop(h: typeof hooks) {
  hooks = h;
  panel = document.querySelector<HTMLElement>('.shop__panel')!;

  panel.addEventListener('click', (e) => {
    const t = e.target as Element;
    const chip = t.closest<HTMLButtonElement>('.chip');
    if (chip) {
      const product = chip.closest<HTMLElement>('.product')!;
      const id = product.dataset.product!;
      chosenSize[id] = Number(chip.dataset.size);
      product.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-checked', String(c === chip)));
      product.querySelector('.product__price')!.textContent = money(priceOf(chosenSize[id]));
      return;
    }
    const addBtn = t.closest<HTMLElement>('[data-add]');
    if (addBtn) return add(addBtn.dataset.add as ProductId);
    const rm = t.closest<HTMLElement>('[data-remove]');
    if (rm) {
      basket.splice(Number(rm.dataset.remove), 1);
      return renderBasket();
    }
    const tab = t.closest<HTMLElement>('.shop__tab');
    if (tab) return selectTab(tab.dataset.tab as 'shop' | 'stores');
    const store = t.closest<HTMLElement>('[data-store]');
    if (store) return focusStore(store.dataset.store!);
    if (t.closest('.shop__checkout')) panel.querySelector<HTMLElement>('.shop__demo')!.hidden = false;
  });
  panel.querySelector('input')!.addEventListener('input', (e) => filterStores((e.target as HTMLInputElement).value));
  panel.querySelector('.stores')!.addEventListener('keydown', (e) => {
    const ke = e as KeyboardEvent;
    const store = (ke.target as Element).closest<HTMLElement>('.store');
    if (store && (ke.key === 'Enter' || ke.key === ' ')) {
      ke.preventDefault();
      focusStore(store.dataset.store!);
    }
  });

  document.addEventListener('click', (e) => {
    const t = e.target as Element;
    const opener = t.closest<HTMLElement>('[data-shop]');
    if (opener) {
      e.preventDefault();
      e.stopImmediatePropagation(); // not an in-page anchor
      return openShop(opener.dataset.shop || undefined);
    }
    if (t.closest('[data-shop-close]')) closeShop();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (document.getElementById('shop')!.hidden) return;
    if (e.key === 'Escape') return closeShop();
    if (e.key === 'Tab') {
      // Keep focus inside the panel while it's open.
      const f = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex="0"]')].filter((el) => el.offsetParent);
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  renderBasket();
}
