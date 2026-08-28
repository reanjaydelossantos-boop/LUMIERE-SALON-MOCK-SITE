/* ============================================================
   LUMIÈRE — Salon & Atelier · shared mock data layer (V1)
   Static demo: all data lives in localStorage. Booking on the
   public site writes here; the admin reads the same store and
   generates mock SMS notification records.
   ============================================================ */
(function () {
  'use strict';

  var DB_KEY = 'lumiere_salon_db_v1';

  /* deterministic RNG so the seeded demo always looks coherent */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var SERVICES = [
    { id: 'svc-cut',       name: 'Precision Cut & Style',       category: 'Hair',   duration: 60,  price: 85,  desc: 'Consultation, precision cut and a polished finish with a master stylist.' },
    { id: 'svc-balayage',  name: 'Balayage & Gloss',            category: 'Hair',   duration: 180, price: 210, desc: 'Hand-painted lightening finished with a custom gloss.' },
    { id: 'svc-colour',    name: 'Full Colour',                 category: 'Hair',   duration: 150, price: 160, desc: 'Single-process colour with bond protection.' },
    { id: 'svc-keratin',   name: 'Keratin Smoothing',           category: 'Hair',   duration: 150, price: 250, desc: 'Frizz control and mirror shine for up to twelve weeks.' },
    { id: 'svc-blowout',   name: 'Signature Blowout',           category: 'Hair',   duration: 45,  price: 55,  desc: 'Shampoo, scalp treatment and a lasting polished blow-dry.' },
    { id: 'svc-facial',    name: 'Signature Facial',            category: 'Skin',   duration: 60,  price: 120, desc: 'Deep cleanse, gentle extractions and a tailored masque.' },
    { id: 'svc-gold',      name: '24K Gold Radiance Facial',    category: 'Skin',   duration: 75,  price: 185, desc: 'Collagen and gold-leaf therapy for immediate luminosity.' },
    { id: 'svc-hydralift', name: 'HydraLift Treatment',         category: 'Skin',   duration: 60,  price: 150, desc: 'Micro-current sculpting with hyaluronic infusion.' },
    { id: 'svc-manicure',  name: 'Luxury Manicure',             category: 'Nails',  duration: 45,  price: 45,  desc: 'Shaping, cuticle care and a classic lacquer finish.' },
    { id: 'svc-gel',       name: 'Gel Extensions',              category: 'Nails',  duration: 75,  price: 75,  desc: 'Custom-length gel extensions with gel colour of choice.' },
    { id: 'svc-bridal-p',  name: 'Bridal Preview',              category: 'Bridal', duration: 90,  price: 150, desc: 'Trial styling and makeup direction ahead of the day.' },
    { id: 'svc-wedding',   name: 'Wedding Day Package',         category: 'Bridal', duration: 240, price: 450, desc: 'On-the-day hair and makeup for the bride, start to finish.' }
  ];

  var STAFF = [
    { id: 'st-1', name: 'Isabella Moreau', role: 'Creative Director',  initials: 'IM', active: true,  specialties: ['svc-cut', 'svc-colour', 'svc-balayage', 'svc-wedding'] },
    { id: 'st-2', name: 'Sofia Laurent',   role: 'Senior Colourist',   initials: 'SL', active: true,  specialties: ['svc-balayage', 'svc-colour', 'svc-keratin'] },
    { id: 'st-3', name: 'Gabriel Santos',  role: 'Master Stylist',     initials: 'GS', active: true,  specialties: ['svc-cut', 'svc-blowout', 'svc-keratin', 'svc-bridal-p'] },
    { id: 'st-4', name: 'Amelia Chen',     role: 'Skin Therapist',     initials: 'AC', active: true,  specialties: ['svc-facial', 'svc-gold', 'svc-hydralift'] },
    { id: 'st-5', name: 'Naomi Wilder',    role: 'Nail Artist',        initials: 'NW', active: true,  specialties: ['svc-manicure', 'svc-gel'] }
  ];

  var CLIENT_NAMES = [
    'Olivia Bennett', 'Charlotte Hayes', 'Daniel Reyes', 'Priya Nair', 'Maya Thompson',
    'Ethan Cole', 'Grace Liu', 'Isabelle Fontaine', 'Noah Simmons', 'Ava Martin',
    'Lucas Grant', 'Sofia Ramirez', 'Emma Walsh', 'Julian Park', 'Chloe Adams',
    'Mia Turner', 'Henry Walker', 'Lily Morgan', 'Jack Foster', 'Ella Brooks',
    'Scarlett Vaughn', 'Owen Mitchell', 'Zoe Carter', 'Nathan Ellis', 'Ruby Sinclair',
    'Marcus Webb', 'Elena Petrova', 'Theo Harrison'
  ];

  var SALON_PHONE = '+1 (555) 010-0917';
  var SLOT_TIMES = [
    '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30', '19:00'
  ];

  /* ---------- date helpers ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayISO(offset) {
    var d = new Date();
    d.setDate(d.getDate() + (offset || 0));
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function nowHM() {
    var d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function hmToMinutes(hm) { var p = hm.split(':'); return (+p[0]) * 60 + (+p[1]); }
  function fmt12(hm) {
    var p = hm.split(':'), h = +p[0], m = p[1];
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + m + ' ' + ap;
  }
  function fmtDate(iso) {
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function fmtDateLong(iso) {
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }
  function fmtMoney(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function fmtWhen(ts) {
    var d = new Date(ts);
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- seed ---------- */
  function seed() {
    var rnd = mulberry32(20260828);
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    var db = {
      v: 1,
      seededAt: new Date().toISOString(),
      services: JSON.parse(JSON.stringify(SERVICES)),
      staff: JSON.parse(JSON.stringify(STAFF)),
      clients: [],
      bookings: [],
      campaigns: [],
      sms: [],
      settings: { autoNotifyStaff: true, autoRemindClients: true },
      seq: { booking: 1200, client: 1, sms: 1, campaign: 1 }
    };

    var names = CLIENT_NAMES.slice();
    function clientIdx() { return Math.floor(rnd() * names.length); }

    var PHONE_BASE = 2140;
    function makeClient(name) {
      var c = {
        id: 'cl-' + db.seq.client++,
        name: name,
        phone: '+1 (555) 0' + (PHONE_BASE++) + '-' + (1000 + Math.floor(rnd() * 9000)),
        email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com',
        visits: 0, firstVisit: null, lastVisit: null, joined: dayISO(-Math.floor(rnd() * 200) - 10),
        note: ''
      };
      db.clients.push(c);
      return c;
    }

    /* pre-create roster so marketing audiences have depth */
    var roster = names.map(makeClient);
    /* lapsed clients: joined long ago, no visits in window */
    [3, 9, 15, 21, 24].forEach(function (i) { roster[i].lastVisit = null; roster[i].joined = dayISO(-140 - i); });

    var usedSlots = {}; /* date -> {staffId: {time: true}} */
    function slotTaken(date, staffId, time) {
      return usedSlots[date] && usedSlots[date][staffId] && usedSlots[date][staffId][time];
    }
    function takeSlot(date, staffId, time) {
      usedSlots[date] = usedSlots[date] || {};
      usedSlots[date][staffId] = usedSlots[date][staffId] || {};
      usedSlots[date][staffId][time] = true;
    }

    var nowMin = hmToMinutes(nowHM());
    var refSeq = 100;

    for (var off = -16; off <= 14; off++) {
      var date = dayISO(off);
      var dow = new Date(date + 'T12:00:00').getDay();
      if (dow === 1) continue; /* salon closed Mondays */
      var isWeekend = dow === 0 || dow === 6;
      var count;
      if (off < 0) count = 5 + Math.floor(rnd() * 5);
      else if (off === 0) count = 9 + Math.floor(rnd() * 3);
      else count = (isWeekend ? 7 : 4) + Math.floor(rnd() * 4);

      for (var b = 0; b < count; b++) {
        var staff = pick(db.staff.filter(function (s) { return s.active; }));
        var svcId = pick(staff.specialties);
        var svc = SERVICES.find(function (s) { return s.id === svcId; });
        var time = pick(SLOT_TIMES);
        var tries = 0;
        while (slotTaken(date, staff.id, time) && tries < 8) { time = pick(SLOT_TIMES); tries++; }
        if (slotTaken(date, staff.id, time)) continue;
        takeSlot(date, staff.id, time);

        var client = roster[clientIdx()];
        var status;
        if (off < 0) status = rnd() < 0.9 ? 'completed' : 'cancelled';
        else if (off === 0) status = hmToMinutes(time) <= nowMin ? (rnd() < 0.92 ? 'completed' : 'cancelled') : (rnd() < 0.8 ? 'confirmed' : 'pending');
        else status = rnd() < 0.72 ? 'confirmed' : 'pending';

        db.bookings.push({
          id: 'bk-' + db.seq.booking,
          ref: 'LM-' + (refSeq++),
          clientId: client.id, name: client.name, phone: client.phone, email: client.email,
          serviceId: svc.id, staffId: staff.id,
          date: date, time: time, duration: svc.duration, price: svc.price,
          status: status,
          notes: '',
          createdAt: new Date(Date.now() + off * 86400000 - 86400000 * (1 + Math.floor(rnd() * 5))).toISOString(),
          source: rnd() < 0.7 ? 'Website' : 'Front desk'
        });
        db.seq.booking++;

        if (status === 'completed' || (off === 0 && status === 'confirmed')) {
          client.visits = (client.visits || 0) + (status === 'completed' ? 1 : 0);
          if (status === 'completed') {
            client.lastVisit = date;
            if (!client.firstVisit) client.firstVisit = date;
          } else if (!client.lastVisit) {
            client.lastVisit = date;
          }
        }
      }
    }

    /* a few pending leads that never booked (marketing targets) */
    ['Amelia Rose', 'Victor Hale', 'Jordan Blake'].forEach(function (n) {
      var c = makeClient(n); c.note = 'Inquired via Instagram DM';
    });

    /* seed SMS log: staff alerts + confirmations for today's bookings */
    var today = db.bookings.filter(function (bk) { return bk.date === dayISO(0); });
    today.slice(0, 7).forEach(function (bk, i) {
      var svc = SERVICES.find(function (s) { return s.id === bk.serviceId; });
      var staff = STAFF.find(function (s) { return s.id === bk.staffId; });
      var at = new Date(Date.now() - 86400000 + (17 * 60 + i * 7) * 60000).toISOString();
      db.sms.push({
        id: 'sms-' + db.seq.sms++, at: at, to: 'Salon Front Desk', phone: SALON_PHONE,
        type: 'staff-alert',
        message: 'New booking: ' + svc.name + ' with ' + staff.name + ' — ' + fmtDate(bk.date) + ', ' + fmt12(bk.time) + '. Client: ' + bk.name + '. Ref ' + bk.ref + '.',
        status: 'delivered', linkId: bk.id
      });
      db.sms.push({
        id: 'sms-' + db.seq.sms++, at: at, to: bk.name, phone: bk.phone,
        type: 'client-confirm',
        message: 'Hi ' + bk.name.split(' ')[0] + ', your ' + svc.name + ' at Lumière is confirmed for ' + fmtDate(bk.date) + ' at ' + fmt12(bk.time) + ' with ' + staff.name + '. Ref ' + bk.ref + '. Reply R to reschedule.',
        status: 'delivered', linkId: bk.id
      });
    });

    /* seeded campaign history */
    var camp1 = {
      id: 'cmp-1', name: 'Mid-week Glow — 20% off facials', audience: 'all', audienceLabel: 'All clients',
      message: 'Mid-week glow: enjoy 20% off all facial treatments Tuesday to Thursday this month. Reply BOOK and we will hold your chair. — Lumière Salon',
      recipients: 18, segments: 2, cost: 0.36, sentAt: new Date(Date.now() - 9 * 86400000).toISOString(),
      status: 'sent', delivered: 18, responses: 5
    };
    var camp2 = {
      id: 'cmp-2', name: 'We miss you — lapsed clients', audience: 'lapsed', audienceLabel: 'Lapsed 60+ days',
      message: 'It has been a while. Your favourite chair is waiting — enjoy a complimentary scalp ritual with your next visit this month. Reply BOOK to reserve. — Lumière',
      recipients: 6, segments: 2, cost: 0.12, sentAt: new Date(Date.now() - 21 * 86400000).toISOString(),
      status: 'sent', delivered: 6, responses: 2
    };
    db.campaigns.push(camp1, camp2);
    db.sms.push({
      id: 'sms-' + db.seq.sms++, at: camp1.sentAt, to: '18 recipients', phone: '—',
      type: 'campaign', message: camp1.message, status: 'delivered', linkId: camp1.id
    });
    db.sms.push({
      id: 'sms-' + db.seq.sms++, at: camp2.sentAt, to: '6 recipients', phone: '—',
      type: 'campaign', message: camp2.message, status: 'delivered', linkId: camp2.id
    });

    return db;
  }

  /* ---------- store ---------- */
  var cache = null;
  function getDB() {
    if (cache) return cache;
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (raw) { cache = JSON.parse(raw); if (cache && cache.v === 1) return cache; }
    } catch (e) { /* corrupted store → reseed */ }
    cache = seed();
    saveDB();
    return cache;
  }
  function saveDB() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(cache)); } catch (e) { /* storage full/unavailable */ }
  }
  function resetDB() {
    cache = seed();
    saveDB();
    return cache;
  }

  /* ---------- lookups ---------- */
  function serviceById(id) { return getDB().services.find(function (s) { return s.id === id; }); }
  function staffById(id) { return getDB().staff.find(function (s) { return s.id === id; }); }
  function bookingsOn(dateISO) { return getDB().bookings.filter(function (b) { return b.date === dateISO; }); }
  function staffForService(serviceId) {
    return getDB().staff.filter(function (s) { return s.active && s.specialties.indexOf(serviceId) !== -1; });
  }

  /* ---------- availability ---------- */
  function takenMap(dateISO) {
    var map = {};
    getDB().bookings.forEach(function (b) {
      if (b.date !== dateISO || b.status === 'cancelled') return;
      map[b.staffId] = map[b.staffId] || {};
      map[b.staffId][b.time] = true;
    });
    return map;
  }
  /* slots available for a staff member ('any' = union across qualified staff) on a date */
  function availableSlots(dateISO, staffId, serviceId) {
    var db = getDB();
    var nowMin = hmToMinutes(nowHM());
    var isToday = dateISO === dayISO(0);
    var map = takenMap(dateISO);
    var candidates;
    if (staffId === 'any') {
      candidates = db.staff.filter(function (s) {
        return s.active && (!serviceId || s.specialties.indexOf(serviceId) !== -1);
      });
    } else {
      candidates = db.staff.filter(function (s) { return s.id === staffId; });
    }
    return SLOT_TIMES.filter(function (t) {
      if (isToday && hmToMinutes(t) <= nowMin + 45) return false;
      return candidates.some(function (s) { return !(map[s.id] && map[s.id][t]); });
    });
  }

  /* ---------- mutations ---------- */
  function nextRef() {
    var db = getDB();
    return 'LM-' + (db.seq.booking + 37);
  }
  function createBooking(data) {
    var db = getDB();
    var svc = serviceById(data.serviceId);
    var staff = data.staffId === 'any'
      ? db.staff.find(function (s) {
          return s.active && s.specialties.indexOf(data.serviceId) !== -1 &&
            !(takenMap(data.date)[s.id] && takenMap(data.date)[s.id][data.time]);
        })
      : staffById(data.staffId);
    if (!svc) return { error: 'Unknown service.' };
    if (!staff) return { error: 'No specialist is free at that time. Please pick another slot.' };
    /* slot may have been taken since it was shown (stale tab / concurrent booking) */
    var takenNow = takenMap(data.date);
    if (takenNow[staff.id] && takenNow[staff.id][data.time]) {
      return { error: 'Sorry — that slot was just taken. Please pick another time.' };
    }

    var ref = nextRef();
    var bk = {
      id: 'bk-' + db.seq.booking++,
      ref: ref,
      clientId: data.clientId || null,
      name: data.name, phone: data.phone, email: data.email || '',
      serviceId: svc.id, staffId: staff.id,
      date: data.date, time: data.time, duration: svc.duration, price: svc.price,
      status: 'confirmed', notes: data.notes || '',
      createdAt: new Date().toISOString(),
      source: 'Website'
    };
    db.bookings.push(bk);

    /* upsert client */
    var client = db.clients.find(function (c) { return c.phone === bk.phone; });
    if (!client) {
      client = { id: 'cl-' + db.seq.client++, name: bk.name, phone: bk.phone, email: bk.email, visits: 0, firstVisit: null, lastVisit: null, joined: dayISO(0), note: '' };
      db.clients.push(client);
    }
    bk.clientId = client.id;

    /* mock SMS: client confirmation + staff alert */
    var when = fmtDate(bk.date) + ' at ' + fmt12(bk.time);
    var at = new Date().toISOString();
    db.sms.push({
      id: 'sms-' + db.seq.sms++, at: at, to: bk.name, phone: bk.phone,
      type: 'client-confirm',
      message: 'Hi ' + bk.name.split(' ')[0] + ', your ' + svc.name + ' at Lumière is confirmed for ' + when + ' with ' + staff.name + '. Ref ' + ref + '. Reply R to reschedule.',
      status: 'delivered', linkId: bk.id
    });
    if (db.settings.autoNotifyStaff) {
      db.sms.push({
        id: 'sms-' + db.seq.sms++, at: at, to: 'Salon Front Desk', phone: SALON_PHONE,
        type: 'staff-alert',
        message: 'New booking: ' + svc.name + ' with ' + staff.name + ' — ' + when + '. Client: ' + bk.name + ' (' + bk.phone + '). Ref ' + ref + '.',
        status: 'delivered', linkId: bk.id
      });
    }
    saveDB();
    return { booking: bk, staff: staff, service: svc };
  }

  function setBookingStatus(bookingId, status) {
    var db = getDB();
    var bk = db.bookings.find(function (b) { return b.id === bookingId; });
    if (!bk) return null;
    bk.status = status;
    saveDB();
    return bk;
  }

  function queueReminders(dateISO) {
    var db = getDB();
    var list = db.bookings.filter(function (b) { return b.date === dateISO && b.status === 'confirmed'; });
    var at = new Date().toISOString();
    list.forEach(function (bk) {
      var svc = serviceById(bk.serviceId);
      var staff = staffById(bk.staffId);
      db.sms.push({
        id: 'sms-' + db.seq.sms++, at: at, to: bk.name, phone: bk.phone,
        type: 'reminder',
        message: 'See you tomorrow, ' + bk.name.split(' ')[0] + ' — ' + svc.name + ' at ' + fmt12(bk.time) + ' with ' + staff.name + ' at Lumière. Reply R to reschedule.',
        status: 'queued', linkId: bk.id
      });
    });
    saveDB();
    return list.length;
  }

  /* ---------- marketing ---------- */
  function audienceList(audience) {
    var db = getDB();
    var today = dayISO(0);
    function daysAgo(iso) { return iso ? Math.floor((new Date(today) - new Date(iso)) / 86400000) : Infinity; }
    var all = db.clients.filter(function (c) { return !!c.phone; });
    if (audience === 'all') return all;
    if (audience === 'vip') return all.filter(function (c) { return (c.visits || 0) >= 3; });
    if (audience === 'new') return all.filter(function (c) { return daysAgo(c.joined) <= 30; });
    if (audience === 'lapsed') return all.filter(function (c) { return daysAgo(c.lastVisit) > 60; });
    return [];
  }
  function audienceLabel(audience) {
    return { all: 'All clients', vip: 'VIP · 3+ visits', new: 'New this month', lapsed: 'Lapsed 60+ days' }[audience] || audience;
  }
  function sendCampaign(data) {
    var db = getDB();
    var list = audienceList(data.audience);
    var segments = Math.max(1, Math.ceil(data.message.length / 160));
    var camp = {
      id: 'cmp-' + db.seq.campaign++,
      name: data.name, audience: data.audience, audienceLabel: audienceLabel(data.audience),
      message: data.message, recipients: list.length, segments: segments,
      cost: +(list.length * segments * 0.01).toFixed(2),
      sentAt: new Date().toISOString(), status: 'sent',
      delivered: list.length, responses: 0
    };
    db.campaigns.unshift(camp);
    var at = new Date().toISOString();
    list.forEach(function (c) {
      db.sms.push({
        id: 'sms-' + db.seq.sms++, at: at, to: c.name, phone: c.phone,
        type: 'campaign', message: data.message, status: 'delivered', linkId: camp.id
      });
    });
    saveDB();
    return camp;
  }

  /* ---------- metrics for the admin overview ---------- */
  function metrics() {
    var db = getDB();
    var today = dayISO(0);
    var todays = bookingsOn(today).filter(function (b) { return b.status !== 'cancelled'; });
    var revenueToday = db.bookings.filter(function (b) {
      return b.date === today && (b.status === 'completed' || b.status === 'confirmed');
    }).reduce(function (sum, b) { return sum + b.price; }, 0);
    var weekAhead = db.bookings.filter(function (b) {
      var off = Math.round((new Date(b.date) - new Date(today)) / 86400000);
      return off >= 0 && off <= 7 && b.status !== 'cancelled';
    }).length;
    var activeStaff = db.staff.filter(function (s) { return s.active; }).length;
    var bookedMinutes = todays.reduce(function (sum, b) { return sum + b.duration; }, 0);
    var capacityMinutes = activeStaff * (10.5 - 1.5) * 60; /* 10:00–19:30 minus lunch */
    var utilization = capacityMinutes ? Math.round((bookedMinutes / capacityMinutes) * 100) : 0;
    var newThisMonth = db.clients.filter(function (c) {
      return c.joined && c.joined.slice(0, 7) === today.slice(0, 7);
    }).length;
    /* 7-day realized revenue (completed bookings, past 6 days + today) */
    var series = [];
    for (var off = -6; off <= 0; off++) {
      var d = dayISO(off);
      series.push({
        date: d,
        label: new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }),
        revenue: db.bookings.filter(function (b) { return b.date === d && b.status === 'completed'; })
          .reduce(function (s, b) { return s + b.price; }, 0)
      });
    }
    var staffAlertsToday = db.sms.filter(function (m) {
      return m.type === 'staff-alert' && m.at.slice(0, 10) === today;
    }).length;
    return {
      todaysCount: todays.length,
      revenueToday: revenueToday,
      weekAhead: weekAhead,
      utilization: utilization,
      newThisMonth: newThisMonth,
      series: series,
      staffAlertsToday: staffAlertsToday
    };
  }

  /* ---------- exports ---------- */
  window.Salon = {
    DB_KEY: DB_KEY,
    SALON_PHONE: SALON_PHONE,
    SLOT_TIMES: SLOT_TIMES,
    getDB: getDB, saveDB: saveDB, resetDB: resetDB,
    serviceById: serviceById, staffById: staffById,
    staffForService: staffForService,
    bookingsOn: bookingsOn,
    availableSlots: availableSlots,
    createBooking: createBooking,
    setBookingStatus: setBookingStatus,
    queueReminders: queueReminders,
    audienceList: audienceList, audienceLabel: audienceLabel, sendCampaign: sendCampaign,
    metrics: metrics,
    /* formatting helpers */
    fmt: {
      dayISO: dayISO, fmt12: fmt12, fmtDate: fmtDate, fmtDateLong: fmtDateLong,
      fmtMoney: fmtMoney, fmtWhen: fmtWhen, esc: esc, nowHM: nowHM
    }
  };
})();
