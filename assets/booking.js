/* ============================================================
   LUMIÈRE — booking wizard logic (V1)
   Depends on assets/salon.js (window.Salon).
   ============================================================ */
(function () {
  'use strict';

  var F = Salon.fmt;
  var esc = F.esc, money = F.fmtMoney, fmt12 = F.fmt12, fmtDate = F.fmtDate, fmtDateLong = F.fmtDateLong, dayISO = F.dayISO;

  var state = { step: 1, maxStep: 1, serviceId: null, staffId: null, date: null, time: null, slotTimer: null };

  /* deep links: book.html?service=svc-cut or ?staff=st-2 */
  var params = new URLSearchParams(location.search);
  var preService = params.get('service');
  var preStaff = params.get('staff');

  /* ---------- tiny toast ---------- */
  function toast(msg) {
    var region = document.getElementById('toastRegion');
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<svg class="t-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg><span>' + esc(msg) + '</span><button aria-label="Dismiss">✕</button>';
    el.querySelector('button').addEventListener('click', function () { el.remove(); });
    region.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 4200);
  }

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function svc() { return state.serviceId ? Salon.getDB().services.find(function (s) { return s.id === state.serviceId; }) : null; }
  function staff() { return state.staffId && state.staffId !== 'any' ? Salon.staffById(state.staffId) : null; }

  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function isClosed(iso) { return new Date(iso + 'T12:00:00').getDay() === 1; }

  /* ---------- steps ---------- */
  var TABS = { 1: $('tab-1'), 2: $('tab-2'), 3: $('tab-3') };
  function showStep(n) {
    state.step = n;
    state.maxStep = Math.max(state.maxStep, n);
    [1, 2, 3].forEach(function (i) {
      var panel = $('panel-' + i);
      if (panel) panel.hidden = i !== n;
      TABS[i].hidden = false;
      TABS[i].disabled = i > state.maxStep;
      TABS[i].removeAttribute('aria-current');
      TABS[i].classList.toggle('done', i < n);
      if (i === n) TABS[i].setAttribute('aria-current', 'step');
    });
    $('panel-confirm').hidden = true;
    $('btnBack').hidden = n === 1;
    var next = $('btnNext');
    next.hidden = false;
    next.textContent = n === 3 ? 'Confirm Booking' : 'Continue';
    updateNextEnabled();
    updateSummary();
    if (n === 2 && !state.date) renderSlots();
  }

  function canProceed() {
    if (state.step === 1) return !!state.serviceId;
    if (state.step === 2) return !!(state.serviceId && state.date && state.time && state.staffId);
    return true;
  }
  function updateNextEnabled() { $('btnNext').disabled = !canProceed(); }

  TABS[1].addEventListener('click', function () { if (state.maxStep >= 1) showStep(1); });
  TABS[2].addEventListener('click', function () { if (state.maxStep >= 2) showStep(2); });
  TABS[3].addEventListener('click', function () { if (state.maxStep >= 3) showStep(3); });

  $('btnBack').addEventListener('click', function () { if (state.step > 1) showStep(state.step - 1); });

  $('btnNext').addEventListener('click', function () {
    if (state.step === 1) { showStep(2); return; }
    if (state.step === 2) { showStep(3); return; }
    submitBooking();
  });

  /* ---------- step 1 · services ---------- */
  function renderServices() {
    var db = Salon.getDB();
    var cats = [];
    db.services.forEach(function (s) { if (cats.indexOf(s.category) === -1) cats.push(s.category); });
    var root = $('serviceList');
    root.innerHTML = cats.map(function (cat) {
      var opts = db.services.filter(function (s) { return s.category === cat; }).map(function (s) {
        var sel = s.id === state.serviceId;
        return '<button type="button" class="svc-opt" data-svc="' + s.id + '" aria-pressed="' + sel + '">' +
          '<span class="svc-name">' + esc(s.name) + '</span>' +
          '<span class="svc-meta">' + s.duration + ' min · ' + money(s.price) + '</span>' +
          '</button>';
      }).join('');
      return '<p class="meta" style="margin: 18px 0 10px;">' + esc(cat) + '</p><div class="svc-grid">' + opts + '</div>';
    }).join('');
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('.svc-opt');
      if (!btn) return;
      state.serviceId = btn.dataset.svc;
      /* if preselected artist can't perform this service, fall back to any */
      if (state.staffId && state.staffId !== 'any') {
        var st = Salon.staffById(state.staffId);
        if (!st || st.specialties.indexOf(state.serviceId) === -1) state.staffId = 'any';
      }
      root.querySelectorAll('.svc-opt').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.svc === state.serviceId ? 'true' : 'false');
      });
      updateNextEnabled();
      updateSummary();
    });
  }

  /* ---------- step 2 · artist / date / time ---------- */
  function renderStaffChips() {
    var root = $('staffChips');
    var list = Salon.staffForService(state.serviceId);
    var chips = ['<button type="button" class="pill" data-staff="any" aria-pressed="' + (state.staffId === 'any' || !state.staffId) + '" style="padding:9px 16px;">No preference</button>'];
    list.forEach(function (st) {
      chips.push('<button type="button" class="pill" data-staff="' + st.id + '" aria-pressed="' + (state.staffId === st.id) + '" style="padding:9px 16px;">' + esc(st.name) + ' · ' + esc(st.role) + '</button>');
    });
    root.innerHTML = chips.join('');
    if (!state.staffId) state.staffId = 'any';
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-staff]');
      if (!btn) return;
      state.staffId = btn.dataset.staff;
      state.time = null;
      root.querySelectorAll('[data-staff]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.staff === state.staffId ? 'true' : 'false');
      });
      renderSlots();
      updateNextEnabled();
      updateSummary();
    });
  }

  function renderDates() {
    var root = $('dateStrip');
    var days = [];
    for (var i = 0; i < 14; i++) days.push(dayISO(i));
    root.innerHTML = days.map(function (iso) {
      var d = new Date(iso + 'T12:00:00');
      var closed = isClosed(iso);
      var sel = state.date === iso;
      return '<button type="button" class="date-chip" data-date="' + iso + '" aria-pressed="' + sel + '"' + (closed ? ' disabled title="Closed on Mondays"' : '') + '>' +
        '<div class="dc-dow">' + (i === 0 ? 'Today' : DOW[d.getDay()]) + '</div>' +
        '<div class="dc-day">' + d.getDate() + '</div>' +
        '<div class="dc-mon">' + MON[d.getMonth()] + '</div>' +
        '</button>';
    }).join('');
    root.addEventListener('click', function (e) {
      var chip = e.target.closest('.date-chip');
      if (!chip || chip.disabled) return;
      state.date = chip.dataset.date;
      state.time = null;
      root.querySelectorAll('.date-chip').forEach(function (c) {
        c.setAttribute('aria-pressed', c.dataset.date === state.date ? 'true' : 'false');
      });
      renderSlots();
      updateNextEnabled();
      updateSummary();
    });
  }

  function renderSlots() {
    var grid = $('slotGrid');
    var ctx = $('slotContext');
    if (state.slotTimer) { clearTimeout(state.slotTimer); state.slotTimer = null; }
    if (!state.date) {
      ctx.textContent = 'Select a date to see openings';
      grid.innerHTML = '';
      updateNextEnabled();
      return;
    }
    /* simulated availability check — shows the loading state */
    grid.innerHTML = '<div class="slot-loading"><div class="skeleton-line" style="width:70%;"></div><div class="skeleton-line mt-md" style="width:45%;"></div></div>';
    ctx.textContent = 'Checking availability for ' + fmtDateLong(state.date) + '…';
    state.slotTimer = setTimeout(function () {
      var slots = Salon.availableSlots(state.date, state.staffId, state.serviceId);
      ctx.textContent = fmtDateLong(state.date) + ' · ' + slots.length + ' openings' + (state.staffId === 'any' ? ' across your artist team' : ' with ' + staff().name);
      if (!slots.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column: 1/-1; padding: 28px 12px;">' +
          '<p class="es-title">Fully booked</p>' +
          '<p class="es-body">No openings' + (state.staffId === 'any' ? ' this day' : ' with ' + esc(staff().name) + ' this day') + '. Try another date or choose “No preference”.</p>' +
          '</div>';
      } else {
        grid.innerHTML = slots.map(function (t) {
          return '<button type="button" class="slot-btn" data-time="' + t + '" aria-pressed="' + (state.time === t) + '">' + fmt12(t) + '</button>';
        }).join('');
      }
      updateNextEnabled();
    }, 420);
    grid.onclick = function (e) {
      var btn = e.target.closest('.slot-btn');
      if (!btn || btn.disabled) return;
      state.time = btn.dataset.time;
      grid.querySelectorAll('.slot-btn').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.time === state.time ? 'true' : 'false');
      });
      updateNextEnabled();
      updateSummary();
    };
  }

  /* ---------- summary rail ---------- */
  function updateSummary() {
    var root = $('summaryRows');
    var s = svc();
    var st = staff();
    if (!s && !state.date) {
      root.innerHTML = '<p class="sum-empty">Nothing selected yet — start with a service.</p>';
      $('sumTotal').textContent = '—';
      return;
    }
    var rows = [];
    rows.push(['Service', s ? esc(s.name) : '—']);
    rows.push(['Artist', state.staffId === 'any' ? 'No preference' : (st ? esc(st.name) : '—')]);
    rows.push(['Date', state.date ? fmtDate(state.date) : '—']);
    rows.push(['Time', state.time ? fmt12(state.time) : '—']);
    rows.push(['Duration', s ? s.duration + ' min' : '—']);
    root.innerHTML = rows.map(function (r) {
      return '<div class="sum-row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
    }).join('');
    $('sumTotal').textContent = s ? money(s.price) : '—';
  }

  /* ---------- step 3 · validation & submit ---------- */
  var validators = {
    name: function (v) {
      if (!v.trim()) return 'Please tell us your name.';
      if (v.trim().length < 2) return 'Name looks too short — at least 2 characters.';
      return '';
    },
    phone: function (v) {
      var digits = v.replace(/[^\d]/g, '');
      if (!v.trim()) return 'A mobile number is needed for your text confirmation.';
      if (digits.length < 7) return 'That number looks too short — include the full number.';
      if (digits.length > 15) return 'That number looks too long — check the country code.';
      return '';
    },
    email: function (v) {
      if (!v.trim()) return '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) return 'Email should look like name@example.com.';
      return '';
    }
  };

  function fieldState(input, validate) {
    var field = input.closest('.field');
    var errEl = field.querySelector('.field-error');
    var msg = validate(input.value);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) {
      field.classList.add('invalid');
      if (errEl) errEl.textContent = msg;
    } else {
      field.classList.remove('invalid');
      if (errEl) errEl.textContent = '';
    }
    return !msg;
  }

  function wireField(inputId, key) {
    var input = $(inputId);
    var touched = false;
    input.addEventListener('blur', function () {
      touched = true;
      fieldState(input, validators[key]);
    });
    input.addEventListener('input', function () {
      /* once invalid, re-validate on input so the error clears the moment it is fixed */
      if (touched && (input.getAttribute('aria-invalid') === 'true' || input.closest('.field').classList.contains('invalid'))) {
        fieldState(input, validators[key]);
      }
    });
  }
  wireField('in-name', 'name');
  wireField('in-phone', 'phone');
  wireField('in-email', 'email');

  function submitBooking() {
    var ok = [fieldState($('in-name'), validators.name), fieldState($('in-phone'), validators.phone), fieldState($('in-email'), validators.email)];
    if (ok.indexOf(false) !== -1) {
      var firstInvalid = document.querySelector('#panel-3 .field.invalid .input');
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    var result = Salon.createBooking({
      serviceId: state.serviceId,
      staffId: state.staffId,
      date: state.date,
      time: state.time,
      name: $('in-name').value.trim(),
      phone: $('in-phone').value.trim(),
      email: $('in-email').value.trim(),
      notes: $('in-notes').value.trim()
    });
    if (result.error) { toast(result.error); return; }

    var bk = result.booking, st = result.staff, s = result.service;
    $('confirmRef').textContent = bk.ref;
    $('confirmSummary').innerHTML = esc(s.name) + ' with ' + esc(st.name) + '<br />' + fmtDateLong(bk.date) + ' · ' + fmt12(bk.time) + ' · ' + money(bk.price);
    $('confirmSms').textContent = 'Hi ' + bk.name.split(' ')[0] + ', your ' + s.name + ' at Lumière is confirmed for ' + fmtDate(bk.date) + ' at ' + fmt12(bk.time) + ' with ' + st.name + '. Ref ' + bk.ref + '. Reply R to reschedule.';
    [1, 2, 3].forEach(function (i) { $('panel-' + i).hidden = true; TABS[i].hidden = true; });
    $('panel-confirm').hidden = false;
    $('wizardActions').style.display = 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Booking confirmed — the team has been notified by text.');
  }

  $('bookAnother').addEventListener('click', function () {
    state.serviceId = null; state.staffId = null; state.date = null; state.time = null; state.maxStep = 1;
    $('in-name').value = ''; $('in-phone').value = ''; $('in-email').value = ''; $('in-notes').value = '';
    ['f-name', 'f-phone', 'f-email'].forEach(function (id) { $(id).classList.remove('invalid'); });
    ['in-name', 'in-phone', 'in-email'].forEach(function (id) { $(id).setAttribute('aria-invalid', 'false'); });
    $('wizardActions').style.display = '';
    renderStaffChips();
    renderDates();
    renderServices();
    showStep(1);
  });

  /* ---------- init ---------- */
  if (preService && Salon.getDB().services.some(function (s) { return s.id === preService; })) state.serviceId = preService;
  if (preStaff && Salon.staffById(preStaff)) state.staffId = preStaff;
  renderServices();
  renderStaffChips();
  renderDates();
  showStep(1);
  updateSummary();
})();
