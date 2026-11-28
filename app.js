(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const round2 = (n) => Math.round(n * 100) / 100;
  const money = (n) => '$' + round2(n).toFixed(2);

  const EMAIL = 'hello@xmaster.pet';
  const FREE_SHIPPING = 20;
  const SHIPPING_FEE = 4.9;
  const CART_KEY = 'xmaster_cart_v1';
  const MAX_LINE_QTY = 20;

  const COLORS = {
    black: { name: 'Black', img: 'assets/images/glove-black.jpg' },
    pink: { name: 'Pink', img: 'assets/images/glove-pink.jpg' },
    purple: { name: 'Purple', img: 'assets/images/glove-purple.jpg' },
    blue: { name: 'Blue', img: 'assets/images/glove-blue.jpg' },
  };

  // [single, duo, trio] per size
  const SIZE_PRICES = {
    S: [8.5, 15.2, 20.9],
    M: [8.9, 15.9, 21.9],
    L: [9.3, 16.6, 22.9],
  };

  const BUNDLE_NAMES = ['Single', 'Duo', 'Trio'];

  const state = { bundle: 1, size: 'M', color: 'black', qty: 1 };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis = null;

  function scrollToEl(target, offset = -76) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) {
      lenis.scrollTo(el, { offset });
    } else {
      el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Toasts                                                              */
  /* ------------------------------------------------------------------ */

  const toastEl = $('#toast');
  let toastTimer = null;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2600);
  }

  /* ------------------------------------------------------------------ */
  /* Scroll locking (cart, dialog, menu)                                 */
  /* ------------------------------------------------------------------ */

  let locks = 0;

  function lockScroll(lock) {
    locks = Math.max(0, locks + (lock ? 1 : -1));
    document.body.style.overflow = locks > 0 ? 'hidden' : '';
    if (lenis) {
      if (locks > 0) lenis.stop();
      else lenis.start();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Product selection                                                   */
  /* ------------------------------------------------------------------ */

  const priceNow = $('#price-now');
  const priceWas = $('#price-was');
  const pricePer = $('#price-per');
  const buyTotal = $('#buy-total');
  const stickPrice = $('#stick-price');
  const colorLabel = $('#color-label');
  const galleryMain = $('#gallery-main');

  function bundleLabel(qty) {
    return qty === 1 ? '1 glove' : qty + ' gloves';
  }

  function syncPriceLabels() {
    const prices = SIZE_PRICES[state.size];
    $$('#shop .bundle').forEach((el, i) => {
      const strong = $('strong', el);
      const note = $('.b-note', el);
      if (strong) strong.textContent = money(prices[i]);
      if (note) note.textContent = i === 0 ? '1 glove' : money(prices[i] / (i + 1)) + ' each';
    });
  }

  function updatePricing() {
    const prices = SIZE_PRICES[state.size];
    const setPrice = prices[state.bundle - 1];
    const line = setPrice * state.qty;
    const singleTotal = prices[0] * state.bundle;

    priceNow.textContent = money(setPrice);
    pricePer.textContent = bundleLabel(state.bundle);
    if (state.bundle > 1) {
      priceWas.textContent = money(singleTotal);
      priceWas.hidden = false;
    } else {
      priceWas.hidden = true;
    }
    buyTotal.textContent = money(line);
    if (stickPrice) {
      stickPrice.textContent = money(setPrice) + ' · ' + bundleLabel(state.bundle * state.qty);
    }
  }

  function setGallery(src, alt) {
    if (!galleryMain) return;
    galleryMain.src = src;
    galleryMain.alt = alt || galleryMain.alt;
    $$('#shop .thumb').forEach((t) => {
      t.classList.toggle('is-active', t.dataset.img === src);
    });
  }

  $$('input[name="bundle"]').forEach((input) => {
    input.addEventListener('change', () => {
      state.bundle = Number(input.value) || 1;
      updatePricing();
    });
  });

  $$('input[name="size"]').forEach((input) => {
    input.addEventListener('change', () => {
      state.size = input.value;
      syncPriceLabels();
      updatePricing();
    });
  });

  $$('input[name="color"]').forEach((input) => {
    input.addEventListener('change', () => {
      state.color = input.value;
      const info = COLORS[input.value];
      if (info) {
        colorLabel.textContent = info.name;
        setGallery(info.img, 'X Master glove in ' + info.name.toLowerCase());
      }
    });
  });

  const qtyValue = $('#qty-value');
  const qtyMinus = $('#qty-minus');
  const qtyPlus = $('#qty-plus');

  function setQty(next) {
    state.qty = Math.min(20, Math.max(1, next));
    qtyValue.textContent = state.qty;
    updatePricing();
  }

  qtyMinus.addEventListener('click', () => setQty(state.qty - 1));
  qtyPlus.addEventListener('click', () => setQty(state.qty + 1));

  $$('#shop .thumb').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      const match = Object.keys(COLORS).find((key) => COLORS[key].img === thumb.dataset.img);
      if (match) {
        const radio = document.querySelector('input[name="color"][value="' + match + '"]');
        if (radio) radio.checked = true;
        state.color = match;
        colorLabel.textContent = COLORS[match].name;
      }
      setGallery(thumb.dataset.img, thumb.dataset.alt);
    });
  });

  /* ------------------------------------------------------------------ */
  /* Cart                                                                */
  /* ------------------------------------------------------------------ */

  const cartDrawer = $('#cart-drawer');
  const cartScrim = $('#cart-scrim');
  const cartItemsEl = $('#cart-items');
  const cartEmpty = $('#cart-empty');
  const cartFoot = $('#cart-foot');
  const cartCount = $('#cart-count');
  const cartBody = $('.cart-body', cartDrawer);
  const shipMeter = $('#ship-meter');
  const shipMessage = $('#ship-message');
  const shipBar = $('#ship-bar');

  let cart = loadCart();

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((item) => item && COLORS[item.color] && SIZE_PRICES[item.size])
        .map((item) => ({
          id: String(item.id || ''),
          color: item.color,
          size: item.size,
          bundle: Math.min(3, Math.max(1, Number(item.bundle) || 1)),
          qty: Math.min(MAX_LINE_QTY, Math.max(1, Number(item.qty) || 1)),
          setPrice: Number(item.setPrice) || SIZE_PRICES[item.size][Number(item.bundle) - 1],
        }))
        .filter((item) => item.id);
    } catch (err) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* storage may be unavailable; cart still works for this session */
    }
  }

  function cartTotals() {
    const subtotal = cart.reduce((sum, item) => sum + item.setPrice * item.qty, 0);
    const singles = cart.reduce(
      (sum, item) => sum + SIZE_PRICES[item.size][0] * item.bundle * item.qty,
      0
    );
    const discount = Math.max(0, singles - subtotal);
    const shipping = cart.length === 0 || subtotal >= FREE_SHIPPING ? 0 : SHIPPING_FEE;
    return {
      subtotal: round2(subtotal),
      discount: round2(discount),
      shipping: round2(shipping),
      total: round2(subtotal + shipping),
      count: cart.reduce((sum, item) => sum + item.qty, 0),
    };
  }

  function renderCart() {
    const t = cartTotals();

    cartItemsEl.innerHTML = cart
      .map((item) => {
        const info = COLORS[item.color];
        const name = item.bundle === 1 ? 'Static-Lift Glove' : BUNDLE_NAMES[item.bundle - 1] + ' Pack';
        return (
          '<article class="cart-item" data-id="' + item.id + '">' +
          '<img src="' + info.img + '" alt="' + info.name + ' glove" width="62" height="62" />' +
          '<div>' +
          '<p class="ci-name">' + name + '</p>' +
          '<p class="ci-meta">' + bundleLabel(item.bundle) + ' · ' + info.name + ' · Size ' + item.size + '</p>' +
          '<div class="ci-row">' +
          '<span class="ci-qty">' +
          '<button type="button" data-act="dec" aria-label="Decrease quantity">−</button>' +
          '<span>' + item.qty + '</span>' +
          '<button type="button" data-act="inc" aria-label="Increase quantity">+</button>' +
          '</span>' +
          '<button type="button" class="ci-remove" data-act="remove">Remove</button>' +
          '</div>' +
          '</div>' +
          '<div class="ci-price">' + money(item.setPrice * item.qty) + '</div>' +
          '</article>'
        );
      })
      .join('');

    const hasItems = cart.length > 0;
    cartEmpty.hidden = hasItems;
    cartFoot.hidden = !hasItems;

    $('#cart-subtotal').textContent = money(t.subtotal);
    $('#cart-shipping').textContent = t.shipping === 0 ? 'Free' : money(t.shipping);
    $('#cart-total').textContent = money(t.total);

    const discountRow = $('#discount-row');
    if (t.discount > 0) {
      discountRow.hidden = false;
      $('#cart-discount').textContent = '−' + money(t.discount);
    } else {
      discountRow.hidden = true;
    }

    cartCount.textContent = t.count > 99 ? '99+' : String(t.count);
    cartCount.hidden = t.count === 0;

    const remaining = Math.max(0, FREE_SHIPPING - t.subtotal);
    const pct = Math.min(100, (t.subtotal / FREE_SHIPPING) * 100);
    if (shipBar) shipBar.style.width = pct + '%';
    if (shipMeter) shipMeter.classList.toggle('is-free', remaining === 0 && hasItems);
    if (shipMessage) {
      shipMessage.textContent = !hasItems
        ? 'Spend $' + FREE_SHIPPING + ' for free shipping.'
        : remaining > 0
          ? 'You are ' + money(remaining) + ' away from free shipping.'
          : 'Free shipping unlocked.';
    }
  }

  function addToCart() {
    const setPrice = SIZE_PRICES[state.size][state.bundle - 1];
    const id = state.color + '-' + state.size + '-' + state.bundle;
    const existing = cart.find((item) => item.id === id);

    if (existing) {
      existing.qty = Math.min(MAX_LINE_QTY, existing.qty + state.qty);
    } else {
      cart.push({ id, color: state.color, size: state.size, bundle: state.bundle, qty: state.qty, setPrice });
    }

    saveCart();
    renderCart();
    openCart();
    const label =
      state.qty === 1 && state.bundle === 1
        ? 'Added to your bag'
        : bundleLabel(state.bundle * state.qty) + ' added to your bag';
    toast(label);
  }

  function changeLine(id, action) {
    const item = cart.find((entry) => entry.id === id);
    if (!item) return;
    if (action === 'inc') item.qty = Math.min(MAX_LINE_QTY, item.qty + 1);
    if (action === 'dec') item.qty = Math.max(1, item.qty - 1);
    if (action === 'remove') cart = cart.filter((entry) => entry.id !== id);
    saveCart();
    renderCart();
  }

  cartItemsEl.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-act]');
    if (!btn) return;
    const line = btn.closest('.cart-item');
    if (!line) return;
    changeLine(line.dataset.id, btn.dataset.act);
  });

  function openCart() {
    if (cartDrawer.classList.contains('is-open')) return;
    cartScrim.hidden = false;
    requestAnimationFrame(() => {
      cartScrim.classList.add('is-open');
      cartDrawer.classList.add('is-open');
    });
    cartDrawer.setAttribute('aria-hidden', 'false');
    lockScroll(true);
    setTimeout(() => cartBody.scrollTop = cartBody.scrollHeight, 380);
  }

  function closeCart() {
    if (!cartDrawer.classList.contains('is-open')) return;
    cartDrawer.classList.remove('is-open');
    cartScrim.classList.remove('is-open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    setTimeout(() => {
      if (!cartDrawer.classList.contains('is-open')) cartScrim.hidden = true;
    }, 320);
  }

  $('#add-to-bag').addEventListener('click', addToCart);
  $('#cart-toggle').addEventListener('click', () => {
    if (cartDrawer.classList.contains('is-open')) closeCart();
    else openCart();
  });
  $('#cart-close').addEventListener('click', closeCart);
  cartScrim.addEventListener('click', closeCart);
  $('#cart-shop').addEventListener('click', () => {
    closeCart();
    setTimeout(() => scrollToEl('#shop', -96), 80);
  });

  const stickAdd = $('#stick-add');
  if (stickAdd) stickAdd.addEventListener('click', addToCart);

  /* ------------------------------------------------------------------ */
  /* Checkout                                                            */
  /* ------------------------------------------------------------------ */

  const dialog = $('#checkout-dialog');
  const checkoutBody = $('#checkout-body');
  const checkoutDone = $('#checkout-done');
  const coSummary = $('#checkout-summary');
  const coTotal = $('#checkout-total');
  const coStatus = $('#co-status');
  const coForm = $('#checkout-form');
  let lastOrderText = '';

  function orderLines() {
    return cart.map((item) => {
      const info = COLORS[item.color];
      return {
        text:
          (item.bundle > 1 ? BUNDLE_NAMES[item.bundle - 1] + ' pack' : 'Single glove') +
          ' · ' + info.name + ' · size ' + item.size,
        detail: 'qty ' + item.qty + ' × ' + money(item.setPrice),
        amount: money(item.setPrice * item.qty),
      };
    });
  }

  function openCheckout() {
    if (cart.length === 0) {
      toast('Your bag is empty — pick a bundle first.');
      return;
    }
    const t = cartTotals();
    coSummary.innerHTML =
      orderLines()
        .map(
          (line) =>
            '<div class="co-line"><span>' + line.text + ' <em>(' + line.detail + ')</em></span><span>' + line.amount + '</span></div>'
        )
        .join('') +
      '<div class="co-line"><span>Shipping</span><span>' + (t.shipping === 0 ? 'Free' : money(t.shipping)) + '</span></div>';
    coTotal.textContent = money(t.total);
    coStatus.textContent = '';
    checkoutBody.hidden = false;
    checkoutDone.hidden = true;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    lockScroll(true);
    setTimeout(() => $('#co-name').focus(), 120);
  }

  function closeCheckout() {
    if (dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    lockScroll(false);
  }

  $('#checkout-btn').addEventListener('click', () => {
    closeCart();
    openCheckout();
  });
  $('#checkout-close').addEventListener('click', closeCheckout);
  $('#checkout-finish').addEventListener('click', closeCheckout);

  coForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#co-name').value.trim();
    const email = $('#co-email').value.trim();
    const address = $('#co-address').value.trim();
    const note = $('#co-note').value.trim();

    if (!name) return fail('Please add your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('Please check your email address.');
    if (address.length < 8) return fail('Please add a full shipping address.');

    const t = cartTotals();
    const items = orderLines();
    lastOrderText =
      'X Master — order request\n' +
      '------------------------\n' +
      'Name: ' + name + '\n' +
      'Email: ' + email + '\n' +
      'Ship to: ' + address + '\n' +
      (note ? 'Note: ' + note + '\n' : '') +
      '\nItems\n' +
      items.map((line) => '- ' + line.text + ' (' + line.detail + ') — ' + line.amount).join('\n') +
      '\n\nSubtotal: ' + money(t.subtotal) +
      '\nShipping: ' + (t.shipping === 0 ? 'Free' : money(t.shipping)) +
      '\nTotal: ' + money(t.total) + ' USD\n';

    const subject = 'X Master order — ' + name + ' (' + money(t.total) + ')';
    const mailto = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lastOrderText);
    $('#checkout-mailto').href = mailto;

    window.location.href = mailto;

    checkoutBody.hidden = true;
    checkoutDone.hidden = false;
    cart = [];
    saveCart();
    renderCart();
    toast('Order summary ready in your email app');

    function fail(message) {
      coStatus.textContent = message;
    }
  });

  $('#checkout-copy').addEventListener('click', async () => {
    if (!lastOrderText) return;
    try {
      await navigator.clipboard.writeText(lastOrderText);
      toast('Order summary copied');
    } catch (err) {
      const area = document.createElement('textarea');
      area.value = lastOrderText;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        toast('Order summary copied');
      } catch (e) {
        toast('Copy failed — select the text manually.');
      }
      area.remove();
    }
  });

  /* ------------------------------------------------------------------ */
  /* Wholesale                                                           */
  /* ------------------------------------------------------------------ */

  const wsForm = $('#wholesale-form');
  const wsStatus = $('#ws-status');

  wsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#ws-name').value.trim();
    const email = $('#ws-email').value.trim();
    const biz = $('#ws-biz').value.trim();
    const qty = $('#ws-qty').value;
    const note = $('#ws-note').value.trim();

    if (!name) {
      wsStatus.textContent = 'Please add your name.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      wsStatus.textContent = 'Please check your email address.';
      return;
    }

    const body =
      'Wholesale enquiry — X Master\n' +
      '---------------------------\n' +
      'Name: ' + name + '\n' +
      'Email: ' + email + '\n' +
      'Business: ' + (biz || '—') + '\n' +
      'Estimated order: ' + qty + ' units\n' +
      (note ? '\n' + note + '\n' : '');

    const subject = 'Wholesale enquiry' + (biz ? ' — ' + biz : '') + ' (' + qty + ' units)';
    window.location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    wsStatus.textContent = 'Opening your email app — if nothing happens, write to ' + EMAIL + '.';
    toast('Wholesale enquiry ready to send');
  });

  /* ------------------------------------------------------------------ */
  /* Mobile menu                                                         */
  /* ------------------------------------------------------------------ */

  const menuBtn = $('#menu-toggle');
  const siteNav = $('#site-nav');

  function closeMenu() {
    menuBtn.setAttribute('aria-expanded', 'false');
    siteNav.classList.remove('is-open');
    if (locks > 0 && !cartDrawer.classList.contains('is-open') && !dialog.open) lockScroll(false);
  }

  menuBtn.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') !== 'true';
    menuBtn.setAttribute('aria-expanded', String(open));
    siteNav.classList.toggle('is-open', open);
    if (open) lockScroll(true);
    else if (!cartDrawer.classList.contains('is-open') && !dialog.open) lockScroll(false);
  });

  $$('#site-nav a').forEach((link) => link.addEventListener('click', closeMenu));

  window.addEventListener('resize', () => {
    if (window.innerWidth > 960) closeMenu();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (cartDrawer.classList.contains('is-open')) closeCart();
    if (dialog.open) closeCheckout();
    if (siteNav.classList.contains('is-open')) closeMenu();
  });

  // In-page links: route through Lenis when it is driving the scroll
  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const hash = link.getAttribute('href');
      if (!hash || hash === '#') return;
      const target = document.querySelector(hash);
      if (!target) return;
      event.preventDefault();
      if (hash === '#top') {
        if (lenis) lenis.scrollTo(0);
        else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      } else {
        scrollToEl(target);
      }
      if (siteNav.classList.contains('is-open')) closeMenu();
    });
  });

  /* ------------------------------------------------------------------ */
  /* Sticky add-to-bag bar                                               */
  /* ------------------------------------------------------------------ */

  const stickBar = $('#stick-bar');
  const addBtn = $('#add-to-bag');
  const footer = $('.site-footer');
  let atcVisible = true;
  let footerVisible = false;

  function updateStick() {
    if (!stickBar) return;
    const shouldShow = !atcVisible && !footerVisible && window.scrollY > 320;
    stickBar.classList.toggle('is-visible', shouldShow);
    stickBar.setAttribute('aria-hidden', String(!shouldShow));
  }

  if ('IntersectionObserver' in window && stickBar) {
    new IntersectionObserver(
      (entries) => {
        atcVisible = entries[0].isIntersecting;
        updateStick();
      },
      { rootMargin: '-72px 0px 0px 0px' }
    ).observe(addBtn);

    new IntersectionObserver(
      (entries) => {
        footerVisible = entries[0].isIntersecting;
        updateStick();
      },
      { rootMargin: '0px 0px -40px 0px' }
    ).observe(footer);
  }

  /* ------------------------------------------------------------------ */
  /* Product video                                                       */
  /* ------------------------------------------------------------------ */

  const video = $('#demo-video');
  const playBtn = $('#demo-play');
  const phone = video ? video.closest('.phone') : null;
  let demoStarted = false;

  function startDemo() {
    if (!video) return;
    video.muted = true;
    const attempt = video.play();
    if (attempt && attempt.then) {
      attempt
        .then(() => {
          demoStarted = true;
          video.controls = true;
          if (phone) phone.classList.add('is-playing');
        })
        .catch(() => {
          /* autoplay blocked; user still has the play button */
        });
    }
  }

  if (playBtn) playBtn.addEventListener('click', startDemo);

  const heroPlay = $('#hero-play');
  if (heroPlay) {
    heroPlay.addEventListener('click', () => {
      scrollToEl('#demo', -60);
      setTimeout(startDemo, reduceMotion ? 60 : 650);
    });
  }

  if (video && 'IntersectionObserver' in window && !reduceMotion) {
    new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !demoStarted) startDemo();
          else if (!entry.isIntersecting && demoStarted && !video.paused) video.pause();
        });
      },
      { threshold: 0.55 }
    ).observe(video);
  }

  /* ------------------------------------------------------------------ */
  /* Motion: GSAP + ScrollTrigger + Lenis                                */
  /* ------------------------------------------------------------------ */

  function initMotion() {
    if (!window.gsap) return;
    const gsap = window.gsap;
    const hasST = Boolean(window.ScrollTrigger);
    if (hasST) gsap.registerPlugin(window.ScrollTrigger);

    if (window.Lenis && !reduceMotion && window.matchMedia('(pointer: fine)').matches) {
      lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true });
      if (hasST) {
        lenis.on('scroll', window.ScrollTrigger.update);
        gsap.ticker.add((time) => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
      }
    }

    // Hero entrance
    const heroTl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.9 } });
    heroTl
      .from('.hero .eyebrow', { y: 18, opacity: 0, duration: 0.6 })
      .from('.hero h1', { y: 34, opacity: 0 }, '-=0.3')
      .from('.hero .lede', { y: 22, opacity: 0 }, '-=0.6')
      .from('.hero-cta', { y: 18, opacity: 0 }, '-=0.65')
      .from('.hero-proof', { y: 14, opacity: 0 }, '-=0.7')
      .from('.hero-card', { y: 40, opacity: 0, scale: 0.97, duration: 1.1, rotate: 1.4 }, '-=1.4')
      .from('.sticker', { opacity: 0, duration: 0.7, stagger: 0.12 }, '-=0.5')
      .from('.hero-chip', { opacity: 0, y: 10, duration: 0.6 }, '-=0.5');

    if (!hasST) return;

    // Scroll reveals (hero copy has its own entrance timeline)
    $$('[data-reveal]')
      .filter((el) => !el.closest('.hero'))
      .forEach((el) => el.classList.add('reveal-item'));
    gsap.set('.reveal-item', { opacity: 0, y: 26 });
    window.ScrollTrigger.batch('.reveal-item', {
      start: 'top 88%',
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          duration: 0.85,
          ease: 'power2.out',
          stagger: 0.08,
          overwrite: true,
        }),
    });

    // Parallax
    $$('[data-parallax]').forEach((el) => {
      const amount = parseFloat(el.dataset.parallax) || 0;
      gsap.to(el, {
        y: amount * -240,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    });

    // Counters
    $$('[data-count]').forEach((el) => {
      const end = parseFloat(el.dataset.count) || 0;
      const decimals = Number(el.dataset.decimal || 0);
      const prefix = el.dataset.prefix || '';
      const format = (value) =>
        prefix +
        value.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        });
      const counter = { value: 0 };
      el.textContent = format(0);
      window.ScrollTrigger.create({
        trigger: el,
        start: 'top 90%',
        once: true,
        onEnter: () =>
          gsap.to(counter, {
            value: end,
            duration: 1.6,
            ease: 'power2.out',
            onUpdate: () => {
              el.textContent = format(counter.value);
            },
          }),
      });
    });

    // Refresh after fonts and images settle
    window.addEventListener('load', () => window.ScrollTrigger.refresh());
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => window.ScrollTrigger.refresh());
    }
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  syncPriceLabels();
  updatePricing();
  renderCart();
  initMotion();
})();
