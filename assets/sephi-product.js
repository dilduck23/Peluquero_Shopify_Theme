document.addEventListener('DOMContentLoaded', function () {
  initSephiScripts();
});

function initSephiScripts() {

  // ========================================================
  // 1. VARIABLES GLOBALES & ELEMENTOS VISUALES
  // ========================================================
  const productContainer = document.querySelector('.sephi-product-container');
  const thumbnails = document.querySelectorAll('.sephi-thumbnail-item');
  const mainContainer = document.querySelector('.sephi-main-media-container');
  const mediaItems = document.querySelectorAll('.sephi-main-media-item');
  const viewAllBtn = document.querySelector('.sephi-view-all-btn');
  const dots = document.querySelectorAll('.gallery-dot');

  let currentGalleryIndex = 0;

  // --- MODAL DE IMÁGENES (ZOOM) ---
  const modal = document.getElementById('SephiModal');
  const modalMainImg = document.getElementById('modal-main-image');
  const modalCloseBtn = document.querySelector('.sephi-modal-close');
  const modalStripItems = document.querySelectorAll('.modal-strip-item');
  const modalPrev = document.querySelector('.modal-prev');
  const modalNext = document.querySelector('.modal-next');
  let currentModalIndex = 0;

  // --- MODAL DE NOTIFICACIÓN DE STOCK (NUEVO) ---
  const notifyModal = document.getElementById('sephi-notify-modal');
  const notifyCloseBtn = document.querySelector('.notify-close');
  const notifyVariantDisplay = document.getElementById('notify-variant-display');
  const notifyHiddenBody = document.getElementById('notify-hidden-body');

  // Lógica para abrir el Modal de Notificación
  const openNotifyModal = (variantName, productName) => {
    if (notifyModal) {
      if (notifyVariantDisplay) notifyVariantDisplay.innerText = "Variante: " + variantName;
      if (notifyHiddenBody) notifyHiddenBody.value = `Cliente espera stock de: ${productName} - ${variantName}`;
      notifyModal.classList.add('is-open');
    }
  };

  // Cerrar Modal Notify
  if (notifyCloseBtn) notifyCloseBtn.addEventListener('click', () => notifyModal.classList.remove('is-open'));
  if (notifyModal) {
    notifyModal.addEventListener('click', (e) => {
      if (e.target === notifyModal) notifyModal.classList.remove('is-open');
    });
  }

  // ========================================================
  // 2. LÓGICA DE CARRITO AJAX (Funciones Auxiliares)
  // ========================================================
  const formatMoney = (cents) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
  };

  const refreshCartPopups = () => {
    fetch('/cart.js')
      .then(response => response.json())
      .then(cart => {
        const desktopDrawer = document.getElementById('desktop-cart-drawer');
        const desktopItems = document.getElementById('desktop-cart-items');
        const desktopSubtotal = document.getElementById('desktop-cart-subtotal');
        const desktopCount = document.getElementById('desktop-cart-count');
        const mobilePopup = document.getElementById('mobile-cart-popup');
        const mobileItems = document.getElementById('mobile-cart-items');
        const mobileSubtotal = document.getElementById('mobile-cart-subtotal');

        let itemsHTML = '';
        if (cart.items.length) {
          cart.items.forEach(item => {
            itemsHTML += `
              <div class="cart-popup__item" data-key="${item.key}">
                <img src="${item.image}" alt="${item.title}" class="cart-popup__item-image">
                <div class="cart-popup__item-info">
                  <div>
                    <p class="cart-popup__item-title">${item.product_title}</p>
                    ${item.variant_title ? `<p class="cart-popup__item-variant">${item.variant_title}</p>` : ''}
                    <div class="cart-popup__quantity-controls">
                       <button type="button" class="cart-popup__qty-btn qty-minus" data-key="${item.key}" data-qty="${item.quantity - 1}">-</button>
                       <span class="cart-popup__qty-display">${item.quantity}</span>
                       <button type="button" class="cart-popup__qty-btn qty-plus" data-key="${item.key}" data-qty="${item.quantity + 1}">+</button>
                    </div>
                  </div>
                  <div style="text-align:right;">
                    <p class="cart-popup__item-price">${formatMoney(item.final_line_price)}</p>
                    <button type="button" class="cart-popup__remove-btn" data-key="${item.key}">Eliminar</button>
                  </div>
                </div>
              </div>`;
          });
        } else {
          itemsHTML = '<p style="text-align:center; padding:20px;">Tu carrito está vacío.</p>';
        }

        if (desktopItems) desktopItems.innerHTML = itemsHTML;
        if (desktopSubtotal) desktopSubtotal.innerHTML = formatMoney(cart.total_price);
        if (desktopCount) desktopCount.innerText = cart.item_count;
        if (mobileItems) mobileItems.innerHTML = itemsHTML;
        if (mobileSubtotal) mobileSubtotal.innerHTML = formatMoney(cart.total_price);

        if (window.innerWidth > 768) {
          if (desktopDrawer) desktopDrawer.classList.add('is-open');
        } else {
          if (mobilePopup) mobilePopup.classList.add('is-open');
        }
        attachCartEvents();
      });
  };

  const updateCartItem = (key, qty) => {
    fetch('/cart/change.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: key, quantity: qty })
    }).then(() => refreshCartPopups());
  };

  const attachCartEvents = () => {
    document.querySelectorAll('.qty-minus').forEach(btn => btn.addEventListener('click', () => updateCartItem(btn.dataset.key, parseInt(btn.dataset.qty))));
    document.querySelectorAll('.qty-plus').forEach(btn => btn.addEventListener('click', () => updateCartItem(btn.dataset.key, parseInt(btn.dataset.qty))));
    document.querySelectorAll('.cart-popup__remove-btn').forEach(btn => btn.addEventListener('click', () => updateCartItem(btn.dataset.key, 0)));
  };

  const closeCartPopups = () => {
    document.getElementById('desktop-cart-drawer')?.classList.remove('is-open');
    document.getElementById('mobile-cart-popup')?.classList.remove('is-open');
  };
  document.getElementById('desktop-cart-close')?.addEventListener('click', closeCartPopups);
  document.getElementById('desktop-cart-overlay')?.addEventListener('click', closeCartPopups);
  document.getElementById('cart-popup-close')?.addEventListener('click', closeCartPopups);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCartPopups(); });


  // ========================================================
  // 3. FORMULARIO DE PRODUCTO (AGREGAR AL CARRITO)
  // ========================================================
  let productForm;
  if (productContainer) {
    productForm = productContainer.querySelector('form[action*="/cart/add"]');
  } else {
    productForm = document.querySelector('form[action*="/cart/add"]');
  }

  if (productForm) {
    productForm.addEventListener('submit', function (e) {
      // Si el botón está en modo "Notificar", no hacemos submit del carrito
      const submitBtn = productForm.querySelector('.pill-add-btn');
      if (submitBtn && submitBtn.classList.contains('is-notify-mode')) {
        e.preventDefault();
        return false;
      }

      e.preventDefault();
      const originalText = submitBtn ? submitBtn.innerHTML : '';

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="btn-title">Agregando...</span>';
      }

      const formData = new FormData(productForm);
      fetch('/cart/add.js', { method: 'POST', body: formData })
        .then(r => r.json())
        .then((item) => {
          if (item.status === 422) {
            alert(item.description);
            throw new Error(item.description);
          }
          refreshCartPopups();
        })
        .catch(e => { console.error(e); })
        .finally(() => {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalText; }
        });
    });
  }


  // ========================================================
  // 4. GALERÍA PRINCIPAL
  // ========================================================
  const getActiveDotIndex = (currentIndex, totalImages) => {
    if (totalImages <= 5) return currentIndex;
    const lastImageIndex = totalImages - 1;
    if (currentIndex < 4) return currentIndex;
    else if (currentIndex === lastImageIndex) return 4;
    else return 3;
  };

  const updateGalleryState = (index) => {
    if (!mediaItems.length) return;
    if (index < 0) index = mediaItems.length - 1;
    if (index >= mediaItems.length) index = 0;
    currentGalleryIndex = index;

    const targetElement = mediaItems[index];
    if (targetElement && mainContainer) {
      mainContainer.scrollTo({ left: targetElement.offsetLeft, behavior: 'smooth' });
    }

    if (thumbnails.length) {
      thumbnails.forEach(t => t.classList.remove('is-active'));
      if (thumbnails[index]) thumbnails[index].classList.add('is-active');
    }

    if (dots.length > 0) {
      dots.forEach(d => d.classList.remove('active'));
      const activeDotIdx = getActiveDotIndex(index, mediaItems.length);
      if (dots[activeDotIdx]) dots[activeDotIdx].classList.add('active');
    }
  };

  const prevBtnArrow = document.querySelector('.prev-arrow');
  const nextBtnArrow = document.querySelector('.next-arrow');

  if (prevBtnArrow) prevBtnArrow.addEventListener('click', (e) => { e.stopPropagation(); updateGalleryState(currentGalleryIndex - 1); });
  if (nextBtnArrow) nextBtnArrow.addEventListener('click', (e) => { e.stopPropagation(); updateGalleryState(currentGalleryIndex + 1); });

  let isScrolling;
  if (mainContainer) {
    mainContainer.addEventListener('scroll', () => {
      window.clearTimeout(isScrolling);
      isScrolling = setTimeout(() => {
        const containerLeft = mainContainer.getBoundingClientRect().left;
        let closestIndex = 0;
        let closestDist = Number.MAX_VALUE;
        mediaItems.forEach((item, index) => {
          const dist = Math.abs(item.getBoundingClientRect().left - containerLeft);
          if (dist < closestDist) { closestDist = dist; closestIndex = index; }
        });
        currentGalleryIndex = closestIndex;
        if (thumbnails.length) {
          thumbnails.forEach(t => t.classList.remove('is-active'));
          if (thumbnails[closestIndex]) thumbnails[closestIndex].classList.add('is-active');
        }
        if (dots.length > 0) {
          dots.forEach(d => d.classList.remove('active'));
          const activeDotIdx = getActiveDotIndex(closestIndex, mediaItems.length);
          if (dots[activeDotIdx]) dots[activeDotIdx].classList.add('active');
        }
      }, 60);
    });
  }

  thumbnails.forEach((thumb, idx) => {
    thumb.addEventListener('click', (e) => { e.stopPropagation(); updateGalleryState(idx); });
  });


  // ========================================================
  // 5. MODAL POP-UP (GALERÍA)
  // ========================================================
  const openModal = (startIndex) => {
    if (!modal) return;
    updateModalImage(startIndex);
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  };

  const closeModal = () => {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  };

  const updateModalImage = (index) => {
    if (index < 0) index = modalStripItems.length - 1;
    if (index >= modalStripItems.length) index = 0;
    currentModalIndex = index;

    if (modalStripItems[index]) {
      const largeSrc = modalStripItems[index].dataset.largeSrc;

      // --- OPTIMIZACIÓN DE CARGA (Progressive Loading) ---
      // 1. Intentamos buscar la imagen que YA está cargada en la galería principal (1200px)
      // para mostrarla INMEDIATAMENTE y que no se vea blanco.
      const existingImg = document.querySelector(`.sephi-main-media-item[data-index="${index}"] img`);

      if (existingImg && modalMainImg) {
        modalMainImg.src = existingImg.src; // ¡Boom! Carga instantánea visual
      }

      // 2. Luego, cargamos la versión High-Res (1500px) si es diferente
      if (modalMainImg) {
        // Pequeño timeout para asegurar que el navegador renderizó la pequeña primero
        setTimeout(() => {
          const hdImg = new Image();
          hdImg.src = largeSrc;
          hdImg.onload = () => {
            modalMainImg.src = largeSrc; // Reemplazo suave cuando esté lista
          };
        }, 10);
      }

      modalStripItems.forEach(item => item.classList.remove('active'));
      modalStripItems[index].classList.add('active');
      modalStripItems[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  if (viewAllBtn) viewAllBtn.addEventListener('click', () => openModal(0));
  if (mainContainer && window.innerWidth > 768) {
    mainContainer.addEventListener('click', (e) => { if (!e.target.closest('button')) openModal(currentGalleryIndex); });
  }
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalPrev) modalPrev.addEventListener('click', () => updateModalImage(currentModalIndex - 1));
  if (modalNext) modalNext.addEventListener('click', () => updateModalImage(currentModalIndex + 1));
  modalStripItems.forEach((item, idx) => item.addEventListener('click', () => updateModalImage(idx)));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) closeModal();
    if (modal && modal.classList.contains('is-open')) {
      if (e.key === 'ArrowLeft') updateModalImage(currentModalIndex - 1);
      if (e.key === 'ArrowRight') updateModalImage(currentModalIndex + 1);
    }
  });


  // ========================================================
  // 6. VARIANTES (LOGICA MODIFICADA PARA NOTIFY Y STOCK)
  // ========================================================
  if (productContainer) {
    const sectionId = productContainer.dataset.sectionId;
    const jsonEl = document.getElementById('ProductJson-' + sectionId);

    if (jsonEl) {
      const productJson = JSON.parse(jsonEl.innerHTML);
      const inputs = productContainer.querySelectorAll('.sephi-form input[type="radio"], .sephi-form select:not(.pill-qty-select)');

      inputs.forEach(input => {
        input.addEventListener('change', function () {

          // 1. Buscamos el contenedor y actualizamos el nombre visible
          const wrapper = this.closest('.sephi-option-wrapper');
          if (wrapper) {
            const textLabel = wrapper.querySelector('.selection-text');
            if (textLabel) {
              textLabel.innerText = this.value;
            }
          }

          // 2. Si es Radio (Swatch), manejamos el estilo visual
          if (this.type === 'radio') {
            wrapper.querySelectorAll('.swatch-item').forEach(i => i.classList.remove('selected'));
            this.closest('.swatch-item').classList.add('selected');
          }

          // 3. Recopilar opciones seleccionadas
          const selectedOptions = [];
          productContainer.querySelectorAll('.js-option-wrapper').forEach((wrap) => {
            const activeSelect = wrap.querySelector('select:not(.pill-qty-select)');
            const activeRadio = wrap.querySelector('input:checked');

            if (activeSelect) selectedOptions.push(activeSelect.value);
            else if (activeRadio) selectedOptions.push(activeRadio.value);
          });

          // 4. Buscar coincidencia en el JSON
          const matchedVariant = productJson.find(variant => {
            return variant.options.every((val, index) => val === selectedOptions[index]);
          });

          if (matchedVariant) {
            // Actualizar ID hidden
            const idInput = productContainer.querySelector('input[name="id"]');
            if (idInput) idInput.value = matchedVariant.id;

            // Actualizar precio
            const priceEl = productContainer.querySelector('.price-item.regular');
            if (priceEl) priceEl.innerText = '$' + (matchedVariant.price / 100).toFixed(2);

            // Actualizar SKU
            const skuEl = document.getElementById('current-sku');
            if (skuEl) skuEl.innerText = matchedVariant.sku || '';

            // Inventario
            const stockDisplay = document.getElementById('stock-display');
            const inventoryData = window.sephi_inventory_map ? window.sephi_inventory_map[matchedVariant.id] : null;

            // LÓGICA DE CANTIDAD (Reiniciar siempre a 1)
            const qtySelect = productContainer.querySelector('.pill-qty-select');
            if (qtySelect) {
              let maxLimit = 10;

              // Calculamos el límite real según el stock de la nueva variante
              if (inventoryData && inventoryData.policy === 'deny' && inventoryData.qty < 10) {
                maxLimit = Math.max(1, inventoryData.qty);
              }

              qtySelect.innerHTML = '';
              // Si es 0, mostramos al menos 1 para que visualmente se vea algo (aunque estará bloqueado o modo notify)
              const loopMax = maxLimit > 0 ? maxLimit : 1;

              for (let i = 1; i <= loopMax; i++) {
                const opt = document.createElement('option');
                opt.value = i;
                opt.innerText = i;
                qtySelect.appendChild(opt);
              }

              // FORZAMOS SIEMPRE A 1
              qtySelect.value = 1;
            }

            // MENSAJES DE STOCK Y BOTÓN
            if (stockDisplay && inventoryData) {
              const qty = inventoryData.qty;
              stockDisplay.innerHTML = '';

              if (qty <= 0 && inventoryData.policy === 'deny') {
                stockDisplay.innerHTML = `<span class="stock-urgent" style="color:red">¡AGOTADO TEMPORALMENTE!</span>`;
              } else if (qty > 0 && qty < 5) {
                stockDisplay.innerHTML = `<span class="stock-urgent">¡SOLO QUEDAN ${qty} EN STOCK!</span>`;
              } else if (qty >= 5 && qty < 12) {
                stockDisplay.innerHTML = `<span class="stock-low">${qty} disponibles</span>`;
              }
            }

            const pillBtn = productContainer.querySelector('.pill-add-btn');
            if (pillBtn) {
              const title = pillBtn.querySelector('.btn-title');
              const subtitle = pillBtn.querySelector('.btn-subtitle');

              if (matchedVariant.available) {
                // --- ESTADO DISPONIBLE ---
                pillBtn.disabled = false;
                pillBtn.classList.remove('disabled', 'is-notify-mode');
                pillBtn.type = 'submit'; // Volvemos a modo Submit
                title.innerText = "Añadir al Carrito";
                subtitle.innerText = "Envío Disponible";
              } else {
                // --- ESTADO AGOTADO (MODO NOTIFY) ---
                pillBtn.disabled = false; // Lo dejamos activo para el click
                pillBtn.classList.add('disabled', 'is-notify-mode'); // CSS Disabled visual, pero Notify lógico
                pillBtn.type = 'button'; // Cambiamos a botón normal para que no envíe form
                title.innerText = "Agotado";
                subtitle.innerText = "Notificarme cuando esté disponible";
              }
            }

            window.history.replaceState({}, '', `?variant=${matchedVariant.id}`);

            if (matchedVariant.featured_media) {
              const targetMedia = document.getElementById(`media-${matchedVariant.featured_media.id}`);
              if (targetMedia) {
                const idx = parseInt(targetMedia.dataset.index);
                updateGalleryState(idx);
              }
            }
          }
        });
      });
    }

    // --- LISTENER PARA CLICK EN BOTÓN (MANEJO DE NOTIFY) ---
    const mainFormBtn = productContainer.querySelector('.pill-add-btn');
    if (mainFormBtn) {
      mainFormBtn.addEventListener('click', function (e) {
        if (this.classList.contains('is-notify-mode')) {
          e.preventDefault();
          e.stopPropagation(); // Evita cualquier otro evento

          // Datos para el modal
          const prodTitle = document.querySelector('.sephi-title').innerText;
          // Obtener opciones seleccionadas para el título
          const activeOptions = Array.from(productContainer.querySelectorAll('.sephi-option-wrapper .selection-text'))
            .map(el => el.innerText).join(' / ');

          openNotifyModal(activeOptions, prodTitle);
        }
      });
    }
  }

  // ========================================================
  // 7. SCROLL SUAVE A RESEÑAS (Corrección de Destino)
  // ========================================================
  document.addEventListener('click', function (e) {
    const trigger = e.target.closest('.js-review-scroll-trigger, a[href="#sephi-reviews-anchor"], .jdgm-preview-badge');

    if (trigger) {
      e.preventDefault();

      // INTENTO 1: Buscar el widget real de reseñas
      let targetElement = document.getElementById('judgeme_product_reviews');

      // INTENTO 2: Si no existe, buscar el de Shopify
      if (!targetElement) {
        targetElement = document.getElementById('shopify-product-reviews');
      }

      // INTENTO 3: Fallback al anchor nuestro
      if (!targetElement) {
        targetElement = document.getElementById('sephi-reviews-anchor');
      }

      if (targetElement) {
        const elementRect = targetElement.getBoundingClientRect();
        const absoluteElementTop = elementRect.top + window.pageYOffset;
        const offsetPosition = absoluteElementTop - (window.innerHeight / 2) + (elementRect.height / 2);

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      } else {
        console.warn('No se encontró el bloque de reseñas.');
      }
    }
  });
}