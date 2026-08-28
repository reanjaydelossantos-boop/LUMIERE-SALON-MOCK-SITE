/* ============================================================
   LUMIÈRE — Admin operations console logic (V1)
   Depends on assets/salon.js (window.Salon).
   Auth is a front-end demo only. Data lives in localStorage.
   ============================================================ */
(function () {
  'use strict';

  var F = Salon.fmt;
  var esc = F.esc, money = F.fmtMoney, fmt12 = F.fmt12, fmtDate = F.fmtDate, fmtDateLong = F.fmtDateLong, fmtWhen = F.fmtWhen, dayISO = F.dayISO;

  var AUTH_KEY = 'lumiere_admin_authed';
  var DEMO_EMAIL = 'admin@lumiere-salon.example';
  var DEMO_PASS = 'lumiere2026';
  var currentView = 'overview';
  var smsFilter = 'all';
  var schedOffset = 0;

  function $(id) { return document.getElementById(id); }
  function svcOf(id) { return Salon.serviceById(id); }
  function staffOf(id) { return Salon.staffById(id); }

  /* ---------- toast ---------- */
  function toast(msg, icon) {
    var region = $('toastRegion');
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = (icon === 'send'
      ? '<svg class="t-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 11.5 19 5l-2.5 14-5.5-4.5L7 17l-.5-4z"/></svg>'
      : '<svg class="t-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>')
      + '<span>' + esc(msg) + '</span><button aria-label="Dismiss">✕</button>';
    el.querySelector('button').addEventListener('click', function () { el.remove(); });
    region.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 4200);
  }

  /* ---------- auth (front-end demo) ---------- */
  function showApp() {
    $('loginView').hidden = true;
    $('appView').hidden = false;
    boot();
  }
  function checkAuth() { if (sessionStorage.getItem(AUTH_KEY) === '1') showApp(); }
  checkAuth();

  $('useDemo').addEventListener('click', function () {
    $('loginEmail').value = DEMO_EMAIL;
    $('loginPass').value = DEMO_PASS;
    clearLoginErrors();
  });

  function loginError(fieldId, errId, msg) {
    var f = $(fieldId), e = $(errId);
    if (msg) { f.classList.add('invalid'); e.textContent = msg; return false; }
    f.classList.remove('invalid'); e.textContent = ''; return true;
  }
  function clearLoginErrors() {
    loginError('lf-email', 'lerr-email', '');
    loginError('lf-pass', 'lerr-pass', '');
  }
  ['loginEmail', 'loginPass'].forEach(function (id) {
    $(id).addEventListener('input', clearLoginErrors);
  });

  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('loginEmail').value.trim();
    var pass = $('loginPass').value;
    var okE = loginError('lf-email', 'lerr-email',
      !email ? 'Enter your work email.' : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'That does not look like an email address.'));
    var okP = loginError('lf-pass', 'lerr-pass', !pass ? 'Enter your password.' : '');
    if (!okE || !okP) return;
    if (email.toLowerCase() === DEMO_EMAIL && pass === DEMO_PASS) {
      sessionStorage.setItem(AUTH_KEY, '1');
      showApp();
    } else {
      loginError('lf-pass', 'lerr-pass', 'Wrong email or password. Use the demo account below.');
    }
  });

  $('logoutLink').addEventListener('click', function (e) {
    e.preventDefault();
    sessionStorage.removeItem(AUTH_KEY);
    location.reload();
  });

  /* ---------- shell / navigation ---------- */
  var VIEW_TITLES = { overview: 'Overview', bookings: 'Bookings', schedule: 'Schedule', marketing: 'Text Marketing', notifications: 'Notifications', settings: 'Settings' };

  function setView(view) {
    currentView = view;
    document.querySelectorAll('#sideNav button').forEach(function (b) {
      b.setAttribute('aria-current', b.dataset.view === view ? 'true' : 'false');
    });
    document.querySelectorAll('#contentRoot > section').forEach(function (s) {
      s.hidden = s.id !== 'view-' + view;
    });
    $('viewTitle').textContent = VIEW_TITLES[view];
    renderView(view);
    closeDrawer();
  }
  $('sideNav').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-view]');
    if (btn) setView(btn.dataset.view);
  });
  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-goto]');
    if (go) { e.preventDefault(); setView(go.dataset.goto); }
  });

  /* mobile drawer */
  function closeDrawer() { $('sidebar').classList.remove('open'); $('scrim').classList.remove('open'); $('adminToggle').setAttribute('aria-expanded', 'false'); }
  $('adminToggle').addEventListener('click', function () {
    var open = $('sidebar').classList.toggle('open');
    $('scrim').classList.toggle('open', open);
    this.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('scrim').addEventListener('click', closeDrawer);

  /* ---------- boot ---------- */
  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    $('viewDate').textContent = fmtDateLong(dayISO(0));
    wireBookings();
    wireSchedule();
    wireMarketing();
    wireNotifications();
    wireSettings();
    /* simulated first paint so the loading state is visible, then render */
    var grid = $('kpiGrid');
    grid.innerHTML = '<div class="kpi"><div class="k-label">Loading</div><div class="skeleton-line mt-md" style="width:60%;"></div></div>'.repeat(4);
    setTimeout(function () { setView('overview'); }, 500);
  }

  function renderView(view) {
    if (view === 'overview') renderOverview();
    if (view === 'bookings') renderBookings();
    if (view === 'schedule') { renderDayStrip(); renderSchedDay(); }
    if (view === 'marketing') renderCampaigns();
    if (view === 'notifications') renderNotifications();
    if (view === 'settings') renderSettings();
    /* badges */
    var db = Salon.getDB();
    var today = dayISO(0);
    var openToday = db.bookings.filter(function (b) { return b.date >= today && (b.status === 'confirmed' || b.status === 'pending'); }).length;
    $('badgeBookings').textContent = openToday;
    var alerts = db.sms.filter(function (m) { return m.type === 'staff-alert' && m.at.slice(0, 10) === today; }).length;
    $('badgeSms').textContent = alerts;
  }

  /* ---------- overview ---------- */
  function renderOverview() {
    var m = Salon.metrics();
    $('kpiGrid').innerHTML = [
      ['Today’s Bookings', m.todaysCount, 'Confirmed &amp; in progress', ''],
      ['Revenue Today', money(m.revenueToday), 'Realized + confirmed', 'accent'],
      ['Chair Utilisation', m.utilization + '%', 'Booked share of staff hours', ''],
      ['New Clients', m.newThisMonth, 'This month', '']
    ].map(function (k) {
      return '<div class="kpi"><div class="k-label">' + k[0] + '</div><div class="k-value ' + k[3] + ' num">' + k[1] + '</div><div class="k-sub">' + k[2] + '</div></div>';
    }).join('');

    /* 7-day chart */
    var max = Math.max.apply(null, m.series.map(function (s) { return s.revenue; }).concat([1]));
    var total = m.series.reduce(function (s, x) { return s + x.revenue; }, 0);
    $('chartSum').textContent = 'Total ' + money(total);
    $('chart').innerHTML = m.series.map(function (s) {
      var h = Math.max(4, Math.round(s.revenue / max * 100));
      var last = s.date === dayISO(0);
      return '<div class="bar-col"><span class="bar-value">' + (s.revenue ? money(s.revenue) : '') + '</span>' +
        '<div class="bar' + (last ? '' : ' dim') + '" style="height:' + h + '%;"></div>' +
        '<span class="bar-label">' + s.label + '</span></div>';
    }).join('');
    $('chart').setAttribute('aria-label', 'Bar chart of realized revenue for the last seven days. ' +
      m.series.map(function (s) { return s.label + ' ' + money(s.revenue); }).join(', ') + '.');
    $('chartSr').textContent = 'Text summary — ' + m.series.map(function (s) { return s.label + ': ' + money(s.revenue); }).join(' · ');

    /* utilisation */
    var db = Salon.getDB();
    var today = dayISO(0);
    $('utilRoot').innerHTML = db.staff.map(function (st) {
      var mins = db.bookings.filter(function (b) { return b.date === today && b.staffId === st.id && b.status !== 'cancelled'; })
        .reduce(function (s, b) { return s + b.duration; }, 0);
      var pct = Math.min(100, Math.round(mins / (9 * 60) * 100));
      return '<div class="util-row"><span class="u-name">' + esc(st.name) + '</span>' +
        '<div class="util-track"><div class="util-fill" style="width:' + pct + '%;"></div></div>' +
        '<span class="u-val">' + pct + '%</span></div>';
    }).join('');

    renderAgenda($('todayAgenda'), today);
    renderSmsFeed($('smsFeedMini'), 'all', 6);
  }

  /* ---------- agenda ---------- */
  function statusPill(status) {
    var cls = { confirmed: 'pill-success', pending: 'pill-warn', completed: 'pill-info', cancelled: 'pill-danger' }[status] || '';
    return '<span class="pill ' + cls + '">' + status + '</span>';
  }
  function renderAgenda(root, dateISO) {
    var list = Salon.bookingsOn(dateISO).filter(function (b) { return b.status !== 'cancelled'; })
      .sort(function (a, b) { return a.time.localeCompare(b.time); });
    if (!list.length) {
      root.innerHTML = '<div class="empty-state"><p class="es-title">Quiet day</p><p class="es-body">No appointments scheduled for ' + fmtDate(dateISO) + '.</p></div>';
      return;
    }
    root.innerHTML = list.map(function (b) {
      var s = svcOf(b.serviceId), st = staffOf(b.staffId);
      return '<div class="agenda-row">' +
        '<span class="agenda-time">' + fmt12(b.time) + '</span>' +
        '<div class="agenda-main"><div class="a-service">' + esc(s.name) + ' · ' + esc(b.name) + '</div>' +
        '<div class="a-meta">' + esc(st.name) + ' · ' + b.duration + ' min · ' + money(b.price) + '</div></div>' +
        statusPill(b.status) + '</div>';
    }).join('');
  }

  /* ---------- bookings ---------- */
  function wireBookings() {
    var db = Salon.getDB();
    var sel = $('bkStaff');
    db.staff.forEach(function (s) {
      var o = document.createElement('option');
      o.value = s.id; o.textContent = s.name;
      sel.appendChild(o);
    });
    ['bkSearch', 'bkStatus', 'bkStaff'].forEach(function (id) {
      $(id).addEventListener('input', renderBookings);
    });
    $('bkClear').addEventListener('click', function () {
      $('bkSearch').value = ''; $('bkStatus').value = 'all'; $('bkStaff').value = 'all';
      renderBookings();
    });
  }

  function renderBookings() {
    var db = Salon.getDB();
    var q = $('bkSearch').value.trim().toLowerCase();
    var st = $('bkStatus').value;
    var stf = $('bkStaff').value;
    var today = dayISO(0);

    var list = db.bookings.filter(function (b) {
      if (st !== 'all' && b.status !== st) return false;
      if (stf !== 'all' && b.staffId !== stf) return false;
      if (q) {
        var svc = svcOf(b.serviceId), mem = staffOf(b.staffId);
        var hay = (b.name + ' ' + b.ref + ' ' + svc.name + ' ' + mem.name).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    /* upcoming first (soonest at top), then past (latest at top) */
    list.sort(function (a, b) {
      var ka = a.date + ' ' + a.time, kb = b.date + ' ' + b.time;
      var au = a.date >= today, bu = b.date >= today;
      if (au !== bu) return au ? -1 : 1;
      return au ? ka.localeCompare(kb) : kb.localeCompare(ka);
    });

    $('bookingsCount').textContent = list.length + ' of ' + db.bookings.length + ' bookings';
    var rows = $('bkRows');
    $('bkEmpty').hidden = list.length !== 0;
    $('bkTable').closest('.table-scroll').style.display = list.length ? '' : 'none';

    rows.innerHTML = list.map(function (b) {
      var s = svcOf(b.serviceId), mem = staffOf(b.staffId);
      var actions = '';
      if (b.status === 'pending') {
        actions += '<button class="icon-btn ok" data-act="confirm" data-id="' + b.id + '" title="Confirm booking" aria-label="Confirm ' + esc(b.ref) + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12.5l5 5L20 6.5"/></svg></button> ';
      }
      if (b.status === 'confirmed' && b.date <= today) {
        actions += '<button class="icon-btn ok" data-act="complete" data-id="' + b.id + '" title="Mark completed" aria-label="Complete ' + esc(b.ref) + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M12 5v14" transform="rotate(45 12 12)"/></svg></button> ';
      }
      if (b.status === 'confirmed' || b.status === 'pending') {
        actions += '<button class="icon-btn danger" data-act="cancel" data-id="' + b.id + '" title="Cancel booking" aria-label="Cancel ' + esc(b.ref) + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
      }
      if (!actions) actions = '<span class="faint small">—</span>';
      return '<tr>' +
        '<td class="num-col">' + esc(b.ref) + '</td>' +
        '<td>' + esc(b.name) + '<br><span class="faint mono" style="font-size:10.5px;">' + esc(b.phone) + '</span></td>' +
        '<td>' + esc(s.name) + '</td>' +
        '<td>' + esc(mem.name) + '</td>' +
        '<td class="nowrap">' + fmtDate(b.date) + '</td>' +
        '<td class="num-col">' + fmt12(b.time) + '</td>' +
        '<td class="num-col">' + money(b.price) + '</td>' +
        '<td>' + statusPill(b.status) + '</td>' +
        '<td><div class="row" style="gap:6px;">' + actions + '</div></td>' +
        '</tr>';
    }).join('');
  }

  $('bkRows').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var id = btn.dataset.id, act = btn.dataset.act;
    var map = { confirm: 'confirmed', complete: 'completed', cancel: 'cancelled' };
    Salon.setBookingStatus(id, map[act]);
    toast('Booking ' + map[act] + '.');
    renderBookings();
  });

  /* ---------- schedule ---------- */
  function wireSchedule() { /* nothing yet — day strip is rendered per view */ }

  function renderDayStrip() {
    var root = $('dayStrip');
    var html = '';
    for (var i = 0; i < 7; i++) {
      var iso = dayISO(i);
      var d = new Date(iso + 'T12:00:00');
      var n = Salon.bookingsOn(iso).filter(function (b) { return b.status !== 'cancelled'; }).length;
      var closed = d.getDay() === 1;
      html += '<button class="day-chip" data-off="' + i + '" aria-pressed="' + (schedOffset === i) + '"' + (closed ? ' disabled title="Closed on Mondays"' : '') + '>' +
        '<span class="dc-dow">' + (i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' })) + '</span>' +
        '<span class="dc-day">' + d.getDate() + '</span>' +
        '<span class="count-dot">' + (closed ? 'closed' : n + ' appt' + (n === 1 ? '' : 's')) + '</span></button>';
    }
    root.innerHTML = html;
    root.onclick = function (e) {
      var chip = e.target.closest('.day-chip');
      if (!chip || chip.disabled) return;
      schedOffset = +chip.dataset.off;
      root.querySelectorAll('.day-chip').forEach(function (c) {
        c.setAttribute('aria-pressed', c.dataset.off === String(schedOffset) ? 'true' : 'false');
      });
      renderSchedDay();
    };
  }

  function renderSchedDay() {
    var iso = dayISO(schedOffset);
    $('schedDayTitle').textContent = schedOffset === 0 ? 'Today · ' + fmtDateLong(iso) : fmtDateLong(iso);
    var db = Salon.getDB();
    var list = Salon.bookingsOn(iso).filter(function (b) { return b.status !== 'cancelled'; });
    $('schedDayCount').textContent = list.length + ' appointments · ' + money(list.reduce(function (s, b) { return s + b.price; }, 0)) + ' booked';

    var byStaff = {};
    list.forEach(function (b) { (byStaff[b.staffId] = byStaff[b.staffId] || []).push(b); });
    var root = $('schedAgenda');
    if (!Object.keys(byStaff).length) {
      root.innerHTML = '<div class="empty-state"><p class="es-title">Quiet day</p><p class="es-body">No appointments scheduled. New online bookings appear here instantly.</p></div>';
      return;
    }
    root.innerHTML = db.staff.filter(function (s) { return byStaff[s.id]; }).map(function (st) {
      var items = byStaff[st.id].sort(function (a, b) { return a.time.localeCompare(b.time); }).map(function (b) {
        var s = svcOf(b.serviceId);
        return '<div class="agenda-row">' +
          '<span class="agenda-time">' + fmt12(b.time) + '</span>' +
          '<div class="agenda-main"><div class="a-service">' + esc(s.name) + ' · ' + esc(b.name) + '</div>' +
          '<div class="a-meta">' + b.duration + ' min · ' + money(b.price) + ' · Ref ' + esc(b.ref) + '</div></div>' +
          statusPill(b.status) + '</div>';
      }).join('');
      return '<div class="staff-block"><div class="sb-head"><div class="monogram" aria-hidden="true">' + esc(st.initials) + '</div>' +
        '<div><div class="sb-name">' + esc(st.name) + '</div><div class="sb-role">' + esc(st.role) + '</div></div></div>' + items + '</div>';
    }).join('');
  }

  /* ---------- marketing ---------- */
  var TEMPLATES = [
    { name: 'Promo', text: 'Mid-week glow: enjoy 20% off all facial treatments Tuesday to Thursday this month. Reply BOOK and we will hold your chair. — Lumière Salon' },
    { name: 'VIP early access', text: 'As one of our most loyal clients, you get first pick of next month’s calendar before it opens to everyone. Reply BOOK to reserve. — Lumière' },
    { name: 'We miss you', text: 'It has been a while. Your favourite chair is waiting — enjoy a complimentary scalp ritual with your next visit this month. Reply BOOK to reserve. — Lumière' }
  ];

  function wireMarketing() {
    var chips = $('tmplChips');
    chips.innerHTML = TEMPLATES.map(function (t, i) {
      return '<button type="button" class="chip" data-tmpl="' + i + '">' + esc(t.name) + '</button>';
    }).join('');
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tmpl]');
      if (!b) return;
      $('campMsg').value = TEMPLATES[+b.dataset.tmpl].text;
      updateCampPreview();
    });
    $('campMsg').addEventListener('input', updateCampPreview);
    $('campAudience').addEventListener('change', updateCampPreview);
    $('campName').addEventListener('input', updateCampPreview);
    updateCampPreview();

    $('campaignForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('campName').value.trim();
      var msg = $('campMsg').value.trim();
      var aud = $('campAudience').value;
      if (!name) { toast('Give the campaign a name first.'); return; }
      if (!msg) { toast('Write a message before sending.'); return; }
      var count = Salon.audienceList(aud).length;
      if (!count) { toast('That audience has no clients with a phone number.'); return; }
      var camp = Salon.sendCampaign({ name: name, audience: aud, message: msg });
      $('campName').value = ''; $('campMsg').value = '';
      updateCampPreview();
      renderCampaigns();
      toast('Campaign sent — ' + camp.recipients + ' texts dispatched.');
    });
  }

  function updateCampPreview() {
    var msg = $('campMsg').value;
    var aud = $('campAudience').value;
    var list = Salon.audienceList(aud);
    var segments = msg ? Math.max(1, Math.ceil(msg.length / 160)) : 0;
    $('campPreview').textContent = msg || 'Your message preview will appear here.';
    var meter = $('charMeter');
    meter.textContent = msg.length + ' chars · ' + segments + ' segment' + (segments === 1 ? '' : 's');
    meter.classList.toggle('over', msg.length > 320);
    $('audienceHint').textContent = list.length + ' clients match this audience';
    $('costRecip').textContent = list.length;
    $('costSeg').textContent = segments;
    $('costTotal').textContent = '$' + (list.length * segments * 0.01).toFixed(2);
  }

  function renderCampaigns() {
    var db = Salon.getDB();
    var rows = $('campRows');
    $('campCount').textContent = db.campaigns.length + ' campaigns sent';
    $('campEmpty').hidden = db.campaigns.length !== 0;
    rows.innerHTML = db.campaigns.map(function (c) {
      return '<tr>' +
        '<td><strong>' + esc(c.name) + '</strong><br><span class="faint small" style="font-size:12px;">' + esc(c.message.slice(0, 64)) + (c.message.length > 64 ? '…' : '') + '</span></td>' +
        '<td>' + esc(c.audienceLabel) + '</td>' +
        '<td class="num-col">' + c.recipients + '</td>' +
        '<td class="num-col">' + c.delivered + '</td>' +
        '<td class="num-col">' + c.responses + '</td>' +
        '<td class="num-col">$' + c.cost.toFixed(2) + '</td>' +
        '<td class="nowrap">' + fmtWhen(c.sentAt) + '</td>' +
        '<td><span class="pill pill-success">sent</span></td>' +
        '</tr>';
    }).join('');
  }

  /* ---------- notifications ---------- */
  function wireNotifications() {
    var db = Salon.getDB();
    $('tgAutoStaff').checked = db.settings.autoNotifyStaff;
    $('tgAutoClient').checked = db.settings.autoRemindClients;
    $('tgAutoStaff').addEventListener('change', function () {
      db.settings.autoNotifyStaff = this.checked; Salon.saveDB();
      toast(this.checked ? 'Staff alerts on — every booking will text the team.' : 'Staff alerts paused.');
    });
    $('tgAutoClient').addEventListener('change', function () {
      db.settings.autoRemindClients = this.checked; Salon.saveDB();
    });
    $('btnRemind').addEventListener('click', function () {
      var n = Salon.queueReminders(dayISO(1));
      toast(n ? n + ' reminder' + (n === 1 ? '' : 's') + ' queued for tomorrow’s clients.' : 'No confirmed bookings tomorrow — nothing to send.');
      renderNotifications();
    });
    $('smsFilters').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-ft]');
      if (!chip) return;
      smsFilter = chip.dataset.ft;
      $('smsFilters').querySelectorAll('.chip').forEach(function (c) {
        c.setAttribute('aria-pressed', c.dataset.ft === smsFilter ? 'true' : 'false');
      });
      renderNotifications();
    });
  }

  var SMS_TYPES = {
    'staff-alert': ['Staff alert', 'pill-warn'],
    'client-confirm': ['Confirmation', 'pill-success'],
    'reminder': ['Reminder', 'pill-info'],
    'campaign': ['Campaign', '']
  };
  function smsTypePill(type) {
    var t = SMS_TYPES[type] || [type, ''];
    return '<span class="pill ' + t[1] + '">' + t[0] + '</span>';
  }

  function renderSmsFeed(root, filter, limit) {
    var db = Salon.getDB();
    var list = db.sms.slice().sort(function (a, b) { return b.at.localeCompare(a.at); });
    if (filter !== 'all') list = list.filter(function (m) { return m.type === filter; });
    if (limit) list = list.slice(0, limit);
    if (!list.length) {
      root.innerHTML = '<div class="empty-state"><p class="es-title">No messages</p><p class="es-body">Nothing logged for this filter yet.</p></div>';
      return;
    }
    root.innerHTML = list.map(function (m) {
      return '<div class="sms-row">' +
        '<span class="s-when">' + fmtWhen(m.at) + '</span>' +
        '<span class="s-to">' + esc(m.to) + '<span class="s-phone">' + esc(m.phone) + '</span></span>' +
        smsTypePill(m.type) +
        '<div class="s-msg">' + esc(m.message) + '</div>' +
        '</div>';
    }).join('');
  }

  function renderNotifications() {
    var db = Salon.getDB();
    var list = db.sms.filter(function (m) { return smsFilter === 'all' || m.type === smsFilter; });
    $('smsCount').textContent = list.length + ' messages';
    $('smsEmpty').hidden = list.length !== 0;
    renderSmsFeed($('smsLog'), smsFilter, 0);
  }

  /* ---------- settings ---------- */
  function renderSettings() {
    var db = Salon.getDB();
    $('svcCount').textContent = db.services.length + ' services on the menu';
    $('svcRows').innerHTML = db.services.map(function (s) {
      return '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.category) + '</td>' +
        '<td class="num-col">' + s.duration + ' min</td><td class="num-col">' + money(s.price) + '</td></tr>';
    }).join('');
    renderStaffSettings();
  }

  function renderStaffSettings() {
    var db = Salon.getDB();
    $('staffSettings').innerHTML = db.staff.map(function (st) {
      return '<div class="staff-line">' +
        '<div class="monogram" aria-hidden="true">' + esc(st.initials) + '</div>' +
        '<div style="flex:1;"><div class="sl-name">' + esc(st.name) + '</div><div class="sl-role">' + esc(st.role) + '</div></div>' +
        '<label class="switch"><input type="checkbox" data-staff="' + st.id + '"' + (st.active ? ' checked' : '') + ' aria-label="Active toggle for ' + esc(st.name) + '" />' +
        '<span class="track" aria-hidden="true"></span><span class="sw-label small">' + (st.active ? 'Active' : 'Off') + '</span></label>' +
        '</div>';
    }).join('');
    $('staffSettings').querySelectorAll('input[data-staff]').forEach(function (input) {
      input.addEventListener('change', function () {
        var st = Salon.staffById(input.dataset.staff);
        st.active = input.checked;
        Salon.saveDB();
        input.closest('.staff-line').querySelector('.sw-label').textContent = st.active ? 'Active' : 'Off';
        toast(st.name + (st.active ? ' is now bookable.' : ' is hidden from booking.'));
      });
    });
  }

  $('btnReset').addEventListener('click', function () {
    if (!confirm('Reset all demo data? Bookings, clients and messages return to the original sample.')) return;
    Salon.resetDB();
    booted = false;
    wireBookings();
    boot();
    toast('Demo data restored to the original sample.');
  });
})();
