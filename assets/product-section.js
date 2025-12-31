/* --- Componente de galería --- */
if (!customElements.get('product-gallery')) {
  customElements.define('product-gallery', class ProductGallery extends HTMLElement {
    constructor() {
      super();
      this.mainList  = this.querySelector('.product-gallery__main-list');
      this.mainSlides= Array.from(this.mainList.children);
      this.thumbnails= this.querySelectorAll('.product-gallery__thumbnail-button');
      this.thumbnailNavPrev = this.querySelector('.thumbnail-nav-button[aria-label="Anterior"]');
      this.thumbnailNavNext = this.querySelector('.thumbnail-nav-button[aria-label="Siguiente"]');
      this.thumbnailList    = this.querySelector('.product-gallery__thumbnail-list');
      this.mainNavPrev = this.querySelector('.gallery-main-nav-button--prev');
      this.mainNavNext = this.querySelector('.gallery-main-nav-button--next');

      if (this.thumbnails.length) {
        this.thumbnails.forEach(thumb => thumb.addEventListener('click', this.onThumbnailClick.bind(this)));
      }
      if (this.thumbnailNavPrev && this.thumbnailNavNext) {
        this.thumbnailNavPrev.addEventListener('click', () => this.scrollThumbnails(-1));
        this.thumbnailNavNext.addEventListener('click', () => this.scrollThumbnails(1));
      }
      if (this.mainNavPrev && this.mainNavNext) {
        this.mainNavPrev.addEventListener('click', () => this.changeSlide('prev'));
        this.mainNavNext.addEventListener('click', () => this.changeSlide('next'));
      }

      this.touchStartX = 0;
      this.touchEndX = 0;
      this.mainList.addEventListener('touchstart', (e) => this.touchStartX = e.changedTouches[0].screenX, false);
      this.mainList.addEventListener('touchend', (e) => { this.touchEndX = e.changedTouches[0].screenX; this.handleSwipe(); }, false);
    }

    updateGallery(mediaId) {
      const targetSlide = this.querySelector(`.product-gallery__main-item[data-media-id="${mediaId}"]`);
      if (!targetSlide) return;
      const current = this.querySelector('.product-gallery__main-item:not(.hidden)');
      if (current) current.classList.add('hidden');
      targetSlide.classList.remove('hidden');
      this.updateActiveThumbnail(mediaId);
    }
    onThumbnailClick(e) { e.preventDefault(); this.updateGallery(e.currentTarget.dataset.targetMediaId); }
    updateActiveThumbnail(mediaId) {
      this.thumbnails.forEach(thumb => {
        thumb.removeAttribute('aria-current');
        if (thumb.dataset.targetMediaId === mediaId) thumb.setAttribute('aria-current', 'true');
      });
    }
    scrollThumbnails(direction) {
  if (!this.thumbnailList) return;
  const vertical = getComputedStyle(this.thumbnailList).flexDirection === 'column';
  const amount   = (vertical ? this.thumbnailList.clientHeight : this.thumbnailList.clientWidth) * 0.8 * direction;
  this.thumbnailList.scrollBy(vertical ? { top: amount, behavior: 'smooth' } 
                                       : { left: amount, behavior: 'smooth' });
}

    handleSwipe() {
      const t = 50;
      if (this.touchEndX < this.touchStartX - t) this.changeSlide('next');
      if (this.touchEndX > this.touchStartX + t) this.changeSlide('prev');
    }
    changeSlide(direction) {
      const current = this.querySelector('.product-gallery__main-item:not(.hidden)');
      const idx = this.mainSlides.indexOf(current);
      let next = direction === 'next' ? (idx + 1) % this.mainSlides.length : (idx - 1 + this.mainSlides.length) % this.mainSlides.length;
      const nextMediaId = this.mainSlides[next].dataset.mediaId;
      this.updateGallery(nextMediaId);
    }
  });
}

/* --- Clase principal del producto --- */
if (!window.CustomProductSection) window.CustomProductSection = {};
if (!window.CustomProductSection['{{ section.id }}']) {
  window.CustomProductSection['{{ section.id }}'] = class CustomProductSection {
    constructor(container) {
      this.container = container;
      this.isGiftOnly = this.container.dataset.giftOnly === 'true';

      this.form = this.container.querySelector('form');
      this.variantSelectors = this.container.querySelectorAll('.variant-select');
      this.hiddenVariantInput = this.container.querySelector('input[name="id"]');
      this.submitButton = this.container.querySelector('button[type="submit"]');
      this.priceContainer = this.container.querySelector('.product-price-container');
      this.cartDiscount = parseFloat(this.container.dataset.cartDiscount || '0');

      this.skuContainer = this.container.querySelector('[data-sku-container]');
      this.inventoryContainer = this.container.querySelector('[data-inventory-container]');
      this.quantityInput = this.container.querySelector('.quantity__input');
      this.quantityButtons = this.container.querySelectorAll('.quantity__button');

      this.giftSelect = this.container.querySelector('#Gift-{{ section.id }}');
      if (this.giftSelect) {
        const firstAvail = Array.from(this.giftSelect.options).find(o => o.value && !o.disabled);
        if (firstAvail) this.giftSelect.value = firstAvail.value;
      }
      this.giftPicker = this.container.querySelector('[data-gift-picker]');

      const variantDataElement = document.querySelector('[data-product-variants-for-section="{{ section.id }}"]');
      if (!variantDataElement) { console.error('Variant data JSON script not found'); return; }
      this.variantData = JSON.parse(variantDataElement.textContent);

      this.variantSelectors.forEach(s => s.addEventListener('change', this.onVariantChange.bind(this)));

      this.quantityButtons.forEach(button => {
        button.addEventListener('click', () => {
          if (button.name === 'plus') this.quantityInput.stepUp(); else this.quantityInput.stepDown();
        });
      });

      if (this.quantityInput) {
        this.quantityInput.addEventListener('input', () => {
          const max = parseInt(this.quantityInput.max);
          if (!isNaN(max) && parseInt(this.quantityInput.value) > max) this.quantityInput.value = max;
        });
      }

      this.init();
      this.selectVariantFromURL();
      this.decorateVariantSelects();

      this.form.addEventListener('submit', this.onAddToCart.bind(this));
    }

    init() {
      const v = this.getCurrentVariant();
      if (v) {
        this.updatePrice(v);
        this.updateSubmitButton(v);
        this.updateSku(v);
        this.updateInventory(v);
        this.updateQuantityRules(v);
        this.updateMedia(v);
        this.initCollapsibleDescription();
        this.updateTitle(v);
      }
    }

    initCollapsibleDescription() {
      const wrap = this.container.querySelector('[data-product-description]');
      if (!wrap) return;
      const content = wrap.querySelector('[data-description-content]');
      const toggle  = wrap.querySelector('[data-description-toggle]');
      if (!content || !toggle) return;

      toggle.addEventListener('click', () => {
        const isExpanded = wrap.classList.contains('is-expanded');
        wrap.classList.toggle('is-expanded');
        toggle.querySelector('.expand-text--more').classList.toggle('hidden', !isExpanded);
        toggle.querySelector('.expand-text--less').classList.toggle('hidden', isExpanded);
      });

      setTimeout(() => {
        if (content.scrollHeight <= 100) {
          toggle.style.display = 'none';
          wrap.classList.add('is-fully-visible');
        } else {
          toggle.style.display = '';
          wrap.classList.remove('is-fully-visible');
        }
      }, 150);
    }

    selectVariantFromURL() {
      const id = new URLSearchParams(location.search).get('variant');
      if (!id) return;

      const v = this.variantData.find(x => String(x.id) === String(id));
      if (!v) return;

      this.variantSelectors.forEach((s, i) => {
        const val = (v.options[i] || '').trim();
        if (val) s.value = val;
      });

      this.hiddenVariantInput.value = v.id;
      this.updatePrice(v);
      this.updateSubmitButton(v);
      this.updateMedia(v);
      this.updateSku(v);
      this.updateInventory(v);
      this.updateQuantityRules(v);
      this.decorateVariantSelects();
      this.updateTitle(v);
    }

    onVariantChange() {
      const v = this.getCurrentVariant();
      if (!v) return;

      this.hiddenVariantInput.value = v.id;
      this.updatePrice(v);
      this.updateSubmitButton(v);
      this.updateMedia(v);
      this.updateSku(v);
      this.updateInventory(v);
      this.updateQuantityRules(v);
      this.decorateVariantSelects();
      this.updateTitle(v);

      const url = new URL(window.location);
      url.searchParams.set('variant', v.id);
      window.history.replaceState({}, '', url);
    }

    getCurrentVariant() {
      if (this.variantSelectors.length > 0) {
        const selectedOptions = Array.from(this.variantSelectors).map(s => s.value);
        return this.variantData.find(v =>
          selectedOptions.every((opt, i) => (v.options[i] || '').trim() === (opt || '').trim())
        );
      }
      return this.variantData.length ? this.variantData[0] : null;
    }

    updateTitle(variant) {
      const variantSpan = this.container.querySelector('[data-title-variant]');
      if (!variantSpan) return;
      const vt = (variant && variant.title) ? String(variant.title).trim() : '';
      if (vt && !/^(default title|default)$/i.test(vt)) {
        variantSpan.textContent = ' - ' + vt;
      } else {
        variantSpan.textContent = '';
      }
    }

    updateSku(variant) {
      if (!this.skuContainer) return;
      const skuEl = this.skuContainer.querySelector('[data-product-sku]');
      if (variant && variant.sku) {
        skuEl.textContent = variant.sku;
        this.skuContainer.style.display = 'block';
      } else {
        this.skuContainer.style.display = 'none';
      }
    }

    updateQuantityRules(variant) {
      if (!this.quantityInput || !variant) return;
      const isAvailable = variant.available;
      const hardLimit = variant.inventory_management === 'shopify' && variant.inventory_policy === 'deny';

      if (!isAvailable) {
        this.quantityInput.value = 1;
        this.quantityInput.removeAttribute('max');
        this.quantityButtons.forEach(btn => btn.disabled = true);
      } else if (hardLimit) {
        this.quantityInput.max = variant.inventory_quantity;
        this.quantityButtons.forEach(btn => btn.disabled = false);
        if (parseInt(this.quantityInput.value) > variant.inventory_quantity) {
          this.quantityInput.value = variant.inventory_quantity;
        }
      } else {
        this.quantityInput.removeAttribute('max');
        this.quantityButtons.forEach(btn => btn.disabled = false);
      }
    }

    updateInventory(variant) {
      if (!this.inventoryContainer) return;
      const show = this.inventoryContainer.dataset.showInventory === 'true';
      if (!show || variant.inventory_management !== 'shopify') { this.inventoryContainer.innerHTML = ''; return; }

      const threshold = parseInt(this.inventoryContainer.dataset.lowStockThreshold, 10);
      let html = '';
      this.inventoryContainer.classList.remove('low-stock', 'sold-out');

      if (variant.inventory_quantity <= 0 && variant.inventory_policy === 'deny') {
        html = `<span>${this.inventoryContainer.dataset.soldOutMessage}</span>`;
        this.inventoryContainer.classList.add('sold-out');
      } else if (variant.inventory_quantity <= threshold && variant.inventory_policy === 'deny') {
        html = `<span>${this.inventoryContainer.dataset.lowStockMessage.replace('[quantity]', variant.inventory_quantity)}</span>`;
        this.inventoryContainer.classList.add('low-stock');
      } else {
        html = `<span>${this.inventoryContainer.dataset.inStockMessage.replace('[quantity]', variant.inventory_quantity)}</span>`;
      }
      this.inventoryContainer.innerHTML = html;
    }

    updatePrice(variant) {
      if (!this.priceContainer) return;

      if (this.isGiftOnly) {
        const salePrice = variant.formatted_price;
        this.priceContainer.innerHTML = `
          <s class="price-item price-item--compare">${salePrice}</s>
          <span class="price-item price-item--sale" style="color:#067647;font-weight:800">GRATIS</span>
        `;
        return;
      }

      this.priceContainer.innerHTML = '';
      const salePrice    = variant.formatted_price;
      const comparePrice = variant.formatted_compare_at_price;
      const hasCompare   = variant.compare_at_price > variant.price;
      const hasCartDisc  = !!this.cartDiscount && this.cartDiscount > 0;

      let priceHTML = '';
      if (hasCompare) {
        priceHTML = `
          <span class="price-item price-item--sale">${salePrice}</span>
          <s class="price-item price-item--compare">${comparePrice}</s>
        `;
      } else if (hasCartDisc) {
        const disc = Math.max(0, Math.min(100, this.cartDiscount));
        const discountedCents = Math.round(variant.price * (100 - disc) / 100);
        priceHTML = `
          <span class="price-item price-item--sale">${this.formatMoney(discountedCents)}</span>
          <s class="price-item price-item--compare">${salePrice}</s>
          <small class="caption" style="margin-left:6px;">(se aplica en el carrito −${disc}%)</small>
        `;
      } else {
        priceHTML = `<span class="price-item price-item--regular">${salePrice}</span>`;
      }
      this.priceContainer.innerHTML = priceHTML;
    }

    updateSubmitButton(variant) {
      if (this.isGiftOnly) {
        if (this.submitButton) { this.submitButton.disabled = true; this.submitButton.classList.add('hidden'); }
        return;
      }
      if (!this.submitButton) return;
      this.submitButton.disabled = !variant.available;
      this.submitButton.querySelector('span').textContent = variant.available
        ? '{{ 'products.product.add_to_cart' | t }}'
        : '{{ 'products.product.sold_out' | t }}';
    }

    updateMedia(variant) {
      const mediaId = variant.featured_media_id;
      if (!mediaId) return;
      const galleryEl = this.container.closest('section').querySelector('product-gallery');
      if (galleryEl && typeof galleryEl.updateGallery === 'function') galleryEl.updateGallery(mediaId.toString());
    }

    onAddToCart(event) {
      event.preventDefault();
      if (this.isGiftOnly) { alert('Este producto no está a la venta. Se entrega solo como obsequio.'); return; }

      this.submitButton.disabled = true;
      this.submitButton.querySelector('span').textContent = 'Agregando...';

      const formData = new FormData(this.form);
      const qty = parseInt(this.quantityInput?.value || '1', 10);
      const giftVariantId = this.giftSelect?.value || '';

      fetch('{{ routes.cart_add_url }}.js', { method: 'POST', body: formData })
        .then(r => r.json())
        .then(() => {
          if (giftVariantId) {
            const fdGift = new FormData();
            fdGift.append('id', giftVariantId);
            fdGift.append('quantity', qty);
            fdGift.append('properties[_Regalo]', 'De: {{ product_to_show.title | escape }}');
            return fetch('{{ routes.cart_add_url }}.js', { method: 'POST', body: fdGift });
          }
        })
        .then(() => { this.refreshCartPopups(); })
        .catch((e) => console.error(e))
        .finally(() => {
          this.submitButton.disabled = false;
          this.submitButton.querySelector('span').textContent = '{{ "products.product.add_to_cart" | t }}';
        });
    }

    refreshCartPopups() {
      fetch('{{ routes.cart_url }}.js')
        .then(response => response.json())
        .then(cart => {
          const popups = [
            { name: 'mobile',  el: document.getElementById('mobile-cart-popup'),  countEl: document.getElementById('mobile-cart-count'),  itemsEl: document.getElementById('mobile-cart-items'),  subtotalEl: document.getElementById('mobile-cart-subtotal') },
            { name: 'desktop', el: document.getElementById('desktop-cart-drawer'), countEl: document.getElementById('desktop-cart-count'), itemsEl: document.getElementById('desktop-cart-items'), subtotalEl: document.getElementById('desktop-cart-subtotal') }
          ];
          let itemsHTML = '';
          if (cart.items.length) {
            cart.items.forEach(item => {
              itemsHTML += `
                <div class="cart-popup__item" data-key="${item.key}">
                  <img src="${item.image.replace(/(\.jpg|\.png|\.jpeg|\.gif)/, '_100x100$1')}" alt="${item.title}" class="cart-popup__item-image">
                  <div class="cart-popup__item-info">
                    <div class="cart-popup__item-details">
                      <p class="cart-popup__item-title">${item.product_title}</p>
                      ${item.variant_title ? `<p class="cart-popup__item-variant">${item.variant_title}</p>` : ''}
                      <div class="cart-popup__quantity-controls">
                        <button type="button" class="cart-popup__qty-btn cart-popup__qty-btn--minus" data-key="${item.key}" data-qty="${item.quantity - 1}" ${item.quantity <= 1 ? 'disabled' : ''}>-</button>
                        <span class="cart-popup__qty-display">${item.quantity}</span>
                        <button type="button" class="cart-popup__qty-btn cart-popup__qty-btn--plus" data-key="${item.key}" data-qty="${item.quantity + 1}">+</button>
                      </div>
                    </div>
                    <div class="cart-popup__item-price-actions">
                      <p class="cart-popup__item-price">${this.formatMoney(item.final_line_price)}</p>
                      <button type="button" class="cart-popup__remove-btn" data-key="${item.key}" title="Eliminar producto">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" width="14" height="14"><path d="M2 3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1H2V3zm1 2h8v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zM6 7v5h1V7H6zm3 0v5h1V7H9z"/><path d="M5.5 1a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1h-5z"/></svg>
                      </button>
                    </div>
                  </div>
                </div>`;
            });
          } else {
            itemsHTML = '<p>Tu carrito está vacío.</p>';
          }

          popups.forEach(p => {
            if (!p.el) return;
            if (p.countEl)   p.countEl.textContent = cart.item_count;
            if (p.subtotalEl)p.subtotalEl.innerHTML = this.formatMoney(cart.total_price);
            if (p.itemsEl)   p.itemsEl.innerHTML = itemsHTML;
          });

          this.attachCartItemEventListeners();

          const isDesktop = window.matchMedia('(min-width: 750px)').matches;
          const popupToShow = isDesktop ? popups.find(p => p.name === 'desktop') : popups.find(p => p.name === 'mobile');
          if (popupToShow && popupToShow.el) popupToShow.el.classList.add('is-open');
        })
        .catch(e => console.error("Error fetching or processing cart.", e));
    }

    attachCartItemEventListeners() {
      document.querySelectorAll('.cart-popup__qty-btn, .cart-popup__remove-btn').forEach(button => {
        if (button.dataset.listenerAttached) return;
        button.dataset.listenerAttached = 'true';
        button.addEventListener('click', (e) => {
          const currentButton = e.currentTarget;
          const key = currentButton.dataset.key;
          let quantity = currentButton.classList.contains('cart-popup__remove-btn') ? 0 : parseInt(currentButton.dataset.qty);
          this.updateCartItemQuantity(key, quantity);
        });
      });
    }

    updateCartItemQuantity(key, quantity) {
      document.querySelectorAll(`.cart-popup__item[data-key="${key}"]`).forEach(el => el.classList.add('is-loading'));
      fetch('{{ routes.cart_change_url }}.js', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: key, quantity: quantity })
      })
      .then(r => r.json())
      .then(() => { this.refreshCartPopups(); })
      .catch((e) => {
        console.error('Error updating cart:', e);
        document.querySelectorAll(`.cart-popup__item[data-key="${key}"]`).forEach(el => el.classList.remove('is-loading'));
      });
    }

    formatMoney(cents) {
      return new Intl.NumberFormat(document.documentElement.lang, { style: 'currency', currency: '{{ cart.currency.iso_code }}' }).format(cents / 100);
    }

    /* --- DECORADOR DE VARIANTES --- */
    decorateVariantSelects() {
      if (!this.variantSelectors || !this.variantSelectors.length) return;

      const currentValues = Array.from(this.variantSelectors).map(s => s.value);

      this.variantSelectors.forEach((selectEl, idx) => {
        const previousValue = selectEl.value;
        const options = Array.from(selectEl.options);

        options.forEach(opt => {
          const base = (opt.dataset.baseLabel || opt.textContent)
            .replace(/\s+-\s*Agotado$/i, '')
            .trim();
          opt.dataset.baseLabel = base;

          const isAvailable = this.variantData.some(v => {
            if (!v.available) return false;
            for (let j = 0; j < this.variantSelectors.length; j++) {
              const val = (j === idx) ? opt.value : currentValues[j];
              if ((v.options[j] || '').trim() !== (val || '').trim()) return false;
            }
            return true;
          });

          opt.textContent = isAvailable ? base : `${base} - Agotado`;
          opt.disabled = !isAvailable;
        });

        const sorter = (a, b) =>
          a.dataset.baseLabel.localeCompare(b.dataset.baseLabel, undefined, { numeric: true, sensitivity: 'base' });

        const avail = options.filter(o => !o.disabled).sort(sorter);
        const sold  = options.filter(o =>  o.disabled).sort(sorter);

        const frag = document.createDocumentFragment();
        [...avail, ...sold].forEach(o => frag.appendChild(o));

        while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
        selectEl.appendChild(frag);

        const canRestore = [...selectEl.options].some(o => o.value === previousValue && !o.disabled);
        if (canRestore) {
          selectEl.value = previousValue;
        } else {
          const firstAvail = [...selectEl.options].find(o => !o.disabled) || selectEl.options[0];
          if (firstAvail) firstAvail.selected = true;
        }
      });
    }
  };

  // Instanciar la clase para esta sección
  const customProductContainer = document.querySelector('.custom-product-info__wrapper[data-section-id="{{ section.id }}"]');
  if (customProductContainer && !customProductContainer.classList.contains('js-initialized')) {
    new window.CustomProductSection['{{ section.id }}'](customProductContainer);
    customProductContainer.classList.add('js-initialized');
  }
}

/* --- Gestión global de popups/drawer --- */
if (!window.cartPopupGlobalInitialized) {
  window.cartPopupGlobalInitialized = true;
  document.addEventListener('DOMContentLoaded', () => {
    const popups = [
      { el: document.getElementById('mobile-cart-popup'),  closeBtn: document.getElementById('cart-popup-close'),  overlay: document.getElementById('cart-popup-overlay') },
      { el: document.getElementById('desktop-cart-drawer'), closeBtn: document.getElementById('desktop-cart-close'), overlay: document.getElementById('desktop-cart-overlay') }
    ];
    const closeAll = () => { popups.forEach(p => p.el?.classList.remove('is-open')); };
    popups.forEach(p => { if (p.el && p.closeBtn && p.overlay) { p.closeBtn.addEventListener('click', closeAll); p.overlay.addEventListener('click', closeAll); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  });
}

/* --- Flechas en mobile cuando hay 1 sola imagen --- */
document.addEventListener('DOMContentLoaded', function () {
  const galleryContainer = document.querySelector('.section-{{ section.id }}-padding .product-gallery__main-container');
  if (!galleryContainer) return;

  const slides = galleryContainer.querySelectorAll('.product-gallery__main-item');
  const prevBtn = galleryContainer.querySelector('.gallery-main-nav-button--prev');
  const nextBtn = galleryContainer.querySelector('.gallery-main-nav-button--next');

  const toggleMobileArrows = () => {
    const oneSlideOnly = slides.length <= 1;
    if (window.innerWidth <= 749 && oneSlideOnly) {
      prevBtn?.classList.add('hide-mobile-arrows');
      nextBtn?.classList.add('hide-mobile-arrows');
    } else {
      prevBtn?.classList.remove('hide-mobile-arrows');
      nextBtn?.classList.remove('hide-mobile-arrows');
    }
  };

  toggleMobileArrows();
  window.addEventListener('resize', toggleMobileArrows);
});
