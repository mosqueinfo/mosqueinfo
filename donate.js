// Donations: a masjid's donate page, building projects (by area: sqft or musalla places; by materials: the BOQ),
// a donation basket, UPI QR payment, receipts, and the "donations received" page; plus the committee's Donations tab
// and the super admin's checks. Donations are OFF for every masjid until the committee asks and a super admin turns
// them on (mosqueinfo-phase12.sql). Money goes by UPI straight to the masjid trust's account; the committee confirms it.
(function () {
  'use strict';
  var A = window.MF_APP, API = window.MF_API;
  if (!A) return;
  var S = A.state, esc = A.esc, L = A.L;
  var LIVE = API.mode !== 'demo' && typeof API.client === 'function';
  var HOLD = 3 * 864e5; // an unchecked UPI donation holds its quantities for 3 days

  /* =============================== words =============================== */
  var W = {
    donate: 'Donate', donate_to: 'Donate to {m}', support: 'Support this masjid', see_all: 'See all',
    raised_build: '{n} raised for building work so far', trust_line: 'Donations go straight to <b>{t}</b>’s bank account, checked by Mosque Info. Every donation gets a receipt.',
    quick: 'Quick donation', quick_sub: 'Any amount, for any need below', other: 'Other', projects: 'Building projects', needs: 'Current needs',
    received: 'Donations received', this_year: 'received', donations: 'donations', offline_pct: 'given offline', see_every: 'See every donation and work update',
    by_area: 'Sponsor by sqft or musalla place', by_sqft: 'Sponsor by sqft', by_mat: 'Donate materials', choose_share: 'Choose your share', pick_mat: 'Pick materials',
    raised_of: 'raised of {t}', of: 'of', to_go: '{n} to go', no_target: 'No target', amount: 'Amount', your_name: 'Your name (for the receipt)',
    name_ph: 'e.g. Imran Pasha', in_name: 'Donate in the name of (optional)', in_name_ph: 'e.g. my late father, Abdul Kareem',
    anon: 'Show me as "Anonymous" on the donations list', get_qr: 'Pay {n} by UPI', donate_for: 'Donate to',
    hall_floor: 'The new floor', qibla: 'Qibla', sponsored: 'Sponsored', waiting: 'Waiting for check', basket_c: 'Your basket', free: 'Still free',
    sq_each: 'Each square = {n} sqft', mat_each: 'Each mat = one musalla place ({n} sqft)', mat_each_n: 'Each mat = {k} musalla places',
    mode_mu: 'Musalla place', b_mu: 'Musalla places', b_sq: 'Floor area (sqft)', mode_sq: 'Per sqft', each: 'each', places: 'places', place: 'place', sqft: 'sqft',
    sqft_left: '{n} sqft left', sqft_spons: 'sponsored of {n} sqft', add_basket: 'Add to donation basket', upd_basket: 'Update basket',
    added: 'Added to your donation basket.', removed: 'Removed from your basket.', only_left: 'Only {n} still needed',
    per: 'per', still_needed: '<b>{n}</b> of {t} {u} still needed', fully: 'Fully donated, alhamdulillah', add: 'Add',
    photos_note: 'Photos are added by the committee.', basket: 'Donation basket', view_basket: 'View basket', your_don: 'Your donation', cart_empty: 'Nothing added yet', cart_empty_sub: 'Pick materials, or a share of the prayer hall, and they appear here.', checkout: 'Checkout', summary: 'Summary', cart_trust: 'Goes straight to {t}. A receipt for every donation.', items_n: '{n} items', cat_all: 'All', needed_n: '{n} needed', basket_empty: 'Your basket is empty',
    basket_empty_sub: 'Pick materials or a share of a building project.', see_projects: 'See projects', more: 'Add more',
    total: 'Total', items: '{n} items', item1: '1 item', paid_to: 'paid by UPI to {t}', donate_n: 'Donate {n}',
    pay: 'Pay by UPI', how_pay: 'How to pay', how1: 'Scan this QR with GPay, PhonePe, Paytm or any UPI app', how2: 'On this phone? Tap <b>Pay with UPI app</b>',
    how3: 'Come back here and tap <b>I have paid</b>', upi_app: 'Pay with UPI app', utr: 'UPI reference number (optional, helps the committee find it)',
    utr_ph: '12-digit UTR from your UPI app', paid: 'I have paid · get receipt', checked: 'Account checked by Mosque Info',
    receipt: 'Donation receipt', provisional: 'Provisional receipt', dl_pdf: 'Download PDF', share_pdf: 'Share PDF', making_pdf: 'Making your PDF…', thanks_t: 'Jazakallahu khairan, {n}!', thanks_t0: 'Jazakallahu khairan!', your_gift: 'Your gift', verify: 'Scan to see this receipt on Mosque Info', for_l: 'for', r_wait: 'Waiting for committee check', r_ok: 'Confirmed by committee', r_no: 'Not received by the masjid',
    r_donor: 'Donor', r_inname: 'In the name of', r_paidto: 'Paid to', r_acct: 'Account', r_by: 'Paid by', r_date: 'Date', r_reg: 'Trust reg.', r_no_name: 'Not given',
    r_dua: 'May Allah accept it from you. Jazakallahu khairan.', r_note: 'The committee checks UPI payments against the masjid’s bank messages, usually the same day. This receipt turns green when they do.',
    sh_page: 'Share donations', sh_intro: 'Tick what to include. The link opens a page showing only those.', sh_all: 'Select all', sh_none: 'Clear',
    sh_n: '{n} selected', sh_need: 'Tick at least one appeal or item.', sh_copy: 'Copy link', sh_copied: 'Link copied', sh_wa: 'WhatsApp', sh_link: 'Your link',
    sh_msg_m: '{m} needs your support. Donate here:', sh_msg_a: 'Help {m}: {a}. Donate here:', sh_msg_i: 'Help {m} with {i} for {a}. Donate here:',
    sh_items: '{n} of {t} items', pk_title: 'Chosen for you', pk_sub: 'These are the needs we would like your help with.', pk_all: 'See everything this masjid needs', pk_full: 'See the full list',
    share: 'Share', back_masjid: 'Back to the masjid', my_receipts: 'Your receipts', none: 'Not found',
    on_app: 'On the app', offline: 'Offline, entered by committee', latest: 'Latest donations', updates: 'Work updates', from_c: 'from the committee',
    anonymous: 'Anonymous', src_app: 'On app · UPI', src_kind: 'Materials given', src_cash: 'Offline · Cash', src_cheque: 'Offline · Cheque', src_bank: 'Offline · Bank transfer',
    target: 'Target', nothing_yet: 'No donations yet.', loading: 'Loading…', err: 'Something went wrong. Please try again.',
    off_title: 'This masjid isn’t taking donations through Mosque Info.', closed: 'Closed',
    // committee
    tab: 'Donations', c_intro: 'Let people donate to this masjid from its page: simple needs, or building work by area or by materials (bricks, cement, steel…). Money goes by UPI straight to the trust’s bank account; you confirm each payment and record cash and materials given directly.',
    c_off: 'Donations are off for this masjid', c_ask: 'Ask to turn on donations', c_ask_sub: 'A super admin checks the account before donations start.',
    f_trust: 'Account name (the trust or society, not a person)', f_upi: 'UPI ID of that account', f_bank: 'Bank', f_last4: 'Last 4 digits of the account number', f_reg: 'Trust / society registration number',
    f_cname: 'Contact person (treasurer or president)', f_cphone: 'Their mobile', f_note: 'Note for the super admin (optional)', f_undertake: 'This is the masjid’s own trust or society account. Donations will be used only for the masjid.',
    send_req: 'Send request', resend: 'Send again', st_requested: 'Waiting for the super admin', st_requested_sub: 'We’ll check the account details and turn donations on. You can still edit them below.',
    st_rejected: 'Not approved', st_off: 'Turned off by the super admin', st_paused: 'Paused: visitors can’t donate right now', resume: 'Resume donations', pause: 'Pause donations',
    st_on: 'Donations are on', pend_change: 'New payment details are waiting for the super admin. Donations keep using the old ones until then.',
    d_check: 'To check', d_offline: 'Record offline', d_appeals: 'Appeals', d_updates: 'Updates', d_settings: 'Payment details',
    chk_intro: 'Match each UPI payment with your bank SMS or statement, then confirm.', chk_none: 'Nothing waiting.', got: 'Money received', notgot: 'Not received',
    confirmed_t: 'Confirmed. The receipt is now green.', rejected_t: 'Marked not received.', recent: 'Recent', no_utr: 'no UTR given',
    o_for: 'For', o_kind_m: 'Materials', o_kind_m_sub: 'given or paid for', o_kind_money: 'Money', o_kind_money_sub: 'to this appeal', o_item: 'Material', o_qty: 'Quantity',
    o_value: 'Value at {r}: {v}', o_needed: 'needed', o_how: 'How it came', o_given: 'Given directly', o_cash: 'Cash', o_cheque: 'Cheque', o_bankt: 'Bank transfer', o_who: 'Donor name',
    o_who_ph: 'e.g. Jumah collection box, Al-Ameen Traders', o_show: 'Show the donor’s name on the donations list', o_save: 'Save donation', o_saved: 'Saved. Everyone now sees it in the totals.',
    a_new: 'New appeal', a_kind: 'What kind of appeal?', k_simple: 'Simple need', k_simple_sub: 'An amount for one need, like a water cooler or monthly costs',
    k_area: 'Building · by area', k_area_sub: 'A price per sqft, and per musalla place', k_boq: 'Building · by materials', k_boq_sub: 'Bill of quantities: bricks, cement, steel…',
    a_title: 'Title', a_details: 'What it’s for', a_target: 'Target amount (₹, leave empty for no target)', a_area: 'Total area (sqft)', a_rate: 'Cost per sqft (₹)',
    a_mus: 'One musalla place (sqft, leave empty to sponsor by sqft only)', a_photo: 'Photo', a_photo_add: 'Add photo', a_photo_change: 'Change photo',
    a_items: 'Materials', a_paste: 'Paste from Excel', a_paste_sub: 'Copy rows with these columns: Category, Sub-category, Item, Details, Unit, Rate, Quantity needed. Then paste here.',
    a_paste_btn: 'Add these rows', a_add_row: 'Add a row', a_send: 'Send for approval', a_save: 'Save', a_sent: 'Sent. A super admin checks it before visitors see it.',
    a_saved: 'Saved.', a_close: 'Close appeal', a_reopen: 'Reopen', a_del: 'Delete', a_del_q: 'Delete this appeal? Only possible before anyone donates to it.',
    a_pending: 'Waiting for approval', a_live: 'Live', a_hidden: 'Hidden by super admin', a_closed: 'Closed', a_edit: 'Edit', a_cancel: 'Cancel',
    col_cat: 'Category', col_sub: 'Sub-category', col_item: 'Item', col_spec: 'Details', col_unit: 'Unit', col_rate: '₹ / unit', col_qty: 'Qty needed', col_photo: 'Photo',
    u_new: 'Post a work update', u_ph: 'e.g. Plinth beam finished. 1,340 cement bags used so far.', u_post: 'Post', u_posted: 'Posted.',
    s_change: 'Save new details',
    // super admin
    sa_tab: 'Donations', sa_req: 'Requests to turn on donations', sa_chg: 'Payment details changes', sa_apl: 'New appeals', sa_live: 'Masjids taking donations',
    sa_on: 'Turn on', sa_reject: 'Reject', sa_off: 'Turn off', sa_ok: 'Approve', sa_hide: 'Hide', sa_show: 'Show again', sa_note: 'Reason (shown to the committee)',
    sa_none: 'Nothing waiting.', sa_turned_on: 'Donations are on for this masjid.', sa_done: 'Done.', sa_check: 'Call the contact person to confirm the account before turning on.',
    sa_from: 'From', sa_to: 'To', sa_save_on: 'Save and turn on donations', sa_you: 'You are a super admin: saving turns donations on straight away.',
    e_edit: 'Edit', e_cancel: 'Cancel entry', e_restore: 'Restore', e_save: 'Save', e_cancelled: 'Cancelled', e_amt_hint: 'To change an amount or items, cancel this entry and record it again.', e_saved: 'Saved.', e_cancel_q: 'Entry cancelled. It no longer counts in the totals.', e_restored: 'Restored.', e_show: 'Show the name on the donations list', e_utr: 'UPI reference (UTR)',
    // phase 14
    q_err_t: 'This donation can’t go ahead', back_basket: 'Back to the basket', back_edit: 'Go back',
    cap_left: 'Until the committee checks it, one donation can hold up to {n}.',
    split_t: 'Pay in {n} parts', split_sub: 'UPI apps take at most ₹1,00,000 in one payment. Pay each part in turn: together they make one donation and one receipt.',
    part_n: 'Part {i} of {n}', part_of: 'of {t} in all', paid_part: 'I have paid part {i} · next part', part_ok: 'Part {i} noted. Now pay part {j}.',
    sa_changed: 'The payment details changed. Check them again before turning on.',
    a_review: 'Changes go to the Mosque Info team for a quick check before visitors see them.', a_review_t: 'Saved. The Mosque Info team checks the changes before visitors see them.'
  };
  function w(k, v) { var s = W[k] != null ? W[k] : k; if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }

  /* =============================== helpers =============================== */
  function $(id) { return document.getElementById(id); }
  function inr(n) { return '₹' + Math.round(+n || 0).toLocaleString('en-IN'); }
  function short(n) { n = +n || 0; if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr'; if (n >= 1e5) return '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + ' L'; return inr(n); }
  function num(n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN'); }
  function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function jp(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }
  function uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2); }
  function deviceId() { var v = ls('mf_device'); if (!v) { v = uid(); ls('mf_device', v); } return v; }
  function chk(r) { if (r.error) throw new Error(r.error.message); return r.data; }
  // One UPI donation waiting for the committee's check may hold at most half of what is still needed (rounded up),
  // or all of it when that is worth ₹25,000 or less. Same rule as donation_hold_cap() in mosqueinfo-phase14.sql.
  function holdCap(left, rate) { if (!(left > 0)) return 0; if (left * rate <= 25000) return left; return Math.min(left, Math.max(Math.ceil(left / 2), Math.floor(25000 / rate))); }
  var UPI_MAX = 100000; // most UPI apps refuse a single payment above ₹1,00,000
  function splitParts(t) { var n = Math.max(1, Math.ceil(t / UPI_MAX - 1e-9)), each = Math.ceil(t / n), out = []; for (var i = 0; i < n - 1; i++) out.push(each); out.push(Math.round((t - each * (n - 1)) * 100) / 100); return out; }
  function ago(ts) { return A.ago(ts); }
  function fdate(ts) { var d = new Date(ts); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }
  function toast(s) { A.toast(s); }
  function errMsg(e) { return esc((e && e.message) || w('err')); }
  var IC = {
    heart: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/></svg>',
    back: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', chev: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    plus: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>', minus: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    close: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', check: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    basket: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M3 9h18l-2 11H5z"/><path d="M8 9l4-6 4 6"/><path d="M9 13v3M15 13v3"/></svg>',
    shield: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    qr: '<svg class="dn-i" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18v2M18 14h2"/></svg>',
    receipt: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
    info: '<svg class="dn-i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    user: '<svg class="dn-i" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    camera: '<svg class="dn-i" viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    share: '<svg class="dn-i" viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.9l7.6-4.6M8.2 13.1l7.6 4.6"/></svg>'
  };
  // drawings used when an appeal or a material has no photo yet
  var ART = {
    hand: ['#fce4ec', '<path d="M32 50s-16-9-16-21a8.5 8.5 0 0 1 16-4 8.5 8.5 0 0 1 16 4c0 12-16 21-16 21z" fill="#ec407a"/>'],
    build: ['#e8f5e9', '<rect x="12" y="30" width="40" height="22" fill="#fff" stroke="#188038" stroke-width="2"/><path d="M22 30a10 9 0 0 1 20 0z" fill="#188038"/><rect x="29" y="40" width="6" height="12" fill="#137333"/><path d="M8 52h48" stroke="#81c995" stroke-width="3"/><path d="M50 10v20M44 16h12" stroke="#f9ab00" stroke-width="3"/>'],
    bricks: ['#fde7dc', '<g fill="#c2410c"><rect x="8" y="14" width="22" height="10" rx="1.5"/><rect x="33" y="14" width="22" height="10" rx="1.5"/><rect x="2" y="27" width="16" height="10" rx="1.5"/><rect x="21" y="27" width="22" height="10" rx="1.5"/><rect x="46" y="27" width="16" height="10" rx="1.5"/><rect x="8" y="40" width="22" height="10" rx="1.5"/><rect x="33" y="40" width="22" height="10" rx="1.5"/></g>'],
    cement: ['#eef1f4', '<path d="M16 12h32l4 40H12z" fill="#b0bec5"/><path d="M16 12h32l1 6H15z" fill="#90a4ae"/><rect x="18" y="26" width="28" height="14" rx="2" fill="#1e88e5"/><rect x="22" y="30" width="20" height="2.5" fill="#fff"/>'],
    sand: ['#fbf3e3', '<path d="M6 50c6-14 14-26 26-26s20 12 26 26z" fill="#e0b46c"/><path d="M20 38c4-6 8-9 12-9" stroke="#f3d79f" stroke-width="3" fill="none" stroke-linecap="round"/>'],
    stone: ['#eceff1', '<g fill="#78909c"><path d="M10 46l6-9 9 2 2 9-10 3z"/><path d="M27 48l3-11 10-2 5 8-5 8z"/><path d="M42 50l4-10 9 1 3 9-9 3z"/></g><g fill="#90a4ae"><path d="M18 34l5-8 9 1 1 8-9 3z"/><path d="M34 33l6-7 8 3-1 8-8 1z"/></g>'],
    steel: ['#e8eaf0', '<g stroke="#455a64" stroke-width="4" stroke-linecap="round"><path d="M8 50L52 16"/><path d="M14 54L58 20"/><path d="M6 42L46 12"/></g>'],
    tiles: ['#e3f2fd', '<g transform="translate(32 34) rotate(45) translate(-17 -17)"><rect width="16" height="16" rx="1.5" fill="#fff" stroke="#90caf9"/><rect x="18" width="16" height="16" rx="1.5" fill="#e3f2fd" stroke="#90caf9"/><rect y="18" width="16" height="16" rx="1.5" fill="#e3f2fd" stroke="#90caf9"/><rect x="18" y="18" width="16" height="16" rx="1.5" fill="#fff" stroke="#90caf9"/></g>'],
    paint: ['#f3e5f5', '<path d="M16 22h32l-3 30H19z" fill="#fff" stroke="#9575cd" stroke-width="2"/><path d="M16 22h32v7H16z" fill="#7e57c2"/><path d="M20 22c0-8 24-8 24 0" stroke="#5e35b1" stroke-width="2" fill="none"/>'],
    door: ['#efebe9', '<rect x="18" y="8" width="28" height="48" rx="2" fill="#8d6e63"/><rect x="22" y="12" width="20" height="18" rx="1.5" fill="#a1887f"/><rect x="22" y="33" width="20" height="19" rx="1.5" fill="#a1887f"/><circle cx="39" cy="32" r="2" fill="#ffd54f"/>'],
    window: ['#e1f5fe', '<rect x="12" y="12" width="40" height="40" rx="2" fill="#b0bec5"/><g fill="#81d4fa"><rect x="16" y="16" width="15" height="15"/><rect x="33" y="16" width="15" height="15"/><rect x="16" y="33" width="15" height="15"/><rect x="33" y="33" width="15" height="15"/></g>'],
    light: ['#fff8e1', '<rect x="6" y="28" width="52" height="8" rx="4" fill="#fffde7" stroke="#ffca28" stroke-width="2"/><path d="M14 22l-3-5M32 20v-6M50 22l3-5" stroke="#ffca28" stroke-width="2" stroke-linecap="round"/>'],
    fan: ['#e8f5e9', '<g fill="#66bb6a"><ellipse cx="32" cy="18" rx="6" ry="13"/><ellipse cx="32" cy="18" rx="6" ry="13" transform="rotate(120 32 32)"/><ellipse cx="32" cy="18" rx="6" ry="13" transform="rotate(240 32 32)"/></g><circle cx="32" cy="32" r="6" fill="#2e7d32"/>'],
    wire: ['#fbe9e7', '<circle cx="24" cy="34" r="14" fill="none" stroke="#e53935" stroke-width="4"/><circle cx="24" cy="34" r="8" fill="none" stroke="#e53935" stroke-width="4"/><rect x="40" y="16" width="16" height="22" rx="3" fill="#fff" stroke="#bdbdbd" stroke-width="2"/>'],
    tap: ['#e3f2fd', '<path d="M10 22h22a8 8 0 0 1 8 8v4h-8v-4H10z" fill="#b0bec5"/><rect x="14" y="12" width="18" height="3" rx="1.5" fill="#ffb300"/><path d="M36 40c0 0-4 6-4 9a4 4 0 0 0 8 0c0-3-4-9-4-9z" fill="#42a5f5"/>'],
    pipe: ['#fff3e0', '<path d="M8 22h30a10 10 0 0 1 10 10v24" fill="none" stroke="#ffb74d" stroke-width="10"/>'],
    tank: ['#eceff1', '<ellipse cx="32" cy="16" rx="16" ry="5" fill="#37474f"/><path d="M16 16v32c0 3 7 5 16 5s16-2 16-5V16" fill="#263238"/>'],
    carpet: ['#fff3e0', '<rect x="14" y="10" width="36" height="44" rx="3" fill="#c62828"/><path d="M20 26a12 12 0 0 1 24 0v22H20z" fill="#ef9a9a"/><rect x="18" y="14" width="28" height="36" rx="2" fill="none" stroke="#ffd54f" stroke-width="2"/>'],
    bulb: ['#fff8e1', '<circle cx="32" cy="27" r="13" fill="#ffd54f"/><rect x="26" y="40" width="12" height="9" rx="2" fill="#9e9e9e"/>']
  };
  function guessArt(s) {
    s = String(s || '').toLowerCase();
    var map = [['brick', 'bricks'], ['block', 'bricks'], ['cement', 'cement'], ['sand', 'sand'], ['jelly', 'stone'], ['aggregate', 'stone'], ['stone', 'stone'], ['steel', 'steel'], ['tmt', 'steel'], ['rod', 'steel'],
      ['tile', 'tiles'], ['granite', 'tiles'], ['marble', 'tiles'], ['paint', 'paint'], ['primer', 'paint'], ['door', 'door'], ['window', 'window'], ['light', 'light'], ['led', 'light'], ['bulb', 'light'], ['fan', 'fan'],
      ['wir', 'wire'], ['switch', 'wire'], ['cable', 'wire'], ['tap', 'tap'], ['wudu', 'tap'], ['pipe', 'pipe'], ['tank', 'tank'], ['carpet', 'carpet'], ['mat', 'carpet'], ['electric', 'bulb'], ['cooler', 'tap'], ['water', 'tap']];
    for (var i = 0; i < map.length; i++) if (s.indexOf(map[i][0]) >= 0) return map[i][1];
    return 'build';
  }
  function pic(url, key, sz, cls) {
    if (url) return '<img class="dn-pic ' + (cls || '') + '" src="' + esc(url) + '" alt="" loading="lazy" style="width:' + sz + 'px;height:' + sz + 'px">';
    var a = ART[key] || ART.build;
    return '<span class="dn-pic ' + (cls || '') + '" style="width:' + sz + 'px;height:' + sz + 'px;background:' + a[0] + '"><svg viewBox="0 0 64 64" aria-hidden="true">' + a[1] + '</svg></span>';
  }

  /* =============================== data: live (Supabase) =============================== */
  var BUCKET = 'donation-photos';
  function sb() { return API.client(); }
  function pubUrl(p) { return p ? sb().storage.from(BUCKET).getPublicUrl(p).data.publicUrl : null; }
  function withUrls(rows) { (rows || []).forEach(function (r) { r.photo = r.photo_path ? (LIVE ? pubUrl(r.photo_path) : r.photo_path) : null; }); return rows || []; }
  function rcUrls(r) { if (r && r.lines) r.lines.forEach(function (l) { l.photo = l.photo_path ? pubUrl(l.photo_path) : null; }); return r; }
  var Live = {
    mosques: async function () { return (chk(await sb().rpc('donation_mosques')) || []).map(function (x) { return typeof x === 'string' ? x : x.donation_mosques || x; }); },
    load: async function (mid) {
      var r = await Promise.all([
        sb().rpc('donation_info', { p_mosque: mid }),
        sb().from('donation_appeals').select('*').eq('mosque_id', mid).in('status', ['live', 'closed']).order('sort').order('created_at'),
        sb().from('donation_items').select('*').eq('mosque_id', mid).order('sort').order('created_at'),
        sb().rpc('donation_totals', { p_mosque: mid }),
        sb().rpc('donation_feed', { p_mosque: mid, p_limit: 30 }),
        sb().from('donation_updates').select('id,body,created_at,appeal_id').eq('mosque_id', mid).order('created_at', { ascending: false }).limit(20)]);
      return { info: chk(r[0]), appeals: withUrls(chk(r[1])), items: withUrls(chk(r[2])), totals: chk(r[3]) || {}, feed: chk(r[4]) || [], updates: chk(r[5]) || [] };
    },
    donate: async function (mid, lines, o) { return rcUrls(chk(await sb().rpc('make_donation', { p_mosque: mid, p_lines: lines, p_source: o.source || 'app', p_name: o.name || null, p_show: o.show !== false, p_in_name: o.inName || null, p_utr: o.utr || null, p_device: deviceId() }))); },
    quote: async function (mid, lines) { return chk(await sb().rpc('donation_quote', { p_mosque: mid, p_lines: lines })); },
    receipt: async function (id) { return rcUrls(chk(await sb().rpc('donation_receipt', { p_id: id, p_device: deviceId() }))); },
    adminLoad: async function (mid) {
      var r = await Promise.all([
        sb().from('donation_settings').select('*').eq('mosque_id', mid).maybeSingle(),
        sb().from('donation_appeals').select('*').eq('mosque_id', mid).order('sort').order('created_at'),
        sb().from('donation_items').select('*').eq('mosque_id', mid).order('sort').order('created_at'),
        sb().from('donations').select('*,donation_lines(*)').eq('mosque_id', mid).order('created_at', { ascending: false }).limit(150),
        sb().rpc('donation_totals', { p_mosque: mid }),
        sb().from('donation_updates').select('*').eq('mosque_id', mid).order('created_at', { ascending: false }).limit(30)]);
      var dn = chk(r[3]) || []; dn.forEach(function (d) { d.lines = d.donation_lines || []; });
      return { settings: chk(r[0]), appeals: withUrls(chk(r[1])), items: withUrls(chk(r[2])), donations: dn, totals: chk(r[4]) || {}, updates: chk(r[5]) || [] };
    },
    saveSettings: async function (mid, f) {
      var ex = chk(await sb().from('donation_settings').select('mosque_id').eq('mosque_id', mid).maybeSingle()), r;
      if (ex) r = chk(await sb().from('donation_settings').update(f).eq('mosque_id', mid).select('details_rev').maybeSingle());
      else r = chk(await sb().from('donation_settings').insert(Object.assign({ mosque_id: mid }, f)).select('details_rev').maybeSingle());
      return r ? r.details_rev : null; // the version of the payment details just saved
    },
    setPaused: async function (mid, p) { chk(await sb().from('donation_settings').update({ paused: p }).eq('mosque_id', mid)); },
    saveAppeal: async function (a) {
      var f = { title: a.title, details: a.details || null, target: a.target || null, area_sqft: a.area_sqft || null, rate_sqft: a.rate_sqft || null, musalla_sqft: a.musalla_sqft || null, photo_path: a.photo_path || null, sort: a.sort || 0 };
      if (a.id) { if (a.status) f.status = a.status; return chk(await sb().from('donation_appeals').update(f).eq('id', a.id).select().single()); }
      return chk(await sb().from('donation_appeals').insert(Object.assign(f, { mosque_id: a.mosque_id, kind: a.kind }, S.super ? { status: 'live' } : {})).select().single()); // a super admin's appeal needs no approval
    },
    setAppealStatus: async function (id, st) { chk(await sb().from('donation_appeals').update({ status: st }).eq('id', id)); },
    deleteAppeal: async function (id) { var r = await sb().from('donation_appeals').delete().eq('id', id); if (r.error) throw new Error(/foreign key|violates/i.test(r.error.message) ? 'People have already donated to this. Close it instead.' : r.error.message); },
    saveItems: async function (aid, rows, removed) {
      for (var i = 0; i < removed.length; i++) { var d = await sb().from('donation_items').delete().eq('id', removed[i]); if (d.error) throw new Error(/foreign key|violates/i.test(d.error.message) ? 'An item people already donated to can’t be removed. Set its quantity instead.' : d.error.message); }
      for (var j = 0; j < rows.length; j++) {
        var x = rows[j], f = { appeal_id: aid, category: x.category, subcat: x.subcat || null, name: x.name, spec: x.spec || null, unit: x.unit, units: x.units || null, rate: x.rate, qty_needed: x.qty_needed, photo_path: x.photo_path || null, sort: j };
        if (x.id) chk(await sb().from('donation_items').update(f).eq('id', x.id)); else chk(await sb().from('donation_items').insert(f));
      }
    },
    decide: async function (id, st) { chk(await sb().from('donations').update({ status: st }).eq('id', id)); },
    editDonation: async function (id, f) { chk(await sb().from('donations').update(f).eq('id', id)); },
    addUpdate: async function (mid, body) { chk(await sb().from('donation_updates').insert({ mosque_id: mid, body: body })); },
    deleteUpdate: async function (id) { chk(await sb().from('donation_updates').delete().eq('id', id)); },
    upload: async function (mid, blob) { var p = mid + '/' + uid() + '.jpg'; chk(await sb().storage.from(BUCKET).upload(p, blob, { contentType: 'image/jpeg', upsert: false })); return { path: p, url: pubUrl(p) }; },
    superLoad: async function () {
      var r = await Promise.all([
        sb().from('donation_settings').select('*,mosques(name_en,area_en)').order('requested_at', { ascending: false }),
        sb().from('donation_appeals').select('*,mosques(name_en,area_en)').eq('status', 'pending').order('created_at')]);
      var st = chk(r[0]) || [], ap = withUrls(chk(r[1]) || []);
      var ids = ap.map(function (a) { return a.id; }), items = ids.length ? withUrls(chk(await sb().from('donation_items').select('*').in('appeal_id', ids).order('sort'))) : [];
      st.forEach(function (s) { s.mosque = s.mosques ? s.mosques.name_en + (s.mosques.area_en ? ', ' + s.mosques.area_en : '') : ''; });
      ap.forEach(function (a) { a.mosque = a.mosques ? a.mosques.name_en + (a.mosques.area_en ? ', ' + a.mosques.area_en : '') : ''; });
      return { settings: st, appeals: ap, items: items };
    },
    superSet: async function (mid, f) { var u = await sb().auth.getUser(); f.decided_by = u.data && u.data.user ? u.data.user.id : null; f.decided_at = new Date().toISOString(); chk(await sb().from('donation_settings').update(f).eq('mosque_id', mid)); },
    superAppeal: async function (id, st, note) { chk(await sb().from('donation_appeals').update({ status: st, admin_note: note || null }).eq('id', id)); }
  };

  /* =============================== data: demo (this browser) =============================== */
  var DK = 'mf_don_demo_v1', DB = null;
  function dsave() { ls(DK, JSON.stringify(DB)); }
  function dseed() {
    var now = Date.now(), d = function (days) { return new Date(now - days * 864e5).toISOString(); };
    var db = { settings: [], appeals: [], items: [], donations: [], lines: [], updates: [] };
    db.settings.push({ mosque_id: 'm3', status: 'on', paused: false, details_rev: 0, trust_name: 'Masjid-e-Quba Waqf Trust', upi_id: 'masjidequba.demo@sbi', bank_name: 'State Bank of India', account_last4: '4417', reg_no: 'KA/WAQF/BNG/0123', contact_name: 'Mohammed Irfan', contact_phone: '98450 00000', receipt_seq: 40, requested_at: d(40), decided_at: d(38), decided_by: 'u9' });
    db.settings.push({ mosque_id: 'm1', status: 'requested', paused: false, details_rev: 0, trust_name: 'Masjid-e-Noor Educational & Charitable Trust', upi_id: 'masjidenoor@okicici', bank_name: 'ICICI Bank', account_last4: '0921', reg_no: 'BNG-S-2231/2009', contact_name: 'Syed Basheer', contact_phone: '99001 00000', note: 'We are starting the second floor in January.', receipt_seq: 0, requested_at: d(1) });
    function ap(id, kind, title, o) { db.appeals.push(Object.assign({ id: id, mosque_id: 'm3', kind: kind, title: title, status: 'live', approved: true, sort: db.appeals.length, created_at: d(30) }, o)); }
    ap('a-hall', 'area', 'First floor prayer hall', { details: '4,000 sqft for 800 more musallis on Jumah', area_sqft: 4000, rate_sqft: 2000, musalla_sqft: 5 });
    ap('a-block', 'boq', 'Wudu khana & madrasa block', { details: '2,400 sqft ground floor. Work started in October.' });
    ap('a-monthly', 'simple', 'Monthly running costs', { details: 'Electricity, water, imam and muezzin salary', target: 85000 });
    ap('a-cooler', 'simple', 'Water cooler for the wudu area', { details: 'Cold drinking water for summer', target: 45000 });
    ap('a-general', 'simple', 'General masjid fund', { details: 'Used wherever the committee needs it most', sort: 1000 });
    var I = [['Civil work', 'Bricks & blocks', 'Red clay bricks', 'Standard 9 × 4 × 3 in, wire cut', 'brick', 'bricks', 12, 150000, 88200], ['Civil work', 'Bricks & blocks', 'Solid concrete blocks', '6 in, for the wudu khana walls', 'block', 'blocks', 48, 4000, 1500],
      ['Civil work', 'Concrete', 'Cement', 'OPC 53 grade, 50 kg bag', 'bag', 'bags', 375, 2500, 1340], ['Civil work', 'Concrete', 'M-sand', 'Plastering and concrete grade', 'tonne', 'tonnes', 1350, 320, 180], ['Civil work', 'Concrete', 'Jelly (20 mm aggregate)', 'For slab and beams', 'tonne', 'tonnes', 1150, 240, 95],
      ['Civil work', 'Steel', 'TMT steel bars 12 mm', 'Fe 550D, columns and beams', 'kg', 'kg', 68, 14000, 6200], ['Civil work', 'Steel', 'TMT steel bars 8 mm', 'Fe 550D, rings and slab', 'kg', 'kg', 70, 6000, 2100],
      ['Flooring & paint', 'Flooring', 'Vitrified floor tiles', '2 × 2 ft, madrasa classrooms', 'sqft', 'sqft', 55, 2400, 0], ['Flooring & paint', 'Paint', 'Exterior emulsion', 'Weatherproof, 20 litre bucket', 'bucket', 'buckets', 6200, 18, 2],
      ['Doors & windows', 'Doors', 'Teak frame flush door', '7 × 3 ft with fittings', 'door', 'doors', 14500, 10, 3], ['Doors & windows', 'Windows', 'Aluminium sliding window', '4 × 4 ft, with mesh', 'window', 'windows', 9800, 16, 4],
      ['Electrical', 'Lights & fans', 'LED tube light', '20 W, 4 ft batten', 'light', 'lights', 450, 80, 22], ['Electrical', 'Lights & fans', 'Ceiling fan', '1200 mm, energy saving', 'fan', 'fans', 2900, 24, 9], ['Electrical', 'Wiring', 'Wiring point', 'Wire, conduit and switch for one point', 'point', 'points', 1100, 120, 30],
      ['Plumbing', 'Wudu area', 'Wudu tap', 'Brass, push type', 'tap', 'taps', 850, 40, 12], ['Plumbing', 'Pipes & tanks', 'CPVC pipe 1 in', '3 metre length', 'length', 'lengths', 520, 150, 60], ['Plumbing', 'Pipes & tanks', 'Water tank', '2,000 litre, overhead', 'tank', 'tanks', 16500, 2, 1]];
    var seq = 0;
    function don(src, name, lines, days, extra) { var id = 'd' + (++seq); var tot = 0; lines.forEach(function (l) { tot += l.amount; db.lines.push(Object.assign({ id: id + '-' + tot, donation_id: id }, l)); }); db.donations.push(Object.assign({ id: id, mosque_id: 'm3', receipt_no: 'QUBA01-26-' + String(seq).padStart(4, '0'), source: src, status: 'confirmed', donor_name: name, show_name: true, total: tot, created_at: d(days) }, extra || {})); }
    I.forEach(function (x, i) {
      var id = 'i' + i; db.items.push({ id: id, appeal_id: 'a-block', mosque_id: 'm3', category: x[0], subcat: x[1], name: x[2], spec: x[3], unit: x[4], units: x[5], rate: x[6], qty_needed: x[7], sort: i });
      if (x[8]) don(i % 3 ? 'app' : 'kind', i % 3 ? 'Earlier donors' : 'Al-Ameen Traders', [{ appeal_id: 'a-block', item_id: id, qty: x[8], amount: x[8] * x[6], label: num(x[8]) + ' ' + x[5] + ' · ' + x[2] }], 20 - i);
    });
    don('cheque', null, [{ appeal_id: 'a-hall', sqft: 760, amount: 1520000, label: '760 sqft' }], 25, { show_name: false });
    don('app', 'Earlier donors', [{ appeal_id: 'a-hall', sqft: 480, amount: 960000, label: '480 sqft' }], 18);
    don('cash', 'Jumah collection box', [{ appeal_id: 'a-monthly', amount: 30500, label: 'Jumah collections' }], 6);
    don('app', 'Sameer K.', [{ appeal_id: 'a-monthly', amount: 21800, label: '' }], 4);
    don('app', 'Fatima B.', [{ appeal_id: 'a-cooler', amount: 19000, label: '' }], 3, { in_name_of: 'her father' });
    don('cash', 'Friday collection', [{ appeal_id: 'a-general', amount: 41200, label: '' }], 2);
    don('app', 'Abdul Rahman', [{ appeal_id: 'a-block', item_id: 'i2', qty: 50, amount: 18750, label: '50 bags · Cement' }], 0.1);
    db.updates.push({ id: 'up1', mosque_id: 'm3', appeal_id: 'a-block', body: 'Plinth beam of the madrasa block finished. 1,340 cement bags used so far.', created_at: d(3) });
    db.updates.push({ id: 'up2', mosque_id: 'm3', appeal_id: 'a-hall', body: 'Steel for the first floor columns delivered. The bills are on the notice board.', created_at: d(16) });
    db.appeals.push({ id: 'a-noor-x', mosque_id: 'm1', kind: 'simple', title: 'New carpets for the main hall', details: '68 rolls before Ramadan', target: 180000, status: 'pending', approved: false, sort: 0, created_at: d(1) });
    return db;
  }
  function ddb() { if (!DB) { DB = jp(ls(DK), null); if (!DB || !DB.settings) { DB = dseed(); dsave(); } } return DB; }
  function demoTotals(mid) {
    var db = ddb(), out = { appeals: {}, items: {}, count: 0 }, now = Date.now();
    db.donations.filter(function (x) { return x.mosque_id === mid && (x.status === 'confirmed' || (x.status === 'pending' && now - new Date(x.created_at) < HOLD)); }).forEach(function (x) {
      if (x.status === 'confirmed') out.count++;
      var k = x.status !== 'confirmed' ? 'pend' : x.source === 'app' ? 'app' : 'off';
      db.lines.filter(function (l) { return l.donation_id === x.id; }).forEach(function (l) {
        var a = out.appeals[l.appeal_id] = out.appeals[l.appeal_id] || { app: 0, off: 0, pend: 0, sqft: 0, sqft_pend: 0 };
        a[k] += +l.amount; if (l.sqft) a[k === 'pend' ? 'sqft_pend' : 'sqft'] += +l.sqft;
        if (l.item_id) { var it = out.items[l.item_id] = out.items[l.item_id] || { given: 0, pend: 0 }; it[k === 'pend' ? 'pend' : 'given'] += +l.qty; }
      });
    });
    return out;
  }
  function same(a, b) { a = a == null || a === '' ? null : a; b = b == null || b === '' ? null : b; return a === b || (a != null && b != null && (String(a) === String(b) || (!isNaN(a) && !isNaN(b) && +a === +b))); }
  function wait(v) { return new Promise(function (r) { setTimeout(function () { r(v === undefined ? undefined : JSON.parse(JSON.stringify(v))); }, 90); }); }
  function isAdminOf(mid) { return S.super || (S.my || []).some(function (m) { return m.id === mid; }); }
  function needAdmin(mid) { if (!isAdminOf(mid)) throw new Error('Not allowed for this masjid'); }
  function needSuper() { if (!S.super) throw new Error('Only a super admin can do this'); }
  function dset(mid) { return ddb().settings.filter(function (s) { return s.mosque_id === mid; })[0]; }
  function donOn(mid) { var s = dset(mid); return !!(s && s.status === 'on' && !s.paused); }
  // Full details only for the masjid's committee, a super admin, or the phone that made it (as donation_receipt does)
  function receiptOf(id, own) {
    var db = ddb(), x = db.donations.filter(function (d) { return d.id === id; })[0]; if (!x) return null;
    var s = dset(x.mosque_id) || {}, m = A.byId(x.mosque_id) || { name: { en: '' }, area: { en: '' } };
    own = !!(own || isAdminOf(x.mosque_id) || (x.device_id && x.device_id === deviceId()) || (S.user && x.user_id && x.user_id === S.user.id));
    var priv = own ? {} : { donor_name: x.show_name ? x.donor_name : null, in_name_of: null, utr: null, utr_more: null };
    return Object.assign({}, x, priv, { device_id: undefined, user_id: undefined, limited: !own, mosque: L(m.name), area: L(m.area), trust_name: s.trust_name, upi_id: s.upi_id, bank_name: s.bank_name, account_last4: s.account_last4, reg_no: s.reg_no,
      lines: db.lines.filter(function (l) { return l.donation_id === id; }).map(function (l) {
        var a = db.appeals.filter(function (p) { return p.id === l.appeal_id; })[0] || {}, it = l.item_id && db.items.filter(function (i) { return i.id === l.item_id; })[0];
        return { label: l.label, amount: l.amount, appeal: a.title || '', kind: a.kind, qty: l.qty, sqft: l.sqft, item: it ? it.name : null, unit: it && it.unit, units: it && it.units, rate: it && it.rate, photo: (it ? it.photo_path : a.photo_path) || null };
      }).sort(function (x, y) { return y.amount - x.amount; }) });
  }
  function demoLimits(mid) {
    var now = Date.now(), p = ddb().donations.filter(function (x) { return x.mosque_id === mid && x.source === 'app' && x.status === 'pending' && now - new Date(x.created_at) < HOLD; });
    if (p.filter(function (x) { return now - new Date(x.created_at) < 36e5; }).length >= 20 || p.length >= 60) return 'Many donations to this masjid are waiting for the committee\'s check. Please try again later.';
    return null;
  }
  // the server's prices (donation_price in mosqueinfo-phase14.sql): amounts from the committee's rates, labels built here
  function demoPrice(mid, lines, offline) {
    var db = ddb(), tot = demoTotals(mid), used = {}, out = [], sum = 0;
    if (!Array.isArray(lines) || !lines.length || lines.length > 60) throw new Error('Nothing to donate');
    lines.forEach(function (x) {
      var ap = db.appeals.filter(function (a) { return a.id === x.appeal && a.mosque_id === mid; })[0]; if (!ap) throw new Error('Unknown appeal');
      if (!offline && ap.status !== 'live') throw new Error('"' + ap.title + '" is not taking donations');
      var l = { appeal_id: ap.id, label: null }, k, n, lft, cap;
      if (x.item) {
        var it = db.items.filter(function (i) { return i.id === x.item && i.appeal_id === ap.id; })[0]; if (!it) throw new Error('Unknown item');
        var q = Math.round(+x.qty * 100) / 100; if (!(q > 0)) throw new Error('Enter a quantity');
        var t = tot.items[it.id] || { given: 0, pend: 0 }; lft = it.qty_needed - t.given - t.pend; k = 'i:' + it.id; n = (used[k] || 0) + q;
        if (n > lft) throw new Error('Only ' + num(Math.max(0, lft)) + ' ' + (it.units || it.unit) + ' of ' + it.name + ' still needed');
        cap = holdCap(lft, +it.rate);
        if (!offline && n > cap) throw new Error('Until the committee checks it, one donation can hold at most ' + num(cap) + ' ' + (cap === 1 ? it.unit : it.units || it.unit) + ' of ' + it.name);
        used[k] = n; l.item_id = it.id; l.qty = q; l.amount = q * it.rate; l.label = num(q) + ' ' + (q === 1 ? it.unit : it.units || it.unit) + ' · ' + it.name;
      } else if (ap.kind === 'area' && x.sqft != null) {
        var sq = Math.round(+x.sqft * 100) / 100; if (!(sq > 0)) throw new Error('Enter the area');
        var ta = tot.appeals[ap.id] || {}; lft = ap.area_sqft - (ta.sqft || 0) - (ta.sqft_pend || 0); k = 'a:' + ap.id; n = (used[k] || 0) + sq;
        if (n > lft) throw new Error('Only ' + num(Math.max(0, lft)) + ' sqft still free');
        cap = holdCap(lft, +ap.rate_sqft);
        if (!offline && n > cap) throw new Error('Until the committee checks it, one donation can hold at most ' + num(cap) + ' sqft');
        used[k] = n; l.sqft = sq; l.amount = sq * ap.rate_sqft;
        var mu = x.mode === 'mu' && +ap.musalla_sqft > 0 && Math.abs(sq / ap.musalla_sqft - Math.round(sq / ap.musalla_sqft)) < 1e-9 ? Math.round(sq / ap.musalla_sqft) : 0;
        l.label = mu ? num(mu) + ' musalla ' + (mu === 1 ? 'place' : 'places') + ' (' + num(sq) + ' sqft)' : num(sq) + ' sqft';
      } else {
        l.amount = Math.round(+x.amount * 100) / 100; l.label = String(x.label || '').trim().slice(0, 80) || null;
        if (ap.kind === 'area' && offline) { var tb = tot.appeals[ap.id] || {}; l.sqft = Math.min(Math.floor(l.amount / ap.rate_sqft), ap.area_sqft - (tb.sqft || 0) - (tb.sqft_pend || 0)) || null; }
      }
      if (!(l.amount >= 1) || l.amount > 1e7) throw new Error('Enter an amount between ₹1 and ₹1,00,00,000');
      out.push(l); sum += l.amount;
    });
    return { lines: out, total: sum };
  }
  var Demo = {
    mosques: function () { return wait(ddb().settings.filter(function (s) { return s.status === 'on' && !s.paused; }).map(function (s) { return s.mosque_id; })); },
    load: function (mid) {
      var db = ddb(), s = dset(mid), on = donOn(mid), m = A.byId(mid), now = Date.now();
      var aps = db.appeals.filter(function (a) { return a.mosque_id === mid && on && (a.status === 'live' || a.status === 'closed'); });
      var ids = aps.map(function (a) { return a.id; });
      var feed = on ? db.donations.filter(function (x) { return x.mosque_id === mid && (x.status === 'confirmed' || (x.status === 'pending' && now - new Date(x.created_at) < HOLD)); })
        .sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).slice(0, 30).map(function (x) {
          var ls2 = db.lines.filter(function (l) { return l.donation_id === x.id; });
          return { name: x.show_name ? x.donor_name : null, in_name_of: x.show_name ? x.in_name_of : null, source: x.source, status: x.status, total: x.total, what: ls2.map(function (l) { return l.label; }).filter(Boolean).join(', '), appeal_id: ls2[0] && ls2[0].appeal_id, created_at: x.created_at };
        }) : [];
      return wait({ info: on ? { trust_name: s.trust_name, upi_id: s.upi_id, bank_name: s.bank_name, account_last4: s.account_last4, reg_no: s.reg_no, code: m && m.code } : null,
        appeals: aps.sort(function (a, b) { return a.sort - b.sort; }), items: db.items.filter(function (i) { return ids.indexOf(i.appeal_id) >= 0; }).sort(function (a, b) { return a.sort - b.sort; }),
        totals: on ? demoTotals(mid) : {}, feed: feed, updates: on ? db.updates.filter(function (u) { return u.mosque_id === mid; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }) : [] });
    },
    donate: async function (mid, lines, o) {
      var db = ddb(), s = dset(mid), offline = (o.source || 'app') !== 'app', now = Date.now(), dev = deviceId();
      if (offline) needAdmin(mid); else if (!donOn(mid)) throw new Error('This masjid is not taking donations');
      if (!s) throw new Error('This masjid is not set up for donations');
      if (!offline) {
        if (db.donations.filter(function (x) { return x.device_id === dev && now - new Date(x.created_at) < 36e5; }).length >= 5) throw new Error('Too many donations from this phone in an hour. Please try later.');
        var lim = demoLimits(mid); if (lim) throw new Error(lim);
      }
      var pr = demoPrice(mid, lines, offline), id = 'd' + uid().slice(0, 8);
      var utrs = String(o.utr || '').split(/[,;]/).map(function (u) { return u.replace(/[^0-9A-Za-z]/g, '').slice(0, 30); }).filter(Boolean);
      s.receipt_seq = (s.receipt_seq || 0) + 1;
      var m = A.byId(mid), seq = String(s.receipt_seq);
      db.donations.push({ id: id, mosque_id: mid, receipt_no: (m && m.code || 'MI') + '-' + String(new Date().getFullYear()).slice(2) + '-' + seq.padStart(4, '0'), source: o.source || 'app', status: offline ? 'confirmed' : 'pending', donor_name: o.name || null, show_name: o.show !== false, in_name_of: o.inName || null, utr: utrs[0] || null, utr_more: utrs.slice(1, 7).join(' ') || null, total: pr.total, device_id: offline ? null : dev, user_id: S.user ? S.user.id : null, created_at: new Date().toISOString(), confirmed_at: offline ? new Date().toISOString() : null });
      db.lines = db.lines.concat(pr.lines.map(function (l) { return Object.assign({ id: uid(), donation_id: id }, l); })); dsave();
      return wait(receiptOf(id, true));
    },
    quote: function (mid, lines) {
      var r;
      try {
        if (!donOn(mid)) throw new Error('This masjid is not taking donations');
        var lim = demoLimits(mid); if (lim) throw new Error(lim);
        var pr = demoPrice(mid, lines, false);
        r = { total: pr.total, lines: pr.lines.map(function (l) { return { appeal: l.appeal_id, label: l.label || null, amount: l.amount }; }), error: null };
      } catch (e) { r = { error: e.message }; }
      return wait(r);
    },
    receipt: function (id) { return wait(receiptOf(id)); },
    adminLoad: function (mid) {
      needAdmin(mid); var db = ddb();
      return wait({ settings: dset(mid) || null, appeals: db.appeals.filter(function (a) { return a.mosque_id === mid; }).sort(function (a, b) { return a.sort - b.sort; }), items: db.items.filter(function (i) { return i.mosque_id === mid; }).sort(function (a, b) { return a.sort - b.sort; }),
        donations: db.donations.filter(function (x) { return x.mosque_id === mid; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).slice(0, 150).map(function (x) { return Object.assign({}, x, { lines: db.lines.filter(function (l) { return l.donation_id === x.id; }) }); }),
        totals: demoTotals(mid), updates: db.updates.filter(function (u) { return u.mosque_id === mid; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }) });
    },
    saveSettings: function (mid, f) {
      needAdmin(mid); var db = ddb(), s = dset(mid), P = ['trust_name', 'upi_id', 'bank_name', 'account_last4', 'reg_no'];
      var ch = !!s && P.some(function (k) { return k in f && (f[k] || null) !== (s[k] || null); });
      if (!s) { db.settings.push(s = Object.assign({ mosque_id: mid, status: 'requested', paused: false, receipt_seq: 0, details_rev: 0, requested_at: new Date().toISOString() }, f)); }
      else if (S.super) { Object.assign(s, f); if (ch) s.details_rev = (s.details_rev || 0) + 1; }
      else if (s.status === 'on') {
        if (ch) { s.pending = {}; P.forEach(function (k) { s.pending[k] = f[k] || null; }); s.pending.at = new Date().toISOString(); }
        ['contact_name', 'contact_phone', 'note'].forEach(function (k) { if (k in f) s[k] = f[k]; });
      } else { Object.assign(s, f); if (ch) s.details_rev = (s.details_rev || 0) + 1; if (s.status !== 'requested') s.requested_at = new Date().toISOString(); s.status = 'requested'; s.pending = null; }
      dsave(); return wait(s.details_rev || 0);
    },
    setPaused: function (mid, p) { needAdmin(mid); dset(mid).paused = p; dsave(); return wait(); },
    saveAppeal: function (a) {
      needAdmin(a.mosque_id); var db = ddb(), f = { title: a.title, details: a.details || null, target: a.target || null, area_sqft: a.area_sqft || null, rate_sqft: a.rate_sqft || null, musalla_sqft: a.musalla_sqft || null, photo_path: a.photo_path || null };
      if (a.id) {
        var x = db.appeals.filter(function (p) { return p.id === a.id; })[0], ch = Object.keys(f).some(function (k) { return !same(f[k], x[k]); });
        Object.assign(x, f);
        if (!S.super && ch && x.approved && x.status !== 'hidden') { x.status = 'pending'; x.approved = false; } // edited after approval: back to the super admin
        dsave(); return wait(x);
      }
      var row = Object.assign({ id: 'a' + uid().slice(0, 8), mosque_id: a.mosque_id, kind: a.kind, status: S.super ? 'live' : 'pending', approved: !!S.super, sort: db.appeals.length, created_at: new Date().toISOString() }, f);
      db.appeals.push(row); dsave(); return wait(row);
    },
    setAppealStatus: function (id, st) { var x = ddb().appeals.filter(function (p) { return p.id === id; })[0]; needAdmin(x.mosque_id); if (x.status === 'hidden' && !S.super) return wait(); if (st === 'live' && !x.approved && !S.super) st = 'pending'; x.status = st; dsave(); return wait(); },
    deleteAppeal: function (id) {
      var db = ddb(), x = db.appeals.filter(function (p) { return p.id === id; })[0]; needAdmin(x.mosque_id);
      if (db.lines.some(function (l) { return l.appeal_id === id; })) throw new Error('People have already donated to this. Close it instead.');
      db.appeals = db.appeals.filter(function (p) { return p.id !== id; }); db.items = db.items.filter(function (i) { return i.appeal_id !== id; }); dsave(); return wait();
    },
    saveItems: function (aid, rows, removed) {
      var db = ddb(), ap = db.appeals.filter(function (p) { return p.id === aid; })[0]; needAdmin(ap.mosque_id);
      removed.forEach(function (id) { if (db.lines.some(function (l) { return l.item_id === id; })) throw new Error('An item people already donated to can’t be removed. Set its quantity instead.'); });
      db.items = db.items.filter(function (i) { return removed.indexOf(i.id) < 0; });
      var review = false;
      rows.forEach(function (x, j) {
        var f = { appeal_id: aid, mosque_id: ap.mosque_id, category: x.category, subcat: x.subcat || null, name: x.name, spec: x.spec || null, unit: x.unit, units: x.units || null, rate: +x.rate, qty_needed: +x.qty_needed, photo_path: x.photo_path || null, sort: j };
        var ex = x.id && db.items.filter(function (i) { return i.id === x.id; })[0];
        if (!ex || ['name', 'unit', 'units', 'rate', 'photo_path'].some(function (k) { return !same(f[k], ex[k]); }) || f.qty_needed > ex.qty_needed) review = true;
        if (ex) Object.assign(ex, f); else db.items.push(Object.assign({ id: 'i' + uid().slice(0, 8) }, f));
      });
      if (review && !S.super && ap.approved && ap.status !== 'hidden') { ap.status = 'pending'; ap.approved = false; } // new or changed materials: back to the super admin
      dsave(); return wait();
    },
    editDonation: function (id, f) { needSuper(); var x = ddb().donations.filter(function (d) { return d.id === id; })[0]; Object.assign(x, f); dsave(); return wait(); },
    decide: function (id, st) { var x = ddb().donations.filter(function (d) { return d.id === id; })[0]; needAdmin(x.mosque_id); x.status = st; x.confirmed_at = new Date().toISOString(); dsave(); return wait(); },
    addUpdate: function (mid, body) { needAdmin(mid); ddb().updates.push({ id: 'up' + uid().slice(0, 6), mosque_id: mid, body: body, created_at: new Date().toISOString() }); dsave(); return wait(); },
    deleteUpdate: function (id) { var db = ddb(); db.updates = db.updates.filter(function (u) { return u.id !== id; }); dsave(); return wait(); },
    upload: function (mid, blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res({ path: String(r.result), url: String(r.result) }); }; r.onerror = rej; r.readAsDataURL(blob); }); },
    superLoad: function () {
      needSuper(); var db = ddb(), nm = function (mid) { var m = A.byId(mid); return m ? L(m.name) + ', ' + L(m.area) : mid; };
      var ap = db.appeals.filter(function (a) { return a.status === 'pending'; }).map(function (a) { return Object.assign({ mosque: nm(a.mosque_id) }, a); });
      var ids = ap.map(function (a) { return a.id; });
      return wait({ settings: db.settings.map(function (s) { return Object.assign({ mosque: nm(s.mosque_id) }, s); }), appeals: ap, items: db.items.filter(function (i) { return ids.indexOf(i.appeal_id) >= 0; }) });
    },
    superSet: function (mid, f) {
      needSuper(); var db = ddb(), s = dset(mid), P = ['trust_name', 'upi_id', 'bank_name', 'account_last4', 'reg_no'];
      var ch = P.some(function (k) { return k in f && (f[k] || null) !== (s[k] || null); });
      // turning on needs the version of the payment details the super admin looked at
      if (f.status === 'on' && s.status !== 'on' && !ch && 'checked_rev' in f && f.checked_rev !== (s.details_rev || 0)) return Promise.reject(new Error('details_changed'));
      Object.assign(s, f, { decided_by: S.user && S.user.id, decided_at: new Date().toISOString() }); if (ch) s.details_rev = (s.details_rev || 0) + 1;
      if (s.status === 'on' && !db.appeals.some(function (a) { return a.mosque_id === mid && a.kind === 'simple' && !a.target; }))
        db.appeals.push({ id: 'a' + uid().slice(0, 8), mosque_id: mid, kind: 'simple', title: 'General masjid fund', details: 'Used wherever the committee needs it most', status: 'live', approved: true, sort: 1000, created_at: new Date().toISOString() });
      dsave(); return wait();
    },
    superAppeal: function (id, st, note) { needSuper(); var x = ddb().appeals.filter(function (p) { return p.id === id; })[0]; x.status = st; x.admin_note = note || null; if (st === 'live') x.approved = true; dsave(); return wait(); }
  };
  var D = LIVE ? Live : Demo;
  function photoOf(r) { return r.photo || (r.photo_path && !LIVE ? r.photo_path : null); }

  /* =============================== state =============================== */
  S.don = S.don || { on: {}, data: {}, basket: jp(ls('mf_don_basket'), []), cat: 0, hall: { mode: 'mu', qty: 2 }, form: {}, adm: null, dtab: 'check', sup: null, edit: null, paying: null };
  var DN = S.don;
  function saveBasket() { ls('mf_don_basket', JSON.stringify(DN.basket)); }
  function isOn(mid) { return !!DN.on[mid]; }
  async function refresh() { try { var ids = await D.mosques(); DN.on = {}; ids.forEach(function (id) { DN.on[id] = true; }); } catch (e) { DN.on = {}; } }
  async function loadData(mid, force) {
    var cur = DN.data[mid];
    if (cur && cur.loading) return cur;
    if (!force && cur && Date.now() - cur.at < 60000) return cur;
    if (!cur || cur.error) DN.data[mid] = { loading: true }; // keep showing the old numbers while new ones load
    try { var d = await D.load(mid); d.at = Date.now(); DN.data[mid] = d; }
    catch (e) { DN.data[mid] = { error: (e && e.message) || w('err'), at: Date.now() }; }
    A.render(); return DN.data[mid];
  }
  function dat(mid) { return DN.data[mid] || null; }
  function tA(d, id) { return (d.totals && d.totals.appeals && d.totals.appeals[id]) || { app: 0, off: 0, pend: 0, sqft: 0, sqft_pend: 0 }; }
  function tI(d, id) { return (d.totals && d.totals.items && d.totals.items[id]) || { given: 0, pend: 0 }; }
  function itemsOf(d, aid) { return (d.items || []).filter(function (i) { return i.appeal_id === aid; }); }
  function target(d, a) { if (a.kind === 'area') return a.area_sqft * a.rate_sqft; if (a.kind === 'boq') return itemsOf(d, a.id).reduce(function (s, i) { return s + i.qty_needed * i.rate; }, 0); return +a.target || 0; }
  function raised(d, a) { var x = tA(d, a.id); return (+x.app || 0) + (+x.off || 0); }
  function itemLeft(d, it) { var x = tI(d, it.id); return Math.max(0, it.qty_needed - (+x.given || 0) - (+x.pend || 0)); }
  function hallTaken(d, a) { var x = tA(d, a.id); return { done: +x.sqft || 0, pend: +x.sqft_pend || 0 }; }
  // sqft this basket line may still take: what is free, within what one unchecked donation may hold, less the basket's other lines
  function hallRoom(mid, d, a, mode) { var tk = hallTaken(d, a), lft = a.area_sqft - tk.done - tk.pend; return Math.max(0, Math.min(lft, holdCap(lft, +a.rate_sqft)) - bSqft(mid, a.id, mode)); }
  function progress(d, a) {
    var x = tA(d, a.id), tg = target(d, a); if (!tg) return '';
    return '<div class="dn-bar"><i class="a" style="width:' + pct(+x.app, tg) + '%"></i><i class="o" style="width:' + pct(+x.off, tg) + '%"></i><i class="p" style="width:' + pct(+x.pend, tg) + '%"></i></div>';
  }
  function bKey(l) { return l.mosque + '|' + l.appeal + '|' + (l.item || l.mode || 'amt'); }
  function basketFor(mid) { return DN.basket.filter(function (l) { return l.mosque === mid; }); }
  function bLine(mid, aid, sub) { return DN.basket.filter(function (l) { return l.mosque === mid && l.appeal === aid && (l.item || l.mode || 'amt') === sub; })[0]; }
  function bTotal(mid) { return basketFor(mid).reduce(function (s, l) { return s + l.qty * l.rate; }, 0); }
  function bSqft(mid, aid, except) { return basketFor(mid).filter(function (l) { return l.appeal === aid && l.mode && l.mode !== except; }).reduce(function (s, l) { return s + l.qty * l.per; }, 0); }
  function setLine(line, qty) {
    var k = bKey(line); DN.basket = DN.basket.filter(function (l) { return bKey(l) !== k; });
    if (qty > 0) { if (!DN.basket.some(function (l) { return bKey(l) === k && l.qty >= qty; })) DN.flash = k; line.qty = qty; DN.basket.push(line); }
    saveBasket();
  }

  /* =============================== routes =============================== */
  // #give-<slug>, #give-<slug>/<appeal id>, #give-<slug>/basket, /pay, /received; #receipt-<id>
  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (h.indexOf('receipt-') === 0) return { receipt: h.slice(8) };
    var p = h.slice(5).split('/'); return { slug: p[0], sub: p[1] || '', item: p[2] || '' };
  }
  function open() { // called by app.js when the route changes
    var r = route();
    if (r.receipt) { if (!DN.rc || DN.rc.id !== r.receipt) { DN.rc = { id: r.receipt, loading: true }; D.receipt(r.receipt).then(function (x) { DN.rc = x || { id: r.receipt, missing: true }; if (x && !x.limited) remember(x); A.render(); }, function (e) { DN.rc = { id: r.receipt, error: errMsg(e) }; A.render(); }); } return; }
    var m = A.bySlug(r.slug); if (!m) return;
    S.sel = m.id; loadData(m.id);
  }
  function go(h) { A.go(h); }
  function mOf() { var r = route(); return r.slug ? A.bySlug(r.slug) : null; }
  function remember(r) {
    if (!r || !r.id) return; var l = jp(ls('mf_receipts'), []).filter(function (x) { return x.id !== r.id; });
    l.unshift({ id: r.id, no: r.receipt_no, mosque: r.mosque, total: r.total, at: r.created_at }); ls('mf_receipts', JSON.stringify(l.slice(0, 50)));
  }

  /* =============================== visitor pages =============================== */
  function top(title, backTo) { return '<div class="mtop dn-top"><button type="button" class="iconbtn" data-act="dngo" data-v="' + esc(backTo) + '" aria-label="' + esc(A.t('back')) + '">' + IC.back + '</button><div class="dn-tt">' + esc(title) + '</div>' + basketBtn() + '</div>'; }
  function basketBtn() { var m = mOf(); if (!m) return '<span></span>'; var n = basketFor(m.id).length; return '<button type="button" class="iconbtn dn-bk" data-act="dngo" data-v="give-' + m.slug + '/basket" aria-label="' + esc(w('basket')) + '">' + IC.basket + (n ? '<span>' + n + '</span>' : '') + '</button>'; }
  function bbar(m) { var n = basketFor(m.id).length; if (!n) return ''; return '<button type="button" class="dn-bbar" data-act="dngo" data-v="give-' + m.slug + '/basket"><span class="n">' + n + '</span><span class="sp"><b>' + inr(bTotal(m.id)) + '</b><small>' + esc(w('basket')) + '</small></span><b>' + esc(w('view_basket')) + '</b>' + IC.chev + '</button>'; }
  function loadingPage(m, title) { return top(title, 'm-' + m.slug) + '<div class="gm"><div class="mload" role="status" aria-label="' + esc(w('loading')) + '"><span class="moonld"></span></div></div>'; }
  function view() {
    var r = route();
    if (r.receipt) return receiptPage();
    var m = mOf(); if (!m) return '<div class="empty">' + w('none') + '</div>';
    var d = dat(m.id);
    if (!d || d.loading) return loadingPage(m, w('donate'));
    if (d.error) return top(w('donate'), 'm-' + m.slug) + '<div class="gm"><div class="gc"><div class="notice err">' + esc(d.error) + '</div></div></div>';
    if (!d.info) return top(w('donate'), 'm-' + m.slug) + '<div class="gm"><div class="gc dn-c">' + pic(null, 'hand', 64) + '<h2 class="gt">' + w('off_title') + '</h2><button type="button" class="dn-btn" data-act="dngo" data-v="m-' + m.slug + '">' + w('back_masjid') + '</button></div></div>';
    var ap = r.sub && d.appeals.filter(function (a) { return a.id === r.sub; })[0];
    if (r.sub === 'basket') return shop(basketPage(m, d), summaryAside(m, d));
    if (r.sub === 'share') return shop(sharePage(m, d), cartAside(m, d));
    if (r.sub.indexOf('pick-') === 0) return shop(pickPage(m, d, r.sub.slice(5)), cartAside(m, d));
    if (r.sub === 'pay') return payPage(m, d);
    if (r.sub === 'received') return shop(receivedPage(m, d), cartAside(m, d));
    if (ap && ap.kind === 'area') return shop(hallPage(m, d, ap), cartAside(m, d));
    if (ap && ap.kind === 'boq') return shop(boqPage(m, d, ap), cartAside(m, d));
    if (ap || r.sub === 'quick') return shop(quickPage(m, d, ap), cartAside(m, d));
    return shop(homePage(m, d), cartAside(m, d));
  }
  function appealRow(m, d, a) {
    var tg = target(d, a), x = raised(d, a);
    return '<button type="button" class="dn-ap" data-act="dngo" data-v="give-' + m.slug + '/' + a.id + '">' + pic(photoOf(a), a.kind === 'simple' ? guessArt(a.title + ' ' + (a.details || '')) : 'build', 52) +
      '<span class="sp"><b>' + esc(a.title) + '</b>' + (a.details ? '<small>' + esc(a.details) + '</small>' : '') +
      (tg ? progress(d, a) + '<small class="num"><b>' + short(x) + '</b> ' + w('of') + ' ' + short(tg) + '</small>' : '<small class="num"><b>' + inr(x) + '</b> ' + w('this_year') + '</small>') + '</span>' + (a.status === 'closed' ? '<span class="dn-tag">' + w('closed') + '</span>' : IC.chev) + '</button>';
  }
  // On a wide screen every donate page is a shop: the page on the left, the donation basket always visible on the right.
  function shop(html, aside) {
    var k = html.indexOf('<div class="gm dn">'); if (k < 0) return html;
    var head = html.slice(0, k), body = html.slice(k + 19, html.lastIndexOf('</div>'));
    if (DN.flash) setTimeout(function () { DN.flash = null; }, 0);
    return head + '<div class="gm dn dn-shop"><div class="dn-main">' + body + '</div>' + aside + '</div>';
  }
  function cartLines(m, d, edit) {
    var bl = basketFor(m.id), by = {}, order = [];
    bl.forEach(function (l) { if (!by[l.appeal]) { by[l.appeal] = []; order.push(l.appeal); } by[l.appeal].push(l); });
    return order.map(function (aid) {
      var a = d.appeals.filter(function (x) { return x.id === aid; })[0]; if (!a) return '';
      return '<div class="dn-cg"><button type="button" class="dn-cg-t" data-act="dngo" data-v="give-' + m.slug + '/' + aid + '">' + esc(a.title) + IC.chev + '</button>' + by[aid].map(function (l) {
        var k = esc(bKey(l));
        return '<div class="dn-cl' + (DN.flash === bKey(l) ? ' flash' : '') + '">' + pic(l.photo, l.art, 40) + '<div class="dn-cl-b"><b>' + esc(l.name) + '</b><span class="num">' + num(l.qty) + ' ' + esc(l.qty === 1 ? l.unit : l.units) + ' × ' + inr(l.rate) + '</span>' +
          (edit ? '<span class="dn-mini"><button type="button" data-act="dnbq" data-k="' + k + '" data-v="-1" aria-label="−">' + IC.minus + '</button><button type="button" data-act="dnbq" data-k="' + k + '" data-v="1" aria-label="+">' + IC.plus + '</button><button type="button" class="dn-rm" data-act="dnbrm" data-k="' + k + '" aria-label="' + esc(w('removed')) + '">' + IC.close + '</button></span>' : '') +
          '</div><b class="num dn-cl-a">' + inr(l.qty * l.rate) + '</b></div>';
      }).join('') + '</div>';
    }).join('');
  }
  function cartAside(m, d) {
    var bl = basketFor(m.id), tot = bTotal(m.id);
    var h = '<aside class="dn-cart" aria-label="' + esc(w('your_don')) + '"><div class="dn-cart-h">' + IC.basket + '<b>' + w('your_don') + '</b>' + (bl.length ? '<span class="dn-cnt">' + bl.length + '</span>' : '') + '</div>';
    if (!bl.length) h += '<div class="dn-cart-e">' + pic(null, 'hand', 56) + '<b>' + w('cart_empty') + '</b><span>' + w('cart_empty_sub') + '</span></div>';
    else h += '<div class="dn-cart-l">' + cartLines(m, d, true) + '</div><div class="dn-cart-t"><span>' + w('total') + '</span><b class="num">' + inr(tot) + '</b></div>' +
      '<button type="button" class="dn-btn" data-act="dngo" data-v="give-' + m.slug + '/basket">' + w('checkout') + ' · ' + inr(tot) + '</button>';
    return h + '<div class="dn-cart-s">' + IC.shield + '<span>' + w('cart_trust', { t: esc(d.info.trust_name) }) + '</span></div></aside>';
  }
  function summaryAside(m, d) {
    var bl = basketFor(m.id); if (!bl.length) return cartAside(m, d);
    var tot = bTotal(m.id);
    return '<aside class="dn-cart" aria-label="' + esc(w('summary')) + '"><div class="dn-cart-h">' + IC.receipt + '<b>' + w('summary') + '</b><span class="dn-cnt">' + bl.length + '</span></div><div class="dn-cart-l">' + cartLines(m, d, false) + '</div>' +
      '<div class="dn-cart-t"><span>' + w('total') + '</span><b class="num">' + inr(tot) + '</b></div><button type="button" class="dn-btn" data-act="dnbasketpay">' + IC.qr + w('donate_n', { n: inr(tot) }) + '</button>' +
      '<div class="dn-cart-s">' + IC.shield + '<span>' + w('cart_trust', { t: esc(d.info.trust_name) }) + '</span></div></aside>';
  }
  function homePage(m, d) {
    var proj = d.appeals.filter(function (a) { return a.kind !== 'simple'; }), needs = d.appeals.filter(function (a) { return a.kind === 'simple'; });
    var tot = d.appeals.reduce(function (s, a) { return s + raised(d, a); }, 0), off = d.appeals.reduce(function (s, a) { return s + (+tA(d, a.id).off || 0); }, 0);
    var h = top(w('donate_to', { m: L(m.name) }), 'm-' + m.slug) + '<div class="gm dn">';
    h += '<section class="dn-banner"><div class="dn-bn-t"><small>' + w('support') + '</small><h1>' + esc(L(m.name)) + '</h1><div class="dn-bn-s">' + IC.shield + '<span>' + w('trust_line', { t: esc(d.info.trust_name) }) + '</span></div><button type="button" class="dn-bn-sh" data-act="dngo" data-v="give-' + m.slug + '/share">' + IC.share + w('sh_page') + '</button></div>' +
      '<div class="dn-bn-q"><b>' + w('quick') + '</b><span>' + w('quick_sub') + '</span><div class="dn-chips">' +
      [500, 1000, 2000, 5000].map(function (v) { return '<button type="button" class="dn-chip" data-act="dnquick" data-v="' + v + '">' + inr(v) + '</button>'; }).join('') + '<button type="button" class="dn-chip" data-act="dnquick" data-v="0">' + w('other') + '</button></div></div></section>';
    h += '<section class="gc dn-oldq"><div class="dn-row"><div class="sp"><h2 class="gt">' + w('quick') + '</h2><div class="sub">' + w('quick_sub') + '</div></div>' + pic(null, 'hand', 44) + '</div><div class="dn-chips">' +
      [500, 1000, 2000, 5000].map(function (v) { return '<button type="button" class="dn-chip" data-act="dnquick" data-v="' + v + '">' + inr(v) + '</button>'; }).join('') + '<button type="button" class="dn-chip" data-act="dnquick" data-v="0">' + w('other') + '</button></div></section>';
    if (proj.length) h += '<div class="dn-sec">' + w('projects') + '</div><div class="dn-pgrid">' + proj.map(function (a) {
      var tg = target(d, a), x = raised(d, a);
      return '<button type="button" class="gc dn-proj" data-act="dngo" data-v="give-' + m.slug + '/' + a.id + '">' + (photoOf(a) ? '<img class="dn-hero" src="' + esc(photoOf(a)) + '" alt="">' : '<span class="dn-hero">' + heroArt(a.kind) + '</span>') +
        '<span class="dn-tag gold">' + (a.kind === 'area' ? (a.musalla_sqft ? w('by_area') : w('by_sqft')) : w('by_mat')) + '</span>' + (a.status === 'closed' ? ' <span class="dn-tag">' + w('closed') + '</span>' : '') +
        '<b class="dn-pt">' + esc(a.title) + '</b>' + (a.details ? '<span class="sub">' + esc(a.details) + '</span>' : '') + progress(d, a) +
        '<span class="dn-row num"><b>' + short(x) + '</b><span class="sub sp">' + w('raised_of', { t: short(tg) }) + '</span><span class="sub">' + Math.round(pct(x, tg)) + '%</span></span>' +
        (a.status !== 'closed' ? '<span class="dn-pill">' + (a.kind === 'area' ? w('choose_share') : w('pick_mat')) + IC.chev + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    if (needs.length) h += '<div class="dn-sec">' + w('needs') + '</div><section class="gc dn-needs">' + needs.map(function (a) { return appealRow(m, d, a); }).join('') + '</section>';
    h += '<button type="button" class="gc dn-proj" data-act="dngo" data-v="give-' + m.slug + '/received"><span class="dn-row"><b class="sp dn-pt">' + w('received') + '</b>' + IC.chev + '</span><span class="dn-stat num"><span><b>' + short(tot) + '</b>' + w('this_year') + '</span><span><b>' + ((d.totals && d.totals.count) || 0) + '</b>' + w('donations') + '</span><span><b>' + (tot ? Math.round(off / tot * 100) : 0) + '%</b>' + w('offline_pct') + '</span></span><span class="sub">' + w('see_every') + '</span></button>';
    var mine = jp(ls('mf_receipts'), []).filter(function (x) { return x.mosque === L(m.name) || x.mosque === m.name.en; });
    if (mine.length) h += '<section class="gc"><h2 class="gt">' + w('my_receipts') + '</h2>' + mine.slice(0, 5).map(function (x) { return '<button type="button" class="dn-li" data-act="dngo" data-v="receipt-' + x.id + '">' + IC.receipt + '<span class="sp">' + esc(x.no || '') + '<small>' + ago(x.at) + '</small></span><b class="num">' + inr(x.total) + '</b></button>'; }).join('') + '</section>';
    return h + bbar(m) + '</div>';
  }
  function heroArt(kind) {
    var sky = '<rect width="400" height="150" fill="#e8f5e9"/><circle cx="335" cy="38" r="16" fill="#fff6d5"/><circle cx="341" cy="34" r="14" fill="#e8f5e9"/><rect y="128" width="400" height="22" fill="#c8e6c9"/>';
    var masjid = '<rect x="120" y="78" width="160" height="52" fill="#fff"/><path d="M160 78a40 36 0 0 1 80 0z" fill="#188038"/><rect x="100" y="40" width="14" height="90" fill="#fff"/><path d="M100 40l7-16 7 16z" fill="#188038"/><rect x="286" y="40" width="14" height="90" fill="#fff"/><path d="M286 40l7-16 7 16z" fill="#188038"/><path d="M188 130v-26a12 12 0 0 1 24 0v26z" fill="#137333"/>';
    var b = kind === 'area'
      ? '<rect x="120" y="96" width="160" height="34" fill="#fff"/><path d="M188 130v-20a12 12 0 0 1 24 0v20z" fill="#137333"/><rect x="120" y="58" width="160" height="38" fill="none" stroke="#f9ab00" stroke-width="2.5" stroke-dasharray="7 5"/><g stroke="#8d6e63" stroke-width="3"><path d="M114 128V50M286 128V50M114 70h178M114 92h178M114 50l30 42M156 50l30 42M198 50l30 42M240 50l30 42"/></g><rect x="120" y="58" width="64" height="38" fill="#188038" opacity=".85"/>'
      : '<g transform="translate(-60 0)">' + masjid + '</g><g transform="translate(250 0)"><rect x="0" y="70" width="110" height="60" fill="#ffccbc"/><g fill="#e64a19" opacity=".55"><rect x="6" y="76" width="20" height="7"/><rect x="30" y="76" width="20" height="7"/><rect x="54" y="76" width="20" height="7"/><rect x="18" y="87" width="20" height="7"/><rect x="42" y="87" width="20" height="7"/><rect x="66" y="87" width="20" height="7"/></g><g stroke="#8d6e63" stroke-width="3"><path d="M-6 130V58M116 130V58M-6 64h122"/></g></g>';
    return '<svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + sky + b + '</svg>';
  }
  function donorFields(o) {
    o = o || {};
    return '<section class="gc dn-form"><label for="dn-name">' + w('your_name') + '</label><input id="dn-name" maxlength="80" autocomplete="name" value="' + esc(o.name || ls('mf_don_name') || '') + '" placeholder="' + esc(w('name_ph')) + '">' +
      (o.inName === false ? '' : '<label for="dn-for">' + w('in_name') + '</label><input id="dn-for" maxlength="120" value="' + esc(o.inName || '') + '" placeholder="' + esc(w('in_name_ph')) + '">') +
      '<label class="dn-chk"><input type="checkbox" id="dn-anon"' + (o.anon ? ' checked' : '') + '> ' + w('anon') + '</label></section>';
  }
  function quickPage(m, d, ap) {
    var needs = d.appeals.filter(function (a) { return a.kind === 'simple' && a.status === 'live'; });
    var f = DN.form; if (!f.ap || !needs.some(function (a) { return a.id === f.ap; })) f.ap = ap ? ap.id : (needs.filter(function (a) { return !+a.target; })[0] || needs[0] || {}).id;
    var cur = needs.filter(function (a) { return a.id === f.ap; })[0];
    var h = top(w('quick'), 'give-' + m.slug) + '<div class="gm dn">';
    if (!cur) return h + '<div class="gc"><div class="empty">' + w('none') + '</div></div></div>';
    h += '<section class="gc"><h2 class="gt">' + w('donate_for') + '</h2><div class="dn-chips">' + needs.map(function (a) { return '<button type="button" class="dn-chip' + (a.id === f.ap ? ' on' : '') + '" data-act="dnpick" data-v="' + a.id + '">' + esc(a.title) + '</button>'; }).join('') + '</div>' +
      '<div class="dn-row" style="margin-top:14px">' + pic(photoOf(cur), guessArt(cur.title), 56) + '<div class="sp"><b>' + esc(cur.title) + '</b>' + shareBtn(m, cur, null, true) + (cur.details ? '<div class="sub">' + esc(cur.details) + '</div>' : '') +
      (+cur.target ? progress(d, cur) + '<div class="sub num">' + inr(raised(d, cur)) + ' ' + w('of') + ' ' + inr(cur.target) + ' · ' + w('to_go', { n: inr(Math.max(0, cur.target - raised(d, cur) - (+tA(d, cur.id).pend || 0))) }) + '</div>' : '') + '</div></div></section>';
    h += '<section class="gc dn-form"><label for="dn-amt">' + w('amount') + '</label><div class="dn-amt"><span>₹</span><input id="dn-amt" class="num" inputmode="numeric" maxlength="9" value="' + (f.amt || '') + '" placeholder="0"></div><div class="dn-chips">' +
      [500, 1000, 2000, 5000, 10000].map(function (v) { return '<button type="button" class="dn-chip' + (+f.amt === v ? ' on' : '') + '" data-act="dnamt" data-v="' + v + '">' + inr(v) + '</button>'; }).join('') + '</div></section>';
    h += donorFields({ name: f.name, inName: f.inName, anon: f.anon });
    h += '<button type="button" class="dn-btn" data-act="dnquickpay"' + (+f.amt > 0 ? '' : ' disabled') + '>' + IC.qr + '<span id="dn-paylbl">' + w('get_qr', { n: inr(f.amt || 0) }) + '</span></button>';
    return h + '</div>';
  }

  /* ----- building by area: square blocks for sqft, prayer mats for musalla places ----- */
  function hallSvg(a, taken, mode, basketSq) {
    var done = taken.done, pend = taken.pend;
    if (mode === 'mu' && a.musalla_sqft) { // rows of prayer mats facing the qibla
      var per = +a.musalla_sqft, total = Math.floor(a.area_sqft / per), k = Math.max(1, Math.ceil(total / 1000)), n = Math.ceil(total / k);
      var cols = Math.min(32, Math.max(8, Math.round(Math.sqrt(n * 1.6)))), rows = Math.ceil(n / cols), mw = 14, mh = 20, gx = 4, gy = 6, W2 = cols * (mw + gx) + 8, top0 = 34, H = top0 + rows * (mh + gy) + 6;
      var cD = Math.floor(done / per / k), cP = Math.floor((done + pend) / per / k), cB = Math.floor((done + pend + basketSq) / per / k);
      var s = '<svg class="dn-hall" viewBox="0 0 ' + W2 + ' ' + H + '" role="img" aria-label="' + esc(w('mat_each', { n: num(per) })) + '"><rect width="' + W2 + '" height="' + H + '" rx="10" fill="#fff"/>' +
        '<path d="M' + (W2 / 2 - 16) + ' 26V14a16 12 0 0 1 32 0v12z" fill="#e6f4ea" stroke="#188038" stroke-width="1.5"/><path d="M' + (W2 / 2) + ' 6l-3 5h6z" fill="#188038"/><text x="' + (W2 / 2 + 22) + '" y="22" class="dn-q">' + esc(w('qibla')) + '</text>';
      for (var i = 0; i < n; i++) {
        var r = Math.floor(i / cols), c = i % cols, x = 4 + c * (mw + gx), y = top0 + r * (mh + gy), cls = i < cD ? 's' : i < cP ? 'p' : i < cB ? 'b' : 'f';
        s += '<g class="mat ' + cls + '" transform="translate(' + x + ' ' + y + ')"><path d="M0 ' + mh + 'V7a7 7 0 0 1 14 0v' + (mh - 7) + 'z"/><path class="in" d="M3 ' + (mh - 3) + 'V8a4 4 0 0 1 8 0v' + (mh - 11) + 'z"/></g>';
      }
      return s + '</svg><div class="sub dn-cap">' + (k > 1 ? w('mat_each_n', { k: k }) : w('mat_each', { n: num(per) })) + '</div>';
    }
    // square blocks: each square is a few sqft, chosen so the floor has at most about 500 squares
    var steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000], bs = steps.filter(function (x) { return a.area_sqft / x <= 500; })[0] || 1000, nq = Math.ceil(a.area_sqft / bs);
    var cl = Math.min(25, Math.max(8, Math.round(Math.sqrt(nq * 1.5)))), rw = Math.ceil(nq / cl), sz = 12, g = 2, W3 = cl * (sz + g) + 6, t0 = 22, H3 = t0 + rw * (sz + g) + 4;
    var qD = Math.floor(done / bs), qP = Math.floor((done + pend) / bs), qB = Math.ceil((done + pend + basketSq) / bs);
    var o = '<svg class="dn-hall" viewBox="0 0 ' + W3 + ' ' + H3 + '" role="img" aria-label="' + esc(w('sq_each', { n: bs })) + '"><rect width="' + W3 + '" height="' + H3 + '" rx="10" fill="#fff"/><text x="' + (W3 / 2) + '" y="14" text-anchor="middle" class="dn-q">▲ ' + esc(w('qibla')) + '</text>';
    for (var j = 0; j < nq; j++) { var rr = Math.floor(j / cl), cc = j % cl; o += '<rect class="sq ' + (j < qD ? 's' : j < qP ? 'p' : j < qB ? 'b' : 'f') + '" x="' + (4 + cc * (sz + g)) + '" y="' + (t0 + rr * (sz + g)) + '" width="' + sz + '" height="' + sz + '" rx="2"/>'; }
    return o + '</svg><div class="sub dn-cap">' + w('sq_each', { n: bs }) + '</div>';
  }
  function hallPage(m, d, a) {
    var hs = DN.hall, mode = a.musalla_sqft ? hs.mode : 'sq', per = mode === 'mu' ? +a.musalla_sqft : 1, tk = hallTaken(d, a);
    var mine = bLine(m.id, a.id, mode), other = bSqft(m.id, a.id, mode), free = hallRoom(m.id, d, a, mode), maxQ = Math.max(0, Math.floor(free / per));
    if (hs.for !== a.id + mode) { hs.for = a.id + mode; hs.qty = mine ? mine.qty : (mode === 'mu' ? 2 : 10); }
    var q = Math.min(hs.qty, maxQ), sq = q * per, closed = a.status === 'closed';
    var h = top(a.title, 'give-' + m.slug) + '<div class="gm dn">';
    h += '<section class="gc dn-big">' + (photoOf(a) ? '<img class="dn-hero" src="' + esc(photoOf(a)) + '" alt="">' : '<span class="dn-hero">' + heroArt('area') + '</span>') + titleShare(m, a) + (a.details ? '<div class="sub">' + esc(a.details) + '</div>' : '') + progress(d, a) +
      '<div class="dn-row num"><b>' + num(tk.done + tk.pend) + ' ' + w('sqft') + '</b><span class="sub sp">' + w('sqft_spons', { n: num(a.area_sqft) }) + '</span><b class="dn-g">' + w('sqft_left', { n: num(Math.max(0, a.area_sqft - tk.done - tk.pend)) }) + '</b></div></section>';
    h += '<div class="dn-hall2"><section class="gc"><div class="dn-row"><h2 class="gt sp">' + w('hall_floor') + '</h2></div>' + hallSvg(a, tk, mode, other + sq) +
      '<div class="dn-legend"><span><i class="s"></i>' + w('sponsored') + '</span><span><i class="p"></i>' + w('waiting') + '</span><span><i class="b"></i>' + w('basket_c') + '</span><span><i class="f"></i>' + w('free') + '</span></div></section>';
    if (!closed) {
      h += '<section class="gc dn-form"><h2 class="gt">' + w('choose_share') + '</h2>' +
        (a.musalla_sqft ? '<div class="dn-seg"><button type="button" class="' + (mode === 'mu' ? 'on' : '') + '" data-act="dnhmode" data-v="mu">' + w('mode_mu') + '<small>' + inr(a.musalla_sqft * a.rate_sqft) + ' · ' + num(a.musalla_sqft) + ' ' + w('sqft') + '</small></button><button type="button" class="' + (mode === 'sq' ? 'on' : '') + '" data-act="dnhmode" data-v="sq">' + w('mode_sq') + '<small>' + inr(a.rate_sqft) + ' ' + w('each') + '</small></button></div>' : '') +
        '<div class="dn-row"><span class="dn-step"><button type="button" data-act="dnhq" data-v="-1" aria-label="−">' + IC.minus + '</button><input id="dn-hq" class="num" inputmode="numeric" value="' + q + '" aria-label="' + esc(mode === 'mu' ? w('places') : w('sqft')) + '"><button type="button" data-act="dnhq" data-v="1" aria-label="+">' + IC.plus + '</button></span>' +
        '<span class="sub sp">' + (mode === 'mu' ? (q === 1 ? w('place') : w('places')) + ' = ' + num(sq) + ' ' + w('sqft') : w('sqft')) + '</span><b class="dn-money num">' + inr(sq * a.rate_sqft) + '</b></div>' +
        '<div class="dn-chips">' + (mode === 'mu' ? [1, 2, 5, 10] : [5, 10, 25, 50, 100]).map(function (v) { return '<button type="button" class="dn-chip' + (q === v ? ' on' : '') + '" data-act="dnhset" data-v="' + v + '"' + (v > maxQ ? ' disabled' : '') + '>' + v + ' ' + (mode === 'mu' ? (v === 1 ? w('place') : w('places')) : w('sqft')) + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="dn-btn" data-act="dnhadd" data-a="' + a.id + '"' + (q > 0 || mine ? '' : ' disabled') + '>' + IC.basket + (mine ? w('upd_basket') : w('add_basket')) + '</button></section>';
    }
    h += '</div>';
    return h + bbar(m) + '</div>';
  }

  /* ----- building by materials (BOQ) ----- */
  function itemCard(m, d, a, it) {
    var line = bLine(m.id, a.id, it.id), q = line ? line.qty : 0, lft = itemLeft(d, it), x = tI(d, it.id), ch = chipsFor(it), closed = a.status === 'closed', ctl;
    if (closed) ctl = '';
    else if (lft <= 0 && !q) ctl = '<div class="dn-done">' + IC.check + w('fully') + '</div>';
    else if (!q) ctl = '<div class="dn-row wrap"><button type="button" class="dn-add" data-act="dnadd" data-a="' + a.id + '" data-i="' + it.id + '" data-q="' + ch[0] + '">' + IC.plus + w('add') + (ch[0] > 1 ? ' ' + num(ch[0]) : '') + '</button>' + ch.slice(1).map(function (c) { return '<button type="button" class="dn-chip" data-act="dnadd" data-a="' + a.id + '" data-i="' + it.id + '" data-q="' + c + '">+' + num(c) + '</button>'; }).join('') + '</div>';
    else ctl = '<div class="dn-row wrap"><span class="dn-step"><button type="button" data-act="dnadd" data-a="' + a.id + '" data-i="' + it.id + '" data-q="-' + ch[0] + '" aria-label="−">' + IC.minus + '</button><input class="num" data-dnqty="' + it.id + '" data-a="' + a.id + '" inputmode="numeric" value="' + q + '" aria-label="' + esc(it.name) + '"><button type="button" data-act="dnadd" data-a="' + a.id + '" data-i="' + it.id + '" data-q="' + ch[0] + '" aria-label="+">' + IC.plus + '</button></span><b class="num">' + inr(q * it.rate) + '</b></div>';
    var hl = route().item === it.id;
    return '<div class="dn-item' + (hl ? ' hl' : '') + '" id="dn-it-' + esc(it.id) + '">' + shareBtn(m, a, it, true) + pic(photoOf(it), guessArt(it.name + ' ' + (it.category || '')), 72) + '<div class="dn-ib"><b>' + esc(it.name) + '</b>' + (it.spec ? '<div class="sub">' + esc(it.spec) + '</div>' : '') +
      '<div class="dn-price num">' + inr(it.rate) + ' <small>' + w('per') + ' ' + esc(it.unit) + '</small></div><div class="dn-bar"><i class="a" style="width:' + pct(+x.given, it.qty_needed) + '%"></i><i class="p" style="width:' + pct(+x.pend, it.qty_needed) + '%"></i></div>' +
      '<div class="sub num">' + w('still_needed', { n: num(lft), t: num(it.qty_needed), u: esc(it.units || it.unit) }) + '</div>' + ctl + '</div></div>';
  }
  function chipsFor(it) { var r = +it.rate; return r >= 2000 ? [1, 2, 5] : r >= 300 ? [1, 5, 10] : r >= 40 ? [10, 50, 100] : [100, 500, 1000]; }
  function boqPage(m, d, a) {
    var its = itemsOf(d, a.id), cats = []; its.forEach(function (i) { if (cats.indexOf(i.category) < 0) cats.push(i.category); });
    var r = route(), hit = r.item && its.filter(function (i) { return i.id === r.item; })[0];
    if (hit && DN.hlFor !== r.sub + '/' + r.item) { DN.hlFor = r.sub + '/' + r.item; DN.cat = cats.indexOf(hit.category); setTimeout(function () { var e = $('dn-it-' + hit.id); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center' }); }, 80); }
    if (DN.cat >= cats.length || DN.cat < 0) DN.cat = 0;
    var c = cats[DN.cat], subs = []; its.filter(function (i) { return i.category === c; }).forEach(function (i) { var s = i.subcat || ''; if (subs.indexOf(s) < 0) subs.push(s); });
    var tg = target(d, a), x = raised(d, a);
    var h = top(a.title, 'give-' + m.slug) + '<div class="gm dn">';
    h += '<section class="gc dn-big">' + (photoOf(a) ? '<img class="dn-hero" src="' + esc(photoOf(a)) + '" alt="">' : '<span class="dn-hero">' + heroArt('boq') + '</span>') + titleShare(m, a) + (a.details ? '<div class="sub">' + esc(a.details) + '</div>' : '') + progress(d, a) +
      '<div class="dn-row num"><b>' + short(x) + '</b><span class="sub sp">' + w('raised_of', { t: short(tg) }) + '</span><span class="sub">' + Math.round(pct(x, tg)) + '%</span></div></section>';
    h += '<div class="dn-boqlay">';
    if (cats.length > 1) h += '<nav class="dn-tabs dn-cats" role="tablist">' + cats.map(function (cc, i) {
      var n = its.filter(function (it) { return it.category === cc && itemLeft(d, it) > 0; }).length;
      return '<button type="button" role="tab" aria-selected="' + (i === DN.cat) + '" class="dn-chip' + (i === DN.cat ? ' on' : '') + '" data-act="dncat" data-v="' + i + '"><span>' + esc(cc) + '</span><small>' + w('needed_n', { n: n }) + '</small></button>';
    }).join('') + '</nav>';
    h += '<div class="dn-prods">' + subs.map(function (s) { return '<section class="gc">' + (s ? '<div class="dn-sub">' + esc(s) + '</div>' : '') + '<div class="dn-grid">' + its.filter(function (i) { return i.category === c && (i.subcat || '') === s; }).map(function (it) { return itemCard(m, d, a, it); }).join('') + '</div></section>'; }).join('') + '</div></div>';
    if (!its.length) h += '<div class="gc"><div class="empty">' + w('none') + '</div></div>';
    return h + bbar(m) + '</div>';
  }

  /* ----- sharing: one appeal, one item, or a picked set ----- */
  function appUrl(h) { return location.origin + location.pathname.replace(/[^/]*$/, '') + '#' + h; }
  function shareText(m, a, it) { return it ? w('sh_msg_i', { m: L(m.name), i: it.name, a: a.title }) : a ? w('sh_msg_a', { m: L(m.name), a: a.title }) : w('sh_msg_m', { m: L(m.name) }); }
  function shareBtn(m, a, it, icon) {
    var h = 'give-' + m.slug + '/' + a.id + (it ? '/' + it.id : '');
    return '<button type="button" class="' + (it ? 'dn-ish' : 'dn-shb') + '" data-act="dnshare" data-v="' + esc(h) + '" data-t="' + esc(shareText(m, a, it)) + '" aria-label="' + esc(w('share')) + '">' + IC.share + (it ? '' : '<span>' + w('share') + '</span>') + '</button>';
  }
  function titleShare(m, a) { return '<div class="dn-row dn-tsh"><h2 class="gt dn-h sp">' + esc(a.title) + '</h2>' + shareBtn(m, a) + '</div>'; }
  async function shareLink(url, text) {
    try { if (navigator.share) { await navigator.share({ title: text, text: text, url: url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    copyText(url);
  }
  function copyText(s) {
    var ok = function () { toast(w('sh_copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, function () { fallbackCopy(s); ok(); });
    else { fallbackCopy(s); ok(); }
  }
  function fallbackCopy(s) { var t = document.createElement('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) {} t.remove(); }
  // short, still-unique id prefixes keep the shared link short
  function shortIds(ids) { return ids.map(function (id) { for (var n = Math.min(8, id.length); n < id.length; n++) { var p = id.slice(0, n); if (!ids.some(function (o) { return o !== id && o.indexOf(p) === 0; })) return p; } return id; }); }
  function findId(list, tok) { var ex = list.filter(function (x) { return x.id === tok; })[0]; if (ex) return ex; var f = list.filter(function (x) { return x.id.indexOf(tok) === 0; }); return f.length === 1 ? f[0] : null; }
  function shareable(d) { return d.appeals.filter(function (a) { return a.status === 'live'; }); }
  function shareSel(m, d) {
    var sh = DN.share; if (sh && sh.for === m.id) return sh;
    var sel = {}; shareable(d).forEach(function (a) { sel[a.id] = true; itemsOf(d, a.id).forEach(function (i) { if (itemLeft(d, i) > 0) sel['i:' + i.id] = true; }); });
    return (DN.share = { for: m.id, sel: sel });
  }
  function shareHash(m, d) {
    var sel = shareSel(m, d).sel, aps = shareable(d), all = d.appeals.map(function (a) { return a.id; }), allI = (d.items || []).map(function (i) { return i.id; });
    var sa = shortIds(all), si = shortIds(allI), toks = [];
    aps.forEach(function (a) {
      var its = a.kind === 'boq' ? itemsOf(d, a.id).filter(function (i) { return itemLeft(d, i) > 0; }) : [];
      if (!its.length) { if (sel[a.id]) toks.push('a' + sa[all.indexOf(a.id)]); return; }
      var on = its.filter(function (i) { return sel['i:' + i.id]; });
      if (on.length === its.length) toks.push('a' + sa[all.indexOf(a.id)]);
      else on.forEach(function (i) { toks.push('i' + si[allI.indexOf(i.id)]); });
    });
    if (toks.length && toks.length === aps.length && toks.every(function (t) { return t.charAt(0) === 'a'; })) return 'give-' + m.slug; // everything: the normal donate page
    return toks.length ? 'give-' + m.slug + '/pick-' + toks.join('.') : '';
  }
  function sharePage(m, d) {
    var sel = shareSel(m, d).sel, aps = shareable(d), h = top(w('sh_page'), 'give-' + m.slug) + '<div class="gm dn">';
    var n = Object.keys(sel).filter(function (k) { return sel[k]; }).length;
    h += '<section class="gc"><h2 class="gt">' + w('sh_page') + '</h2><div class="sub">' + w('sh_intro') + '</div><div class="dn-chips" style="margin-top:10px"><button type="button" class="dn-chip" data-act="dnshall" data-v="1">' + w('sh_all') + '</button><button type="button" class="dn-chip" data-act="dnshall" data-v="">' + w('sh_none') + '</button></div></section>';
    if (!aps.length) h += '<section class="gc"><div class="empty">' + w('none') + '</div></section>';
    aps.forEach(function (a) {
      var its = a.kind === 'boq' ? itemsOf(d, a.id).filter(function (i) { return itemLeft(d, i) > 0; }) : [], on = its.filter(function (i) { return sel['i:' + i.id]; }).length;
      var ck = its.length ? on === its.length : !!sel[a.id], part = its.length && on && on < its.length;
      h += '<section class="gc dn-shs"><label class="dn-sha"><input type="checkbox" data-dnsh="a:' + esc(a.id) + '"' + (ck ? ' checked' : '') + (part ? ' data-part="1"' : '') + '>' + pic(photoOf(a), a.kind === 'simple' ? guessArt(a.title) : 'build', 44) +
        '<span class="sp"><b>' + esc(a.title) + '</b><small>' + (a.kind === 'boq' ? w('by_mat') + ' · ' + w('sh_items', { n: on, t: its.length }) : a.kind === 'area' ? (a.musalla_sqft ? w('by_area') : w('by_sqft')) : (a.details ? esc(a.details) : w('needs'))) + '</small></span></label>';
      if (its.length) {
        var cats = []; its.forEach(function (i) { if (cats.indexOf(i.category) < 0) cats.push(i.category); });
        h += '<div class="dn-shi">' + cats.map(function (c) {
          return (cats.length > 1 ? '<div class="dn-sub">' + esc(c) + '</div>' : '') + its.filter(function (i) { return i.category === c; }).map(function (i) {
            return '<label class="dn-shr"><input type="checkbox" data-dnsh="i:' + esc(i.id) + '"' + (sel['i:' + i.id] ? ' checked' : '') + '>' + pic(photoOf(i), guessArt(i.name + ' ' + (i.category || '')), 32) + '<span class="sp"><b>' + esc(i.name) + '</b><small class="num">' + inr(i.rate) + ' ' + w('per') + ' ' + esc(i.unit) + ' · ' + num(itemLeft(d, i)) + ' ' + esc(i.units || i.unit) + ' ' + w('o_needed') + '</small></span></label>';
          }).join('');
        }).join('') + '</div>';
      }
      h += '</section>';
    });
    var hs = shareHash(m, d), url = hs ? appUrl(hs) : '', txt = shareText(m);
    h += '<section class="gc dn-shout"><div class="dn-row"><b class="sp">' + w('sh_link') + '</b><span class="sub" id="dn-shn">' + w('sh_n', { n: n }) + '</span></div>' +
      (url ? '<input class="dn-shurl" id="dn-shurl" readonly value="' + esc(url) + '" aria-label="' + esc(w('sh_link')) + '">' +
        '<div class="dn-shbtns"><a class="dn-btn" id="dn-shwa" href="https://wa.me/?text=' + encodeURIComponent(txt + ' ' + url) + '" target="_blank" rel="noopener">' + w('sh_wa') + '</a>' +
        (navigator.share ? '<button type="button" class="dn-btn o" data-act="dnshnative">' + IC.share + w('share') + '</button>' : '') + '<button type="button" class="dn-btn o" data-act="dnshcopy">' + w('sh_copy') + '</button></div>'
        : '<div class="notice warn">' + w('sh_need') + '</div>') + '</section>';
    setTimeout(function () { document.querySelectorAll('[data-part="1"]').forEach(function (x) { x.indeterminate = true; }); }, 0);
    return h + bbar(m) + '</div>';
  }
  function projCard(m, d, a) {
    var tg = target(d, a), x = raised(d, a);
    return '<button type="button" class="gc dn-proj" data-act="dngo" data-v="give-' + m.slug + '/' + a.id + '">' + (photoOf(a) ? '<img class="dn-hero" src="' + esc(photoOf(a)) + '" alt="">' : '<span class="dn-hero">' + heroArt(a.kind) + '</span>') +
      '<span class="dn-tag gold">' + (a.kind === 'area' ? (a.musalla_sqft ? w('by_area') : w('by_sqft')) : w('by_mat')) + '</span><b class="dn-pt">' + esc(a.title) + '</b>' + (a.details ? '<span class="sub">' + esc(a.details) + '</span>' : '') + progress(d, a) +
      '<span class="dn-row num"><b>' + short(x) + '</b><span class="sub sp">' + w('raised_of', { t: short(tg) }) + '</span><span class="sub">' + Math.round(pct(x, tg)) + '%</span></span><span class="dn-pill">' + (a.kind === 'area' ? w('choose_share') : w('pick_mat')) + IC.chev + '</span></button>';
  }
  function pickPage(m, d, code) {
    var aps = shareable(d), full = [], part = {}, order = [];
    code.split('.').forEach(function (t) {
      var k = t.charAt(0), id = t.slice(1); if (!id) return;
      if (k === 'a') { var a = findId(aps, id); if (a && full.indexOf(a) < 0) full.push(a); }
      else if (k === 'i') { var it = findId(d.items || [], id); if (!it) return; var ap = aps.filter(function (x) { return x.id === it.appeal_id; })[0]; if (!ap) return; if (!part[ap.id]) { part[ap.id] = []; order.push(ap); } if (part[ap.id].indexOf(it) < 0) part[ap.id].push(it); }
    });
    var h = top(w('pk_title'), 'give-' + m.slug) + '<div class="gm dn">';
    h += '<section class="dn-banner dn-pkb"><div class="dn-bn-t"><small>' + w('support') + '</small><h1>' + esc(L(m.name)) + '</h1><div class="dn-bn-s"><span>' + w('pk_sub') + '</span></div><div class="dn-bn-s">' + IC.shield + '<span>' + w('trust_line', { t: esc(d.info.trust_name) }) + '</span></div></div></section>';
    var proj = full.filter(function (a) { return a.kind !== 'simple'; }), needs = full.filter(function (a) { return a.kind === 'simple'; });
    if (!full.length && !order.length) h += '<section class="gc"><div class="empty">' + w('none') + '</div></section>';
    order.forEach(function (a) {
      h += '<section class="gc"><div class="dn-row"><h2 class="gt sp">' + esc(a.title) + '</h2><button type="button" class="dn-more" data-act="dngo" data-v="give-' + m.slug + '/' + a.id + '">' + w('pk_full') + IC.chev + '</button></div>' + progress(d, a) +
        '<div class="dn-grid" style="margin-top:12px">' + part[a.id].map(function (it) { return itemCard(m, d, a, it); }).join('') + '</div></section>';
    });
    if (proj.length) h += '<div class="dn-pgrid">' + proj.map(function (a) { return projCard(m, d, a); }).join('') + '</div>';
    if (needs.length) h += '<section class="gc dn-needs">' + needs.map(function (a) { return appealRow(m, d, a); }).join('') + '</section>';
    h += '<button type="button" class="dn-btn o" data-act="dngo" data-v="give-' + m.slug + '">' + w('pk_all') + '</button>';
    return h + bbar(m) + '</div>';
  }
  function shareTick(t) {
    var m = mOf(), d = m && dat(m.id); if (!d) return;
    var sel = shareSel(m, d).sel, k = t.getAttribute('data-dnsh'), id = k.slice(2);
    if (k.indexOf('a:') === 0) { sel[id] = t.checked; itemsOf(d, id).forEach(function (i) { if (itemLeft(d, i) > 0) sel['i:' + i.id] = t.checked; }); }
    else sel[k] = t.checked;
    A.render();
  }

  /* ----- basket, pay, receipt ----- */
  function basketPage(m, d) {
    var bl = basketFor(m.id), h = top(w('basket'), 'give-' + m.slug) + '<div class="gm dn">';
    if (!bl.length) return h + '<section class="gc dn-c">' + pic(null, 'hand', 64) + '<h2 class="gt">' + w('basket_empty') + '</h2><div class="sub">' + w('basket_empty_sub') + '</div><button type="button" class="dn-btn" data-act="dngo" data-v="give-' + m.slug + '">' + w('see_projects') + '</button></section></div>';
    var by = {}; bl.forEach(function (l) { (by[l.appeal] = by[l.appeal] || []).push(l); });
    Object.keys(by).forEach(function (aid) {
      var a = d.appeals.filter(function (x) { return x.id === aid; })[0]; if (!a) return;
      h += '<section class="gc"><div class="dn-row"><h2 class="gt sp">' + esc(a.title) + '</h2><b class="num">' + inr(by[aid].reduce(function (s, l) { return s + l.qty * l.rate; }, 0)) + '</b></div>' + by[aid].map(function (l) {
        return '<div class="dn-line">' + pic(l.photo, l.art, 44) + '<div class="sp"><b>' + esc(l.name) + '</b><div class="sub num">' + num(l.qty) + ' ' + esc(l.qty === 1 ? l.unit : l.units) + ' × ' + inr(l.rate) + '</div></div><div class="dn-le"><b class="num">' + inr(l.qty * l.rate) + '</b><span>' +
          '<button type="button" class="iconbtn" data-act="dnbq" data-k="' + esc(bKey(l)) + '" data-v="-1" aria-label="−">' + IC.minus + '</button><button type="button" class="iconbtn" data-act="dnbq" data-k="' + esc(bKey(l)) + '" data-v="1" aria-label="+">' + IC.plus + '</button><button type="button" class="iconbtn dn-x" data-act="dnbrm" data-k="' + esc(bKey(l)) + '" aria-label="' + esc(w('removed')) + '">' + IC.close + '</button></span></div></div>';
      }).join('') + '<button type="button" class="dn-more" data-act="dngo" data-v="give-' + m.slug + '/' + aid + '">' + IC.plus + w('more') + '</button></section>';
    });
    var tot = bTotal(m.id);
    h += donorFields({ name: DN.form.name, inName: DN.form.inName, anon: DN.form.anon });
    h += '<section class="gc"><div class="dn-row"><span class="sp">' + w('total') + '</span><b class="dn-money num">' + inr(tot) + '</b></div><div class="sub">' + (bl.length === 1 ? w('item1') : w('items', { n: bl.length })) + ' · ' + w('paid_to', { t: esc(d.info.trust_name) }) + '</div></section>';
    return h + '<button type="button" class="dn-btn dn-phone" data-act="dnbasketpay">' + IC.qr + w('donate_n', { n: inr(tot) }) + '</button></div>';
  }
  function readDonor() { var n = $('dn-name'), f = $('dn-for'), a = $('dn-anon'); if (n) { DN.form.name = n.value.trim(); ls('mf_don_name', DN.form.name); } if (f) DN.form.inName = f.value.trim(); if (a) DN.form.anon = a.checked; }
  function upiUrl(info, amt, note) { return 'upi://pay?pa=' + encodeURIComponent(info.upi_id) + '&pn=' + encodeURIComponent(info.trust_name) + '&am=' + (Math.round(amt * 100) / 100).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(String(note).slice(0, 60)); }
  function payPage(m, d) {
    var p = DN.paying; if (!p || p.mosque !== m.id) { setTimeout(function () { go('give-' + m.slug); }, 0); return loadingPage(m, w('pay')); }
    if (!p.q) { // ask the server what this costs before showing a QR: the donor pays before the donation is recorded
      p.q = { loading: true };
      D.quote(m.id, p.lines).then(function (r) {
        if (DN.paying !== p) return;
        if (r && !r.error && +r.total > 0) { p.total = +r.total; p.parts = splitParts(p.total); p.part = 0; p.utrs = []; p.q = { ok: true }; }
        else p.q = { error: (r && r.error) || w('err') };
        A.render();
      }, function (e) { if (DN.paying !== p) return; p.q = { error: (e && e.message) || w('err') }; A.render(); });
    }
    if (p.q.loading) return top(w('pay'), p.back) + '<div class="gm"><div class="mload" role="status" aria-label="' + esc(w('loading')) + '"><span class="moonld"></span></div></div>';
    if (p.q.error) return top(w('pay'), p.back) + '<div class="gm dn"><section class="gc dn-c dn-qerr">' + pic(null, 'hand', 64) + '<h2 class="gt">' + w('q_err_t') + '</h2><div class="notice err">' + esc(p.q.error) + '</div>' +
      '<button type="button" class="dn-btn" data-act="dngo" data-v="' + esc(p.back) + '">' + (p.basket ? w('back_basket') : w('back_edit')) + '</button></section></div>';
    var n = p.parts.length, i = p.part, amt = p.parts[i];
    var url = upiUrl(d.info, amt, 'Mosque Info ' + (d.info.code || '') + ' ' + (n > 1 ? (i + 1) + '/' + n + ' ' : '') + p.purpose);
    var h = top(w('pay'), p.back) + '<div class="gm dn"><div class="dn-paygrid"><div class="dn-paycol">';
    if (n > 1) h += '<section class="gc dn-split"><h2 class="gt">' + w('split_t', { n: n }) + '</h2><div class="sub">' + w('split_sub') + '</div><div class="dn-chips">' +
      p.parts.map(function (x, k) { return '<span class="dn-chip' + (k === i ? ' on' : '') + '">' + (k < i ? IC.check : '') + w('part_n', { i: k + 1, n: n }) + ' · ' + inr(x) + '</span>'; }).join('') + '</div></section>';
    h += '<section class="gc dn-c"><div class="sub">' + esc(w('donate_to', { m: L(m.name) })) + '</div>' + (n > 1 ? '<div class="dn-tag pend dn-part">' + w('part_n', { i: i + 1, n: n }) + '</div>' : '') +
      '<div class="dn-big-amt num">' + inr(amt) + '</div><div class="sub">' + (n > 1 ? w('part_of', { t: inr(p.total) }) + ' · ' : '') + esc(p.purpose) + '</div><div class="dn-qr" id="dn-qr" data-url="' + esc(url) + '"></div>' +
      '<b>' + esc(d.info.trust_name) + '</b><div class="sub">' + esc(d.info.upi_id) + (d.info.bank_name ? ' · ' + esc(d.info.bank_name) + (d.info.account_last4 ? ' ••' + esc(d.info.account_last4) : '') : '') + '</div><span class="dn-tag ok">' + IC.shield + w('checked') + '</span></section>';
    h += '<a class="dn-btn o dn-upiapp" href="' + esc(url) + '">' + w('upi_app') + '</a></div><div class="dn-paycol">';
    h += '<section class="gc"><h2 class="gt">' + w('how_pay') + '</h2><ol class="dn-ol"><li>' + w('how1') + '</li><li>' + w('how2') + '</li><li>' + w('how3') + '</li></ol></section>';
    h += '<section class="gc dn-form"><label for="dn-utr">' + w('utr') + '</label><input id="dn-utr" class="num" inputmode="numeric" maxlength="22" placeholder="' + esc(w('utr_ph')) + '"></section>';
    h += i < n - 1 ? '<button type="button" class="dn-btn" data-act="dnpart">' + IC.check + w('paid_part', { i: i + 1 }) + '</button>' : '<button type="button" class="dn-btn" data-act="dnpaid">' + IC.check + w('paid') + '</button>';
    return h + '</div></div></div>';
  }
  function drawQR() {
    var el = $('dn-qr'); if (!el || el.firstChild) return;
    A.loadQR().then(function () {
      try { var q = window.qrcode(0, 'M'); q.addData(el.getAttribute('data-url')); q.make(); var n = q.getModuleCount(), p = ''; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) p += 'M' + c + ' ' + r + 'h1v1h-1z'; el.innerHTML = '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="UPI QR"><path d="' + p + '" fill="#202124"/></svg>'; } catch (e) {}
    }, function () {});
  }
  function srcTag(s) { return '<span class="dn-tag ' + (s === 'app' ? 'ok' : s === 'kind' ? 'gold' : 'teal') + '">' + w('src_' + s) + '</span>'; }
  // ---- the receipt: pictures of what was given, a personal thank-you, and a PDF to download or share ----
  function lineArt(l) {
    if (l.kind === 'boq' || l.item) return guessArt((l.item || '') + ' ' + (l.label || ''));
    if (l.kind === 'area') return /place/i.test(l.label || '') ? 'carpet' : 'tiles';
    return guessArt(l.appeal || '');
  }
  function lineTitle(l) { return l.label || l.appeal || ''; }
  function listText(arr) { return arr.length < 2 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]; }
  function thanks(r) {
    var first = String(r.donor_name || '').trim().split(/\s+/)[0], ls2 = r.lines || [];
    var mats = ls2.filter(function (l) { return l.kind === 'boq' && l.item; }), area = ls2.filter(function (l) { return l.kind === 'area'; }), simple = ls2.filter(function (l) { return l.kind !== 'boq' && l.kind !== 'area'; });
    var apps = []; ls2.forEach(function (l) { if (l.appeal && apps.indexOf(l.appeal) < 0) apps.push(l.appeal); });
    var p = [];
    if (mats.length) p.push('Your ' + listText(mats.slice(0, 3).map(function (l) { return num(l.qty) + ' ' + (+l.qty === 1 ? (l.unit || '') : (l.units || l.unit || '')) + (/^(bag|bags|kg|tonne|tonnes|sqft|bucket|buckets|length|lengths|point|points)$/i.test(l.units || l.unit || '') ? ' of ' + String(l.item).toLowerCase() : ''); }).map(function (x) { return x.replace(/\s+/g, ' ').trim(); })) + (mats.length > 3 ? ' and more' : '') + ' will become part of ' + mats[0].appeal + '.');
    if (area.length) p.push('You have sponsored ' + listText(area.map(function (l) { return (l.label || num(l.sqft) + ' sqft').replace(/\s*\(.*\)$/, ''); })) + ' of ' + area[0].appeal + '. Every prayer offered there is sadaqah jariyah for you, in sha Allah.');
    if (simple.length) p.push('Your gift to ' + listText(simple.map(function (l) { return l.appeal; }).filter(function (x, i, a) { return a.indexOf(x) === i; })) + ' keeps ' + (r.mosque || 'the masjid') + ' serving everyone who comes to pray.');
    var build = mats.length || area.length;
    return {
      title: first ? w('thanks_t', { n: first }) : w('thanks_t0'),
      body: p.join(' '),
      inname: r.in_name_of ? 'May Allah accept it on behalf of ' + String(r.in_name_of).replace(/^my\s+/i, 'your ').replace(/^(his|her)\s+/i, 'your ') + ' and raise their rank.' : '',
      hadith: build ? 'The Prophet ﷺ said: whoever builds a masjid for Allah, Allah builds for him a house like it in Paradise. (Bukhari, Muslim)' : 'May Allah accept it from you and bless you and your family.'
    };
  }
  function receiptUrl(r) { return location.origin + location.pathname.replace(/[^/]*$/, '') + '#receipt-' + r.id; }
  function receiptPage() {
    var r = DN.rc, back = r && r.mosque_id && A.byId(r.mosque_id) ? 'give-' + A.byId(r.mosque_id).slug : (S.lastBase || 'map');
    var h = '<div class="mtop dn-top"><button type="button" class="iconbtn" data-act="dngo" data-v="' + esc(back) + '" aria-label="' + esc(A.t('c_close')) + '">' + IC.close + '</button><div class="dn-tt">' + w('receipt') + '</div><span></span></div><div class="gm dn dn-rpage">';
    if (!r || r.loading) return h + '<div class="mload"><span class="moonld"></span></div></div>';
    if (r.error || r.missing) return h + '<section class="gc"><div class="empty">' + (r.error || w('none')) + '</div></section></div>';
    var ok = r.status === 'confirmed', no = r.status === 'rejected', ty = thanks(r);
    h += '<article class="dn-rc">';
    h += '<header class="dn-rc-h' + (no ? ' no' : '') + '"><div><small>' + (ok || no ? w('receipt') : w('provisional')) + '</small><h2>' + esc(r.mosque || '') + '</h2><span>' + esc(r.area || '') + '</span></div>' +
      '<div class="dn-rc-no"><small>No.</small><b class="num">' + esc(r.receipt_no || '') + '</b><span>' + fdate(r.created_at) + '</span></div></header>';
    h += '<div class="dn-rc-st"><span class="dn-tag ' + (ok ? 'ok' : no ? 'red' : 'pend') + '">' + (ok ? IC.check : IC.info) + (ok ? w('r_ok') : no ? w('r_no') : w('r_wait')) + '</span><b class="num">' + inr(r.total) + '</b></div>';
    if (!no) h += '<section class="dn-ty"><span class="dn-ty-i">' + IC.heart + '</span><div><h3>' + esc(ty.title) + '</h3><p dir="auto">' + esc(ty.body) + '</p>' + (ty.inname ? '<p class="dn-ty-n" dir="auto">' + esc(ty.inname) + '</p>' : '') + '<p class="dn-ty-h">' + esc(ty.hadith) + '</p></div></section>';
    h += '<section class="dn-rc-items"><h3>' + w('your_gift') + '</h3>' + (r.lines || []).map(function (l) {
      return '<div class="dn-rc-it">' + pic(l.photo, lineArt(l), 64) + '<div class="sp"><b>' + esc(lineTitle(l)) + '</b><span>' + esc(l.appeal || '') + (l.rate && l.qty ? ' · ' + num(l.qty) + ' × ' + inr(l.rate) : '') + '</span></div><b class="num">' + inr(l.amount) + '</b></div>';
    }).join('') + '<div class="dn-rc-tot"><span>' + w('total') + '</span><b class="num">' + inr(r.total) + '</b></div></section>';
    h += '<dl class="dn-meta dn-rc-meta"><dt>' + w('r_donor') + '</dt><dd>' + esc(r.donor_name || (r.limited ? w('anonymous') : w('r_no_name'))) + '</dd>' + (r.in_name_of ? '<dt>' + w('r_inname') + '</dt><dd>' + esc(r.in_name_of) + '</dd>' : '') +
      '<dt>' + w('r_paidto') + '</dt><dd>' + esc(r.trust_name || '') + '</dd>' + (r.bank_name ? '<dt>' + w('r_acct') + '</dt><dd>' + esc(r.bank_name) + (r.account_last4 ? ' ••' + esc(r.account_last4) : '') + '</dd>' : '') +
      '<dt>' + w('r_by') + '</dt><dd>' + (r.source === 'app' ? 'UPI' + (r.utr ? ' · ' + esc(r.utr) + (r.utr_more ? ', ' + esc(r.utr_more.split(' ').join(', ')) : '') : '') : esc(w('src_' + r.source))) + '</dd>' + (r.reg_no ? '<dt>' + w('r_reg') + '</dt><dd>' + esc(r.reg_no) + '</dd>' : '') + '</dl>';
    h += '</article>';
    if (!ok && !no) h += '<div class="dn-trust">' + IC.info + '<div>' + w('r_note') + '</div></div>';
    h += '<div class="dn-rc-acts"><button type="button" class="dn-btn" data-act="dnpdf">' + IC.receipt + w('dl_pdf') + '</button>' +
      (navigator.canShare ? '<button type="button" class="dn-btn o" data-act="dnpdfshare">' + IC.share + w('share_pdf') + '</button>' : '') +
      '<a class="dn-btn o" href="https://wa.me/?text=' + encodeURIComponent(w('receipt') + ' ' + (r.receipt_no || '') + ': ' + inr(r.total) + ' · ' + (r.trust_name || r.mosque || '') + ' · ' + receiptUrl(r)) + '" target="_blank" rel="noopener">' + IC.share + 'WhatsApp</a></div>';
    return h + '</div>';
  }

  /* ----- PDF: the receipt is drawn on a canvas (so ₹, Urdu names and pictures come out exactly), then wrapped in a one-page PDF ----- */
  function loadImg(src) { return new Promise(function (res) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  function artImg(key) { var a = ART[key] || ART.build; return loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256"><rect width="64" height="64" fill="' + a[0] + '"/>' + a[1] + '</svg>')); }
  function rr(c, x, y, w2, h2, r2) { c.beginPath(); c.moveTo(x + r2, y); c.arcTo(x + w2, y, x + w2, y + h2, r2); c.arcTo(x + w2, y + h2, x, y + h2, r2); c.arcTo(x, y + h2, x, y, r2); c.arcTo(x, y, x + w2, y, r2); c.closePath(); }
  function wrap(c, text, maxW) { var words = String(text).split(/\s+/), lines = [], cur = ''; words.forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  async function receiptCanvas(r) {
    var FONT = '"Google Sans", Roboto, "Segoe UI", system-ui, sans-serif';
    try { await Promise.all(['400', '500', '700'].map(function (wt) { return document.fonts.load(wt + ' 20px "Google Sans"'); })); } catch (e) {}
    var ok = r.status === 'confirmed', no = r.status === 'rejected', ty = thanks(r), W2 = 1240, M = 72, IW = W2 - 2 * M;
    var imgs = await Promise.all((r.lines || []).map(function (l) { return (l.photo ? loadImg(l.photo) : Promise.resolve(null)).then(function (i) { return i || artImg(lineArt(l)); }); }));
    var qr = null; try { await A.loadQR(); var q = window.qrcode(0, 'M'); q.addData(receiptUrl(r)); q.make(); qr = q; } catch (e) {}
    var c = document.createElement('canvas').getContext('2d');
    // measure the thank-you text to size the page
    c.font = '400 26px ' + FONT; var tyL = no ? [] : wrap(c, ty.body, IW - 150), inL = ty.inname ? wrap(c, ty.inname, IW - 150) : [];
    c.font = 'italic 400 22px ' + FONT; var hdL = no ? [] : wrap(c, ty.hadith, IW - 150);
    var tyH = no ? 0 : 70 + (tyL.length + inL.length) * 38 + hdL.length * 32 + 56;
    var meta = [[w('r_donor'), r.donor_name || (r.limited ? w('anonymous') : w('r_no_name'))]].concat(r.in_name_of ? [[w('r_inname'), r.in_name_of]] : [], [[w('r_paidto'), r.trust_name || '']], r.bank_name ? [[w('r_acct'), r.bank_name + (r.account_last4 ? ' ••' + r.account_last4 : '')]] : [], [[w('r_by'), r.source === 'app' ? 'UPI' + (r.utr ? ' · ' + r.utr + (r.utr_more ? ', ' + r.utr_more.split(' ').join(', ') : '') : '') : w('src_' + r.source)]], r.reg_no ? [[w('r_reg'), r.reg_no]] : []);
    var H = 300 + 90 + tyH + 40 + 70 + (r.lines || []).length * 124 + 110 + meta.length * 46 + 60 + 260;
    var cv = c.canvas; cv.width = W2; cv.height = H; c = cv.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W2, H);
    // header band
    var g = c.createLinearGradient(0, 0, W2, 300); g.addColorStop(0, no ? '#a50e0e' : '#0d5f2c'); g.addColorStop(1, no ? '#d93025' : '#1e8e3e'); c.fillStyle = g; c.fillRect(0, 0, W2, 300);
    c.save(); c.beginPath(); c.rect(0, 0, W2, 300); c.clip();
    c.fillStyle = 'rgba(249,171,0,.28)'; c.beginPath(); c.arc(W2 - 70, 300, 210, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.arc(120, -40, 160, 0, Math.PI * 2); c.fill(); c.restore();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 22px ' + FONT; c.fillText((ok || no ? w('receipt') : w('provisional')).toUpperCase(), M, 92);
    c.fillStyle = '#fff'; c.font = '700 52px ' + FONT; c.fillText(r.mosque || '', M, 158, IW - 300);
    c.font = '400 26px ' + FONT; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(r.area || '', M, 200, IW - 300);
    c.textAlign = 'right'; c.font = '400 22px ' + FONT; c.fillText('No.', W2 - M, 92); c.fillStyle = '#fff'; c.font = '700 30px ' + FONT; c.fillText(r.receipt_no || '', W2 - M, 132);
    c.font = '400 22px ' + FONT; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(fdate(r.created_at), W2 - M, 168); c.textAlign = 'left';
    // status and total
    var y = 300 + 46, st = ok ? w('r_ok') : no ? w('r_no') : w('r_wait');
    c.font = '700 22px ' + FONT; var sw = c.measureText(st).width + 44; c.fillStyle = ok ? '#e6f4ea' : no ? '#fce8e6' : '#fef7e0'; rr(c, M, y - 30, sw, 46, 23); c.fill();
    c.fillStyle = ok ? '#137333' : no ? '#c5221f' : '#b06000'; c.fillText(st, M + 22, y + 1);
    c.textAlign = 'right'; c.fillStyle = '#202124'; c.font = '700 54px ' + FONT; c.fillText(inr(r.total), W2 - M, y + 14); c.textAlign = 'left';
    y += 64;
    // thank-you card
    if (!no) {
      c.fillStyle = '#f3faf5'; rr(c, M, y, IW, tyH, 24); c.fill(); c.strokeStyle = '#ceead6'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#ec407a'; c.beginPath(); var hx = M + 56, hy = y + 64; c.moveTo(hx, hy + 18); c.bezierCurveTo(hx - 40, hy - 8, hx - 20, hy - 34, hx, hy - 16); c.bezierCurveTo(hx + 20, hy - 34, hx + 40, hy - 8, hx, hy + 18); c.fill();
      var tx = M + 110, ty2 = y + 64; c.fillStyle = '#137333'; c.font = '700 34px ' + FONT; c.fillText(ty.title, tx, ty2);
      c.fillStyle = '#202124'; c.font = '400 26px ' + FONT; ty2 += 48; tyL.concat(inL).forEach(function (ln) { c.fillText(ln, tx, ty2); ty2 += 38; });
      c.fillStyle = '#5f6368'; c.font = 'italic 400 22px ' + FONT; ty2 += 8; hdL.forEach(function (ln) { c.fillText(ln, tx, ty2); ty2 += 32; });
      y += tyH + 40;
    }
    // items
    c.fillStyle = '#5f6368'; c.font = '700 22px ' + FONT; c.fillText(w('your_gift').toUpperCase(), M, y + 20); y += 46;
    (r.lines || []).forEach(function (l, i) {
      var im = imgs[i]; c.save(); rr(c, M, y, 96, 96, 18); c.clip(); c.fillStyle = '#f1f3f4'; c.fillRect(M, y, 96, 96);
      if (im) { var s2 = Math.max(96 / im.width, 96 / im.height), dw = im.width * s2, dh = im.height * s2; c.drawImage(im, M + (96 - dw) / 2, y + (96 - dh) / 2, dw, dh); } c.restore();
      c.fillStyle = '#202124'; c.font = '500 28px ' + FONT; c.fillText(lineTitle(l), M + 124, y + 42, IW - 124 - 230);
      c.fillStyle = '#5f6368'; c.font = '400 22px ' + FONT; c.fillText((l.appeal || '') + (l.rate && l.qty ? '  ·  ' + num(l.qty) + ' × ' + inr(l.rate) : ''), M + 124, y + 78, IW - 124 - 230);
      c.textAlign = 'right'; c.fillStyle = '#202124'; c.font = '700 30px ' + FONT; c.fillText(inr(l.amount), W2 - M, y + 58); c.textAlign = 'left';
      y += 108; c.strokeStyle = '#e8eaed'; c.lineWidth = 2; c.beginPath(); c.moveTo(M, y); c.lineTo(W2 - M, y); c.stroke(); y += 16;
    });
    c.fillStyle = '#202124'; c.font = '500 30px ' + FONT; c.fillText(w('total'), M, y + 46); c.textAlign = 'right'; c.font = '700 44px ' + FONT; c.fillText(inr(r.total), W2 - M, y + 50); c.textAlign = 'left';
    y += 90; c.setLineDash([8, 8]); c.strokeStyle = '#dadce0'; c.beginPath(); c.moveTo(M, y); c.lineTo(W2 - M, y); c.stroke(); c.setLineDash([]); y += 36;
    meta.forEach(function (kv) { c.fillStyle = '#5f6368'; c.font = '400 24px ' + FONT; c.fillText(kv[0], M, y + 20); c.textAlign = 'right'; c.fillStyle = '#202124'; c.font = '500 24px ' + FONT; c.fillText(String(kv[1]), W2 - M, y + 20, IW - 300); c.textAlign = 'left'; y += 46; });
    // footer: verification QR
    y += 30; c.fillStyle = '#f8f9fa'; rr(c, M, y, IW, 200, 24); c.fill();
    if (qr) { var n = qr.getModuleCount(), cell = Math.floor(160 / n), ox = M + 20, oy = y + 20 + (160 - n * cell) / 2; c.fillStyle = '#fff'; c.fillRect(M + 16, y + 16, 168, 168); c.fillStyle = '#202124'; for (var rw = 0; rw < n; rw++) for (var cl = 0; cl < n; cl++) if (qr.isDark(rw, cl)) c.fillRect(ox + cl * cell, oy + rw * cell, cell, cell); }
    c.fillStyle = '#202124'; c.font = '500 26px ' + FONT; c.fillText(w('verify'), M + 216, y + 78, IW - 240);
    c.fillStyle = '#5f6368'; c.font = '400 20px ' + FONT; c.fillText(receiptUrl(r).replace(/^https?:\/\//, ''), M + 216, y + 116, IW - 240);
    c.fillStyle = '#137333'; c.font = '700 22px ' + FONT; c.fillText('Mosque Info', M + 216, y + 156);
    return cv;
  }
  function pdfBlob(cv) { // a one-page PDF holding the receipt picture
    var jpg = atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), pw = 595.28, ph = Math.round(pw * cv.height / cv.width * 100) / 100;
    var content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
    var objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
      null, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'];
    var out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', offs = [];
    objs.forEach(function (o, i) {
      offs.push(out.length);
      if (i === 3) out += '4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + cv.width + ' /Height ' + cv.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n' + jpg + '\nendstream\nendobj\n';
      else out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n';
    });
    var xref = out.length; out += 'xref\n0 6\n0000000000 65535 f \n' + offs.map(function (o) { return String(o).padStart(10, '0') + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(out.length); for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
  async function makePdf(share, b) {
    var r = DN.rc; if (!r || !r.id) return; if (b) b.disabled = true; toast(w('making_pdf'));
    try {
      var blob = pdfBlob(await receiptCanvas(r)), name = 'Receipt-' + String(r.receipt_no || r.id).replace(/[^A-Za-z0-9-]/g, '') + '.pdf';
      if (share && navigator.canShare) { var f = new File([blob], name, { type: 'application/pdf' }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: w('receipt') }); return; } }
      var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
    } catch (e) { if (!e || e.name !== 'AbortError') toast(errMsg(e)); }
    finally { if (b) b.disabled = false; }
  }
  window.MF_DON_PDF = function () { return DN.rc ? receiptCanvas(DN.rc).then(pdfBlob) : null; }; // used by tests
  function receivedPage(m, d) {
    var h = top(w('received'), 'give-' + m.slug) + '<div class="gm dn">';
    h += '<section class="gc"><div class="dn-legend"><span><i class="s"></i>' + w('on_app') + '</span><span><i class="o"></i>' + w('offline') + '</span><span><i class="p"></i>' + w('waiting') + '</span></div>' +
      d.appeals.map(function (a) { var x = tA(d, a.id), tg = target(d, a); return '<div class="dn-rrow"><div class="dn-row"><b class="sp">' + esc(a.title) + '</b><b class="num">' + short(raised(d, a)) + '</b></div>' + (tg ? progress(d, a) : '') + '<div class="sub num">' + w('on_app') + ' ' + inr(x.app) + ' · ' + w('offline').split(',')[0] + ' ' + inr(x.off) + (+x.pend ? ' · <span class="dn-w">' + inr(x.pend) + ' ' + w('waiting').toLowerCase() + '</span>' : '') + (tg ? ' · ' + w('target') + ' ' + short(tg) : '') + '</div></div>'; }).join('') + '</section>';
    h += '<div class="dn-sec">' + w('latest') + '</div><section class="gc">' + (d.feed.length ? d.feed.map(function (f) {
      var nm = f.name || w('anonymous'), a = d.appeals.filter(function (x) { return x.id === f.appeal_id; })[0];
      return '<div class="dn-feed"><span class="dn-av' + (f.name ? '' : ' anon') + '">' + (f.name ? esc(nm.split(/\s+/).map(function (p) { return p[0]; }).join('').slice(0, 2).toUpperCase()) : IC.user) + '</span><div class="sp"><b>' + esc(nm) + '</b><div class="sub">' + esc([a ? a.title : '', f.what, f.in_name_of ? w('r_inname').toLowerCase() + ' ' + f.in_name_of : ''].filter(Boolean).join(' · ')) + '</div><div>' + srcTag(f.source) + (f.status === 'pending' ? ' <span class="dn-tag pend">' + w('waiting') + '</span>' : '') + '</div></div><div class="dn-fr"><b class="num">' + inr(f.total) + '</b><div class="sub">' + ago(f.created_at) + '</div></div></div>';
    }).join('') : '<div class="empty">' + w('nothing_yet') + '</div>') + '</section>';
    if (d.updates.length) h += '<div class="dn-sec">' + w('updates') + '</div><section class="gc">' + d.updates.map(function (u) { return '<div class="dn-upd"><div class="sub">' + ago(u.created_at) + ' · ' + w('from_c') + '</div><div dir="auto">' + esc(u.body) + '</div></div>'; }).join('') + '</section>';
    return h + '</div>';
  }

  /* =============================== masjid page blocks =============================== */
  function mosqueStrip(m) { // in the header card
    if (!isOn(m.id)) return '';
    return '<button type="button" class="dn-strip" data-act="dngo" data-v="give-' + m.slug + '">' + IC.heart + '<span class="sp"><b>' + w('donate') + '</b><small>' + w('support') + '</small></span>' + IC.chev + '</button>';
  }
  function mosqueCard(m) {
    if (!isOn(m.id)) return '';
    var d = dat(m.id); if (!d) { loadData(m.id); return ''; }
    if (d.loading || d.error || !d.info) return '';
    var list = d.appeals.filter(function (a) { return a.status === 'live'; }).slice(0, 3); if (!list.length) return '';
    var build = d.appeals.filter(function (a) { return a.kind !== 'simple'; }).reduce(function (s, a) { return s + raised(d, a); }, 0);
    return '<section class="gc" id="g-donate"><div class="dn-row"><div class="sp"><h2 class="gt">' + w('support') + '</h2>' + (build ? '<div class="sub">' + w('raised_build', { n: short(build) }) + '</div>' : '') + '</div><button type="button" class="dn-pill" data-act="dngo" data-v="give-' + m.slug + '">' + w('see_all') + '</button></div>' +
      list.map(function (a) { return appealRow(m, d, a); }).join('') + '<button type="button" class="dn-btn" data-act="dngo" data-v="give-' + m.slug + '">' + IC.heart + w('donate') + '</button></section>';
  }

  /* =============================== committee: Donations tab =============================== */
  async function loadAdm(mid) { DN.adm = { mid: mid, loading: true }; A.render(); try { DN.adm = Object.assign(await D.adminLoad(mid), { mid: mid }); } catch (e) { DN.adm = { mid: mid, error: errMsg(e) }; } A.render(); }
  function adminCount(mid) { var a = DN.adm; return a && a.mid === mid && a.donations ? a.donations.filter(function (x) { return x.status === 'pending'; }).length : 0; }
  function settingsForm(s, label) {
    s = s || {};
    function inp(id, lab, val, extra) { return '<label for="ds-' + id + '">' + lab + '</label><input id="ds-' + id + '" name="' + id + '" value="' + esc(val || '') + '" ' + (extra || '') + '>'; }
    return '<form class="gc dn-form" data-dnform="settings">' + inp('trust_name', w('f_trust'), s.trust_name, 'required minlength="3" maxlength="120"') + inp('upi_id', w('f_upi'), s.upi_id, 'required maxlength="100" placeholder="trustname@okaxis" autocapitalize="off"') +
      '<div class="dn-two"><div>' + inp('bank_name', w('f_bank'), s.bank_name, 'maxlength="80"') + '</div><div>' + inp('account_last4', w('f_last4'), s.account_last4, 'inputmode="numeric" pattern="[0-9]{4}" maxlength="4"') + '</div></div>' +
      inp('reg_no', w('f_reg'), s.reg_no, 'maxlength="80"') + '<div class="dn-two"><div>' + inp('contact_name', w('f_cname'), s.contact_name, 'maxlength="80"') + '</div><div>' + inp('contact_phone', w('f_cphone'), s.contact_phone, 'inputmode="tel" maxlength="20"') + '</div></div>' +
      '<label for="ds-note">' + w('f_note') + '</label><textarea id="ds-note" name="note" rows="2" maxlength="500">' + esc(s.note || '') + '</textarea>' +
      (s.status === 'on' ? '' : '<label class="dn-chk"><input type="checkbox" name="undertake" required' + (s.trust_name ? ' checked' : '') + '> ' + w('f_undertake') + '</label>') +
      '<button class="dn-btn">' + esc(label) + '</button></form>';
  }
  function adminTab(m) {
    var a = DN.adm;
    if (!a || a.mid !== m.id) { loadAdm(m.id); return '<div class="mload"><span class="moonld"></span></div>'; }
    if (a.loading) return '<div class="mload"><span class="moonld"></span></div>';
    if (a.error) return '<div class="sec"><div class="notice err">' + a.error + '</div></div>';
    var s = a.settings, h = '<div class="gm dn dn-adm">';
    if (!s) return h + '<section class="gc dn-c">' + pic(null, 'hand', 64) + '<h2 class="gt">' + w('c_off') + '</h2><div class="sub">' + w('c_intro') + '</div></section><div class="dn-sec">' + (S.super ? w('sa_save_on') : w('c_ask')) + '</div><div class="sub dn-pad">' + (S.super ? w('sa_you') : w('c_ask_sub')) + '</div>' + settingsForm(null, S.super ? w('sa_save_on') : w('send_req')) + '</div>';
    if (s.status !== 'on') {
      var st = s.status === 'requested' ? ['pend', w('st_requested'), w('st_requested_sub')] : s.status === 'rejected' ? ['red', w('st_rejected'), s.admin_note || ''] : ['red', w('st_off'), s.admin_note || ''];
      return h + '<section class="gc"><span class="dn-tag ' + st[0] + '">' + st[1] + '</span>' + (st[2] ? '<p class="dn-p" dir="auto">' + esc(st[2]) + '</p>' : '') + '</section>' + (S.super ? '<div class="sub dn-pad">' + w('sa_you') + '</div>' : '') + settingsForm(s, S.super ? w('sa_save_on') : s.status === 'requested' ? w('a_save') : w('resend')) + '</div>';
    }
    var pend = a.donations.filter(function (x) { return x.status === 'pending'; });
    h += '<section class="gc"><div class="dn-row"><span class="dn-tag ' + (s.paused ? 'pend' : 'ok') + '">' + (s.paused ? w('st_paused') : w('st_on')) + '</span><span class="sp"></span><button type="button" class="dn-pill' + (s.paused ? '' : ' o') + '" data-act="dnpause" data-v="' + (s.paused ? '0' : '1') + '">' + (s.paused ? w('resume') : w('pause')) + '</button></div>' +
      '<div class="dn-stat num"><span><b>' + short(a.appeals.reduce(function (t, x) { var q = (a.totals.appeals || {})[x.id] || {}; return t + (+q.app || 0) + (+q.off || 0); }, 0)) + '</b>' + w('this_year') + '</span><span><b class="' + (pend.length ? 'dn-w' : '') + '">' + pend.length + '</b>' + w('d_check') + '</span><span><b>' + a.appeals.filter(function (x) { return x.status === 'live'; }).length + '</b>' + w('a_live') + '</span></div>' +
      (s.pending ? '<div class="dn-trust warn">' + IC.info + '<div>' + w('pend_change') + '</div></div>' : '') + '<button type="button" class="dn-li" data-act="dngo" data-v="give-' + m.slug + '">' + IC.heart + '<span class="sp">' + esc(w('donate_to', { m: L(m.name) })) + '</span>' + IC.chev + '</button></section>';
    h += '<div class="dn-tabs">' + [['check', w('d_check'), pend.length], ['offline', w('d_offline')], ['appeals', w('d_appeals')], ['updates', w('d_updates')], ['settings', w('d_settings')]].map(function (x) { return '<button type="button" class="dn-chip' + (DN.dtab === x[0] ? ' on' : '') + '" data-act="dndtab" data-v="' + x[0] + '">' + x[1] + (x[2] ? ' <span class="dn-n">' + x[2] + '</span>' : '') + '</button>'; }).join('') + '</div>';
    if (DN.edit) h += appealEditor(m, a);
    else if (DN.dtab === 'check') h += checkTab(a, pend);
    else if (DN.dtab === 'offline') h += offlineTab(m, a);
    else if (DN.dtab === 'appeals') h += appealsTab(m, a);
    else if (DN.dtab === 'updates') h += updatesTab(a);
    else h += settingsForm(s, w('s_change'));
    return h + '</div>';
  }
  function lineText(x) { return (x.lines || []).map(function (l) { return l.label; }).filter(Boolean).join(', '); }
  function apTitle(a, id) { var x = a.appeals.filter(function (p) { return p.id === id; })[0]; return x ? x.title : ''; }
  function checkTab(a, pend) {
    var h = '<section class="gc"><div class="sub">' + w('chk_intro') + '</div>' + (pend.length ? pend.map(function (x) {
      return '<div class="dn-chk-row"><div class="dn-row"><div class="sp"><b>' + esc(x.donor_name || w('anonymous')) + '</b><div class="sub num">' + esc(x.receipt_no || '') + ' · ' + (x.utr ? 'UTR ' + esc(x.utr) + (x.utr_more ? ', ' + esc(x.utr_more.split(' ').join(', ')) : '') : w('no_utr')) + ' · ' + ago(x.created_at) + '</div><div class="sub">' + esc([apTitle(a, x.lines[0] && x.lines[0].appeal_id), lineText(x)].filter(Boolean).join(' · ')) + '</div></div><b class="num">' + inr(x.total) + '</b></div>' +
        '<div class="dn-row"><button type="button" class="dn-pill" data-act="dndecide" data-id="' + x.id + '" data-v="confirmed">' + IC.check + w('got') + '</button><button type="button" class="dn-pill o" data-act="dndecide" data-id="' + x.id + '" data-v="rejected">' + w('notgot') + '</button></div></div>';
    }).join('') : '<div class="empty">' + w('chk_none') + '</div>') + '</section>';
    var done = a.donations.filter(function (x) { return x.status !== 'pending'; }).slice(0, 30);
    if (done.length) h += '<div class="dn-sec">' + w('recent') + '</div><section class="gc">' + done.map(function (x) {
      var cancelled = x.status === 'rejected', row = '<div class="dn-feed' + (cancelled ? ' dn-off' : '') + '"><div class="sp"><b>' + esc(x.donor_name || w('anonymous')) + '</b><div class="sub">' + esc([apTitle(a, x.lines[0] && x.lines[0].appeal_id), lineText(x), x.in_name_of ? w('r_inname').toLowerCase() + ' ' + x.in_name_of : ''].filter(Boolean).join(' · ')) + '</div><div>' + srcTag(x.source) + (cancelled ? ' <span class="dn-tag red">' + (x.source === 'app' ? w('r_no') : w('e_cancelled')) + '</span>' : '') + '</div>' +
        '<div class="dn-eacts">' + (S.super ? '<button type="button" class="dn-pill o" data-act="dnedon" data-v="' + x.id + '">' + w('e_edit') + '</button>' : '') +
        (cancelled ? '<button type="button" class="dn-pill o" data-act="dndecide" data-id="' + x.id + '" data-v="confirmed">' + w('e_restore') + '</button>' : '<button type="button" class="dn-pill o red" data-act="dndecide" data-id="' + x.id + '" data-v="rejected">' + w('e_cancel') + '</button>') + '</div></div>' +
        '<div class="dn-fr"><b class="num">' + inr(x.total) + '</b><div class="sub">' + ago(x.created_at) + '</div><div class="sub num">' + esc(x.receipt_no || '') + '</div></div></div>';
      if (DN.dedit === x.id) row += '<form class="dn-form dn-eform" data-dnform="dedit" data-id="' + x.id + '"><label for="de-dn">' + w('o_who') + '</label><input id="de-dn" name="donor_name" maxlength="80" value="' + esc(x.donor_name || '') + '">' +
        '<label for="de-in">' + w('r_inname') + '</label><input id="de-in" name="in_name_of" maxlength="120" value="' + esc(x.in_name_of || '') + '">' + (x.source === 'app' ? '<label for="de-utr">' + w('e_utr') + '</label><input id="de-utr" name="utr" maxlength="22" value="' + esc(x.utr || '') + '">' : '') +
        '<label class="dn-chk"><input type="checkbox" name="show_name"' + (x.show_name !== false ? ' checked' : '') + '> ' + w('e_show') + '</label><div class="sub">' + w('e_amt_hint') + '</div><div class="dn-row"><button class="dn-btn">' + w('e_save') + '</button><button type="button" class="dn-btn o" data-act="dnedon" data-v="">' + w('a_cancel') + '</button></div></form>';
      return row;
    }).join('') + '</section>';
    return h;
  }
  function offlineTab(m, a) {
    var o = DN.off = DN.off || { kind: 'money', mode: 'cash', qty: '', amt: '', who: '', show: true };
    var live = a.appeals.filter(function (x) { return x.status !== 'hidden'; }); if (!o.ap || !live.some(function (x) { return x.id === o.ap; })) o.ap = (live[0] || {}).id;
    var ap = live.filter(function (x) { return x.id === o.ap; })[0]; if (!ap) return '<section class="gc"><div class="empty">' + w('none') + '</div></section>';
    var its = a.items.filter(function (i) { return i.appeal_id === ap.id; }), isB = ap.kind === 'boq' && its.length;
    if (!isB) o.kind = 'money'; if (o.kind === 'kind' && !its.some(function (i) { return i.id === o.item; })) o.item = its[0] && its[0].id;
    var it = its.filter(function (i) { return i.id === o.item; })[0];
    var modes = o.kind === 'kind' ? [['kind', w('o_given')], ['cash', w('o_cash')], ['bank', w('o_bankt')]] : [['cash', w('o_cash')], ['cheque', w('o_cheque')], ['bank', w('o_bankt')]];
    if (!modes.some(function (x) { return x[0] === o.mode; })) o.mode = modes[0][0];
    return '<form class="gc dn-form" data-dnform="offline"><label for="do-ap">' + w('o_for') + '</label><select id="do-ap" data-dnoff="ap">' + live.map(function (x) { return '<option value="' + x.id + '"' + (x.id === ap.id ? ' selected' : '') + '>' + esc(x.title) + '</option>'; }).join('') + '</select>' +
      (isB ? '<div class="dn-seg"><button type="button" class="' + (o.kind === 'kind' ? 'on' : '') + '" data-act="dnokind" data-v="kind">' + w('o_kind_m') + '<small>' + w('o_kind_m_sub') + '</small></button><button type="button" class="' + (o.kind === 'money' ? 'on' : '') + '" data-act="dnokind" data-v="money">' + w('o_kind_money') + '<small>' + w('o_kind_money_sub') + '</small></button></div>' : '') +
      (o.kind === 'kind' && it ? '<label for="do-item">' + w('o_item') + '</label><select id="do-item" data-dnoff="item">' + its.map(function (i) { var t = (a.totals.items || {})[i.id] || {}, l = Math.max(0, i.qty_needed - (+t.given || 0) - (+t.pend || 0)); return '<option value="' + i.id + '"' + (i.id === it.id ? ' selected' : '') + '>' + esc(i.name) + ' · ' + num(l) + ' ' + esc(i.units || i.unit) + ' ' + w('o_needed') + '</option>'; }).join('') + '</select>' +
        '<label for="do-qty">' + w('o_qty') + ' (' + esc(it.units || it.unit) + ')</label><input id="do-qty" class="num" inputmode="decimal" required value="' + esc(o.qty) + '" data-dnoff="qty"><div class="sub num" id="do-val">' + w('o_value', { r: inr(it.rate) + ' ' + w('per') + ' ' + esc(it.unit), v: inr((+o.qty || 0) * it.rate) }) + '</div>'
        : '<label for="do-amt">' + w('amount') + ' (₹)' + (ap.kind === 'area' ? ' · ' + inr(ap.rate_sqft) + ' ' + w('per') + ' ' + w('sqft') : '') + '</label><input id="do-amt" class="num" inputmode="numeric" required value="' + esc(o.amt) + '" data-dnoff="amt">') +
      '<label>' + w('o_how') + '</label><div class="dn-chips">' + modes.map(function (x) { return '<button type="button" class="dn-chip' + (o.mode === x[0] ? ' on' : '') + '" data-act="dnomode" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<label for="do-who">' + w('o_who') + '</label><input id="do-who" maxlength="80" value="' + esc(o.who) + '" placeholder="' + esc(w('o_who_ph')) + '" data-dnoff="who"><label class="dn-chk"><input type="checkbox" id="do-show"' + (o.show ? ' checked' : '') + ' data-dnoff="show"> ' + w('o_show') + '</label>' +
      '<button class="dn-btn">' + IC.check + w('o_save') + '</button></form>';
  }
  function statusTag(x) { var k = { pending: ['pend', w('a_pending')], live: ['ok', w('a_live')], hidden: ['red', w('a_hidden')], closed: ['', w('a_closed')] }[x.status] || ['', x.status]; return '<span class="dn-tag ' + k[0] + '">' + k[1] + '</span>'; }
  function appealsTab(m, a) {
    return '<section class="gc">' + a.appeals.map(function (x) {
      var q = (a.totals.appeals || {})[x.id] || {}, tg = x.kind === 'area' ? x.area_sqft * x.rate_sqft : x.kind === 'boq' ? a.items.filter(function (i) { return i.appeal_id === x.id; }).reduce(function (s, i) { return s + i.qty_needed * i.rate; }, 0) : +x.target;
      return '<div class="dn-arow"><div class="dn-row">' + pic(photoOf(x), x.kind === 'simple' ? guessArt(x.title) : 'build', 44) + '<div class="sp"><b>' + esc(x.title) + '</b><div class="sub num">' + { simple: w('k_simple'), area: w('k_area'), boq: w('k_boq') }[x.kind] + ' · ' + short((+q.app || 0) + (+q.off || 0)) + (tg ? ' ' + w('of') + ' ' + short(tg) : '') + '</div><div>' + statusTag(x) + '</div>' + (x.admin_note ? '<div class="sub" dir="auto">' + esc(x.admin_note) + '</div>' : '') + '</div></div>' +
        '<div class="dn-row"><button type="button" class="dn-pill o" data-act="dnedit" data-v="' + x.id + '">' + w('a_edit') + '</button>' + (x.status === 'live' ? '<button type="button" class="dn-pill o" data-act="dnastat" data-id="' + x.id + '" data-v="closed">' + w('a_close') + '</button>' : x.status === 'closed' ? '<button type="button" class="dn-pill o" data-act="dnastat" data-id="' + x.id + '" data-v="live">' + w('a_reopen') + '</button>' : '') +
        (!(+q.app || +q.off || +q.pend) ? '<button type="button" class="dn-pill o red" data-act="dnadel" data-v="' + x.id + '">' + w('a_del') + '</button>' : '') + '</div></div>';
    }).join('') + '</section><button type="button" class="dn-btn" data-act="dnedit" data-v="new">' + IC.plus + w('a_new') + '</button>';
  }
  function updatesTab(a) {
    return '<form class="gc dn-form" data-dnform="update"><label for="du-body">' + w('u_new') + '</label><textarea id="du-body" rows="3" maxlength="600" required placeholder="' + esc(w('u_ph')) + '"></textarea><button class="dn-btn">' + w('u_post') + '</button></form>' +
      (a.updates.length ? '<section class="gc">' + a.updates.map(function (u) { return '<div class="dn-upd"><div class="dn-row"><span class="sub sp">' + ago(u.created_at) + '</span><button type="button" class="iconbtn dn-x" data-act="dnudel" data-v="' + u.id + '" aria-label="' + esc(w('a_del')) + '">' + IC.close + '</button></div><div dir="auto">' + esc(u.body) + '</div></div>'; }).join('') + '</section>' : '');
  }
  // the appeal editor (a full page inside the tab)
  function appealEditor(m, a) {
    var e = DN.edit, isNew = !e.id;
    var h = '<form class="gc dn-form" data-dnform="appeal">';
    if (isNew) h += '<h2 class="gt">' + w('a_kind') + '</h2>' + [['simple', w('k_simple'), w('k_simple_sub'), 'hand'], ['area', w('k_area'), w('k_area_sub'), 'build'], ['boq', w('k_boq'), w('k_boq_sub'), 'bricks']].map(function (k) { return '<button type="button" class="dn-tile' + (e.kind === k[0] ? ' on' : '') + '" data-act="dnekind" data-v="' + k[0] + '">' + pic(null, k[3], 40) + '<span class="sp"><b>' + k[1] + '</b><small>' + k[2] + '</small></span></button>'; }).join('');
    else h += '<h2 class="gt">' + esc(e.title || '') + '</h2>' + statusTag(e) + (!S.super && e.approved && e.status !== 'hidden' ? '<div class="dn-trust warn">' + IC.info + '<div>' + w('a_review') + '</div></div>' : '');
    h += '<label for="de-title">' + w('a_title') + '</label><input id="de-title" required minlength="3" maxlength="120" value="' + esc(e.title || '') + '" data-dne="title">' +
      '<label for="de-details">' + w('a_details') + '</label><textarea id="de-details" rows="2" maxlength="600" data-dne="details">' + esc(e.details || '') + '</textarea>';
    if (e.kind === 'simple') h += '<label for="de-target">' + w('a_target') + '</label><input id="de-target" class="num" inputmode="numeric" value="' + esc(e.target || '') + '" data-dne="target">';
    if (e.kind === 'area') h += '<div class="dn-two"><div><label for="de-area">' + w('a_area') + '</label><input id="de-area" class="num" inputmode="decimal" required value="' + esc(e.area_sqft || '') + '" data-dne="area_sqft"></div><div><label for="de-rate">' + w('a_rate') + '</label><input id="de-rate" class="num" inputmode="decimal" required value="' + esc(e.rate_sqft || '') + '" data-dne="rate_sqft"></div></div>' +
      '<label for="de-mus">' + w('a_mus') + '</label><input id="de-mus" class="num" inputmode="decimal" value="' + esc(e.musalla_sqft || '') + '" data-dne="musalla_sqft">' + (e.area_sqft && e.rate_sqft ? '<div class="sub num">' + w('total') + ': ' + inr(e.area_sqft * e.rate_sqft) + (e.musalla_sqft ? ' · ' + num(Math.floor(e.area_sqft / e.musalla_sqft)) + ' ' + w('places') + ' × ' + inr(e.musalla_sqft * e.rate_sqft) : '') + '</div>' : '');
    h += '<label>' + w('a_photo') + '</label><div class="dn-row">' + pic(e.photo, e.kind === 'simple' ? guessArt(e.title) : 'build', 64) + '<label class="dn-pill o dn-file">' + IC.camera + (e.photo ? w('a_photo_change') : w('a_photo_add')) + '<input type="file" accept="image/*" data-dnphoto="appeal"></label></div>';
    if (e.kind === 'boq') {
      h += '<h2 class="gt" style="margin-top:12px">' + w('a_items') + '</h2><div class="dn-boqw"><table class="dn-boq"><thead><tr><th>' + w('col_cat') + '</th><th>' + w('col_sub') + '</th><th>' + w('col_item') + '</th><th>' + w('col_spec') + '</th><th>' + w('col_unit') + '</th><th>' + w('col_rate') + '</th><th>' + w('col_qty') + '</th><th>' + w('col_photo') + '</th><th></th></tr></thead><tbody>' +
        e.rows.map(function (r, i) {
          function c(k, ex) { return '<td><input data-dnrow="' + i + '" data-k="' + k + '" value="' + esc(r[k] == null ? '' : r[k]) + '" ' + (ex || '') + ' aria-label="' + esc(w('col_' + ({ category: 'cat', subcat: 'sub', name: 'item', spec: 'spec', unit: 'unit', rate: 'rate', qty_needed: 'qty' }[k]))) + '"></td>'; }
          return '<tr>' + c('category', 'required maxlength="60"') + c('subcat', 'maxlength="60"') + c('name', 'required maxlength="80"') + c('spec', 'maxlength="120"') + c('unit', 'required maxlength="20" class="sm"') + c('rate', 'required inputmode="decimal" class="sm num"') + c('qty_needed', 'required inputmode="decimal" class="sm num"') +
            '<td><label class="dn-rp">' + pic(r.photo, guessArt(r.name), 30) + '<input type="file" accept="image/*" data-dnphoto="' + i + '"></label></td><td><button type="button" class="iconbtn dn-x" data-act="dnrowdel" data-v="' + i + '" aria-label="' + esc(w('a_del')) + '">' + IC.close + '</button></td></tr>';
        }).join('') + '</tbody></table></div><div class="dn-row"><button type="button" class="dn-pill o" data-act="dnrowadd">' + IC.plus + w('a_add_row') + '</button></div>' +
        '<details class="dn-paste"><summary>' + w('a_paste') + '</summary><div class="sub">' + w('a_paste_sub') + '</div><textarea id="de-paste" rows="4"></textarea><button type="button" class="dn-pill" data-act="dnpaste">' + w('a_paste_btn') + '</button></details>' +
        (e.rows.length ? '<div class="sub num">' + w('total') + ': ' + inr(e.rows.reduce(function (s, r) { return s + (+r.rate || 0) * (+r.qty_needed || 0); }, 0)) + '</div>' : '');
    }
    h += '<div class="dn-row"><button class="dn-btn">' + (isNew ? w('a_send') : w('a_save')) + '</button><button type="button" class="dn-btn o" data-act="dnecancel">' + w('a_cancel') + '</button></div></form>';
    return h;
  }
  function startEdit(id) {
    var a = DN.adm;
    if (id === 'new') { DN.edit = { kind: 'simple', rows: [], removed: [] }; return; }
    var x = a.appeals.filter(function (p) { return p.id === id; })[0];
    DN.edit = Object.assign({}, x, { photo: photoOf(x), rows: a.items.filter(function (i) { return i.appeal_id === id; }).map(function (i) { return Object.assign({}, i, { photo: photoOf(i) }); }), removed: [] });
  }

  /* =============================== super admin =============================== */
  async function loadSup() { DN.sup = { loading: true }; A.render(); try { DN.sup = await D.superLoad(); } catch (e) { DN.sup = { error: errMsg(e) }; } A.render(); }
  function superCount() { var s = DN.sup; return s && s.settings ? s.settings.filter(function (x) { return x.status === 'requested' || x.pending; }).length + s.appeals.length : 0; }
  function payBox(x) { return '<div class="dn-kv"><span>' + w('f_trust').split(' (')[0] + '</span><b>' + esc(x.trust_name || '') + '</b><span>UPI</span><b>' + esc(x.upi_id || '') + '</b><span>' + w('f_bank') + '</span><b>' + esc((x.bank_name || '—') + (x.account_last4 ? ' ••' + x.account_last4 : '')) + '</b><span>' + w('r_reg') + '</span><b>' + esc(x.reg_no || '—') + '</b></div>'; }
  function superTab() {
    var s = DN.sup; if (!s) { loadSup(); return '<div class="mload"><span class="moonld"></span></div>'; }
    if (s.loading) return '<div class="mload"><span class="moonld"></span></div>';
    if (s.error) return '<div class="notice err">' + s.error + '</div>';
    var req = s.settings.filter(function (x) { return x.status === 'requested'; }), chg = s.settings.filter(function (x) { return x.pending; }), on = s.settings.filter(function (x) { return x.status === 'on'; });
    var h = '<div class="dn dn-sup"><h3 class="h3">' + w('sa_req') + ' (' + req.length + ')</h3>' + (req.length ? req.map(function (x) {
      return '<div class="gc"><b>' + esc(x.mosque) + '</b><div class="sub">' + ago(x.requested_at) + (x.contact_name ? ' · ' + esc(x.contact_name) : '') + (x.contact_phone ? ' · <a href="tel:' + esc(x.contact_phone) + '">' + esc(x.contact_phone) + '</a>' : '') + '</div>' + payBox(x) + (x.note ? '<p class="dn-p" dir="auto">' + esc(x.note) + '</p>' : '') + '<div class="sub">' + w('sa_check') + '</div>' +
        '<input class="dn-note" data-dnnote="' + x.mosque_id + '" maxlength="300" placeholder="' + esc(w('sa_note')) + '"><div class="dn-row"><button type="button" class="dn-pill" data-act="dnsset" data-m="' + x.mosque_id + '" data-v="on">' + IC.check + w('sa_on') + '</button><button type="button" class="dn-pill o red" data-act="dnsset" data-m="' + x.mosque_id + '" data-v="rejected">' + w('sa_reject') + '</button></div></div>';
    }).join('') : '<div class="empty">' + w('sa_none') + '</div>');
    if (chg.length) h += '<h3 class="h3">' + w('sa_chg') + ' (' + chg.length + ')</h3>' + chg.map(function (x) { return '<div class="gc"><b>' + esc(x.mosque) + '</b><div class="sub">' + w('sa_from') + '</div>' + payBox(x) + '<div class="sub">' + w('sa_to') + '</div>' + payBox(x.pending) + '<div class="sub">' + w('sa_check') + '</div><div class="dn-row"><button type="button" class="dn-pill" data-act="dnschg" data-m="' + x.mosque_id + '" data-v="1">' + IC.check + w('sa_ok') + '</button><button type="button" class="dn-pill o red" data-act="dnschg" data-m="' + x.mosque_id + '" data-v="0">' + w('sa_reject') + '</button></div></div>'; }).join('');
    h += '<h3 class="h3">' + w('sa_apl') + ' (' + s.appeals.length + ')</h3>' + (s.appeals.length ? s.appeals.map(function (x) {
      var its = s.items.filter(function (i) { return i.appeal_id === x.id; }), tg = x.kind === 'area' ? x.area_sqft * x.rate_sqft : x.kind === 'boq' ? its.reduce(function (t, i) { return t + i.qty_needed * i.rate; }, 0) : +x.target;
      return '<div class="gc"><div class="dn-row">' + pic(photoOf(x), 'build', 48) + '<div class="sp"><b>' + esc(x.title) + '</b><div class="sub">' + esc(x.mosque) + ' · ' + { simple: w('k_simple'), area: w('k_area'), boq: w('k_boq') }[x.kind] + (tg ? ' · ' + inr(tg) : '') + '</div></div></div>' + (x.details ? '<p class="dn-p" dir="auto">' + esc(x.details) + '</p>' : '') +
        (x.kind === 'area' ? '<div class="sub num">' + num(x.area_sqft) + ' sqft × ' + inr(x.rate_sqft) + (x.musalla_sqft ? ' · ' + w('mode_mu') + ' = ' + num(x.musalla_sqft) + ' sqft' : '') + '</div>' : '') +
        (its.length ? '<div class="dn-boqw"><table class="dn-boq ro"><tbody>' + its.map(function (i) { return '<tr><td>' + esc(i.category) + '</td><td>' + esc(i.name) + '</td><td class="num">' + num(i.qty_needed) + ' ' + esc(i.units || i.unit) + '</td><td class="num">' + inr(i.rate) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
        '<input class="dn-note" data-dnanote="' + x.id + '" maxlength="300" placeholder="' + esc(w('sa_note')) + '"><div class="dn-row"><button type="button" class="dn-pill" data-act="dnsapl" data-id="' + x.id + '" data-v="live">' + IC.check + w('sa_ok') + '</button><button type="button" class="dn-pill o red" data-act="dnsapl" data-id="' + x.id + '" data-v="hidden">' + w('sa_hide') + '</button></div></div>';
    }).join('') : '<div class="empty">' + w('sa_none') + '</div>');
    h += '<h3 class="h3">' + w('sa_live') + ' (' + on.length + ')</h3>' + on.map(function (x) { return '<div class="gc"><div class="dn-row"><div class="sp"><b>' + esc(x.mosque) + '</b><div class="sub">' + esc(x.trust_name) + ' · ' + esc(x.upi_id) + (x.paused ? ' · ' + w('st_paused').split(':')[0] : '') + '</div></div><button type="button" class="dn-pill o red" data-act="dnsset" data-m="' + x.mosque_id + '" data-v="off">' + w('sa_off') + '</button></div><input class="dn-note" data-dnnote="' + x.mosque_id + '" maxlength="300" placeholder="' + esc(w('sa_note')) + '"></div>'; }).join('');
    return h + '</div>';
  }

  /* =============================== actions =============================== */
  async function busy(b, fn, okMsg) { if (b) b.disabled = true; try { await fn(); if (okMsg) toast(okMsg); } catch (e) { toast(errMsg(e)); } finally { if (b) b.disabled = false; } }
  function addItem(mid, aid, iid, dq) {
    var d = dat(mid), it = d.items.filter(function (i) { return i.id === iid; })[0]; if (!it) return;
    var line = bLine(mid, aid, iid), cur = line ? line.qty : 0, lft = itemLeft(d, it), cap = holdCap(lft, +it.rate), nq = Math.max(0, Math.min(cap, Math.round((cur + dq) * 100) / 100));
    if (cur + dq > cap) toast(cap < lft ? w('cap_left', { n: num(cap) + ' ' + (cap === 1 ? it.unit : it.units || it.unit) }) : w('only_left', { n: num(lft) + ' ' + (it.units || it.unit) }));
    setLine({ mosque: mid, appeal: aid, item: iid, name: it.name, unit: it.unit, units: it.units || it.unit, rate: +it.rate, art: guessArt(it.name + ' ' + it.category), photo: photoOf(it) }, nq);
  }
  function act(a, b) {
    var v = b.getAttribute('data-v'), m = mOf();
    switch (a) {
      case 'dngo': go(v); return true;
      case 'dnpdf': makePdf(false, b); return true;
      case 'dnpdfshare': makePdf(true, b); return true;
      case 'dnquick': DN.form.amt = +v || ''; DN.form.ap = null; go('give-' + m.slug + '/quick'); if (!+v) setTimeout(function () { var i = $('dn-amt'); if (i) i.focus(); }, 60); return true;
      case 'dnpick': readDonor(); DN.form.ap = v; A.render(); return true;
      case 'dnamt': readDonor(); DN.form.amt = +v; A.render(); return true;
      case 'dncat': DN.cat = +v; A.render(); return true;
      case 'dnshare': shareLink(appUrl(v), b.getAttribute('data-t') || ''); return true;
      case 'dnshall': { var dd = dat(m.id), sl = shareSel(m, dd).sel; Object.keys(sl).forEach(function (k) { sl[k] = !!v; }); A.render(); return true; }
      case 'dnshcopy': { var u = $('dn-shurl'); if (u) copyText(u.value); return true; }
      case 'dnshnative': { var u2 = $('dn-shurl'); if (u2) shareLink(u2.value, shareText(m)); return true; }
      case 'dnadd': addItem(m.id, b.getAttribute('data-a'), b.getAttribute('data-i'), +b.getAttribute('data-q')); A.render(); return true;
      case 'dnhmode': DN.hall.mode = v; DN.hall.for = null; A.render(); return true;
      case 'dnhq': DN.hall.qty = Math.max(0, (+DN.hall.qty || 0) + (+v)); A.render(); return true;
      case 'dnhset': DN.hall.qty = +v; A.render(); return true;
      case 'dnhadd': {
        var d = dat(m.id), ap = d.appeals.filter(function (x) { return x.id === b.getAttribute('data-a'); })[0], mode = ap.musalla_sqft ? DN.hall.mode : 'sq', per = mode === 'mu' ? +ap.musalla_sqft : 1;
        var room = Math.floor(hallRoom(m.id, d, ap, mode) / per), q = Math.min(+DN.hall.qty || 0, room);
        setLine({ mosque: m.id, appeal: ap.id, mode: mode, per: per, name: mode === 'mu' ? w('b_mu') : w('b_sq'), unit: mode === 'mu' ? w('place') : w('sqft'), units: mode === 'mu' ? w('places') : w('sqft'), rate: per * ap.rate_sqft, art: mode === 'mu' ? 'carpet' : 'tiles', photo: null }, q);
        A.render(); toast(q ? w('added') : w('removed')); return true;
      }
      case 'dnbq': case 'dnbrm': {
        var k = b.getAttribute('data-k'), l = DN.basket.filter(function (x) { return bKey(x) === k; })[0]; if (!l) return true;
        if (a === 'dnbrm') setLine(l, 0);
        else if (l.item) addItem(l.mosque, l.appeal, l.item, +v * chipsFor({ rate: l.rate })[0]);
        else { var dd = dat(l.mosque), apx = dd.appeals.filter(function (x) { return x.id === l.appeal; })[0], room2 = Math.floor(hallRoom(l.mosque, dd, apx, l.mode) / l.per); setLine(l, Math.max(0, Math.min(room2, l.qty + (+v)))); }
        A.render(); return true;
      }
      case 'dnquickpay': {
        readDonor(); var amt = +String(($('dn-amt') || {}).value || DN.form.amt).replace(/\D/g, ''); if (!(amt > 0)) return true;
        var dq = dat(m.id), apq = dq.appeals.filter(function (x) { return x.id === DN.form.ap; })[0];
        DN.paying = { mosque: m.id, lines: [{ appeal: apq.id, amount: amt }], total: amt, purpose: apq.title, back: 'give-' + m.slug + '/quick', basket: false, q: null };
        go('give-' + m.slug + '/pay'); return true;
      }
      case 'dnbasketpay': {
        readDonor(); var bl = basketFor(m.id); if (!bl.length) return true;
        var db2 = dat(m.id), names = [];
        var lines = bl.map(function (l) { var t2 = db2.appeals.filter(function (x) { return x.id === l.appeal; })[0]; if (t2 && names.indexOf(t2.title) < 0) names.push(t2.title); return l.item ? { appeal: l.appeal, item: l.item, qty: l.qty } : { appeal: l.appeal, sqft: Math.round(l.qty * l.per * 100) / 100, mode: l.mode }; });
        DN.paying = { mosque: m.id, lines: lines, total: bTotal(m.id), purpose: names.join(' & '), back: 'give-' + m.slug + '/basket', basket: true, q: null };
        go('give-' + m.slug + '/pay'); return true;
      }
      case 'dnpart': { // one part of a payment split for UPI's ₹1,00,000 limit: note its UTR, show the next QR
        var pp = DN.paying; if (!pp || !pp.parts) return true;
        pp.utrs[pp.part] = (($('dn-utr') || {}).value || '').trim(); pp.part = Math.min(pp.part + 1, pp.parts.length - 1);
        A.render(); window.scrollTo(0, 0); toast(w('part_ok', { i: pp.part, j: pp.part + 1 })); return true;
      }
      case 'dnpaid': {
        var p = DN.paying; if (!p) return true;
        var utrs = (p.utrs || []).slice(0, (p.part || 0)).concat([(($('dn-utr') || {}).value || '').trim()]).map(function (u) { return u.replace(/[^0-9A-Za-z]/g, ''); }).filter(Boolean);
        busy(b, async function () {
          var r = await D.donate(p.mosque, p.lines, { source: 'app', name: DN.form.name, show: !DN.form.anon, inName: DN.form.inName, utr: utrs.join(',') });
          remember(r); if (p.basket) { DN.basket = DN.basket.filter(function (l) { return l.mosque !== p.mosque; }); saveBasket(); }
          DN.paying = null; DN.form.inName = ''; DN.rc = r; loadData(p.mosque, true); go('receipt-' + r.id);
        });
        return true;
      }
      // committee
      case 'dndtab': DN.dtab = v; DN.edit = null; A.render(); return true;
      case 'dnpause': busy(b, async function () { await D.setPaused(S.amid, v === '1'); await refresh(); await loadAdm(S.amid); }); return true;
      case 'dndecide': { var row0 = DN.adm.donations.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0] || {}, was = row0.status;
        busy(b, async function () { await D.decide(b.getAttribute('data-id'), v); await loadAdm(S.amid); delete DN.data[S.amid]; }, v === 'confirmed' ? (was === 'rejected' ? w('e_restored') : w('confirmed_t')) : (was === 'confirmed' ? w('e_cancel_q') : w('rejected_t'))); return true; }
      case 'dnedon': DN.dedit = v || null; A.render(); return true;
      case 'dnokind': DN.off.kind = v; DN.off.mode = v === 'kind' ? 'kind' : 'cash'; A.render(); return true;
      case 'dnomode': DN.off.mode = v; A.render(); return true;
      case 'dnedit': startEdit(v); DN.dtab = 'appeals'; A.render(); return true;
      case 'dnecancel': DN.edit = null; A.render(); return true;
      case 'dnekind': readEditor(); DN.edit.kind = v; if (v === 'boq' && !DN.edit.rows.length) DN.edit.rows = [{ category: 'Civil work', subcat: 'Concrete', name: 'Cement', spec: 'OPC 53 grade, 50 kg bag', unit: 'bag', units: 'bags', rate: 375, qty_needed: '' }]; A.render(); return true;
      case 'dnrowadd': readEditor(); var lr = DN.edit.rows[DN.edit.rows.length - 1] || {}; DN.edit.rows.push({ category: lr.category || '', subcat: lr.subcat || '', name: '', spec: '', unit: '', rate: '', qty_needed: '' }); A.render(); return true;
      case 'dnrowdel': readEditor(); var rr = DN.edit.rows.splice(+v, 1)[0]; if (rr && rr.id) DN.edit.removed.push(rr.id); A.render(); return true;
      case 'dnpaste': readEditor(); pasteRows(($('de-paste') || {}).value || ''); A.render(); return true;
      case 'dnastat': busy(b, async function () { await D.setAppealStatus(b.getAttribute('data-id'), v); await loadAdm(S.amid); delete DN.data[S.amid]; }); return true;
      case 'dnadel': busy(b, async function () { await D.deleteAppeal(v); await loadAdm(S.amid); }, w('a_saved')); return true;
      case 'dnudel': busy(b, async function () { await D.deleteUpdate(v); await loadAdm(S.amid); delete DN.data[S.amid]; }); return true;
      // super admin
      case 'dnsset': {
        var mid = b.getAttribute('data-m'), note = (document.querySelector('[data-dnnote="' + mid + '"]') || {}).value || '';
        if (v !== 'on' && !note.trim()) { toast(w('sa_note')); var ni = document.querySelector('[data-dnnote="' + mid + '"]'); if (ni) ni.focus(); return true; }
        var srow = (DN.sup && DN.sup.settings || []).filter(function (x) { return x.mosque_id === mid; })[0] || {}, sf = { status: v, admin_note: v === 'on' ? null : note.trim() };
        if (v === 'on' && srow.details_rev != null) sf.checked_rev = srow.details_rev; // the version shown on screen; the database refuses if it changed since
        busy(b, async function () {
          try { await D.superSet(mid, sf); }
          catch (e) { if (/details_changed/.test((e && e.message) || '')) { await loadSup(); throw new Error(w('sa_changed')); } throw e; }
          await refresh(); await loadSup(); delete DN.data[mid];
        }, v === 'on' ? w('sa_turned_on') : w('sa_done')); return true;
      }
      case 'dnschg': {
        var mid2 = b.getAttribute('data-m'), row = DN.sup.settings.filter(function (x) { return x.mosque_id === mid2; })[0], pd = row.pending || {};
        var f = v === '1' ? { trust_name: pd.trust_name, upi_id: pd.upi_id, bank_name: pd.bank_name, account_last4: pd.account_last4, reg_no: pd.reg_no, pending: null, status: row.status } : { pending: null, status: row.status };
        busy(b, async function () { await D.superSet(mid2, f); await loadSup(); delete DN.data[mid2]; }, w('sa_done')); return true;
      }
      case 'dnsapl': {
        var aid = b.getAttribute('data-id'), an = (document.querySelector('[data-dnanote="' + aid + '"]') || {}).value || '';
        if (v === 'hidden' && !an.trim()) { toast(w('sa_note')); return true; }
        busy(b, async function () { await D.superAppeal(aid, v, an.trim()); await loadSup(); DN.data = {}; }, w('sa_done')); return true;
      }
    }
    return false;
  }
  function readEditor() {
    var e = DN.edit; if (!e) return;
    document.querySelectorAll('[data-dne]').forEach(function (i) { e[i.getAttribute('data-dne')] = i.value.trim(); });
    document.querySelectorAll('[data-dnrow]').forEach(function (i) { var r = e.rows[+i.getAttribute('data-dnrow')]; if (r) r[i.getAttribute('data-k')] = i.value.trim(); });
  }
  function pasteRows(txt) {
    txt.split(/\r?\n/).map(function (l) { return l.split('\t'); }).filter(function (c) { return c.length >= 5 && c.join('').trim(); }).forEach(function (c) {
      var rate = parseFloat(String(c[5] || '').replace(/[^0-9.]/g, '')), qty = parseFloat(String(c[6] || '').replace(/[^0-9.]/g, ''));
      if (!(rate > 0) && /rate|price/i.test(c[5] || '')) return; // a header row
      DN.edit.rows.push({ category: (c[0] || '').trim(), subcat: (c[1] || '').trim(), name: (c[2] || '').trim(), spec: (c[3] || '').trim(), unit: (c[4] || '').trim(), rate: rate || '', qty_needed: qty || '' });
    });
  }
  function plural(u) { u = String(u || '').trim(); if (!u || /s$|sqft|kg|^m$|litre|^l$/i.test(u)) return u; return u + 's'; }
  async function submitForm(kind, f) {
    var mid = S.amid, btn = f.querySelector('.dn-btn');
    if (kind === 'settings') {
      var x = {}; ['trust_name', 'upi_id', 'bank_name', 'account_last4', 'reg_no', 'contact_name', 'contact_phone', 'note'].forEach(function (k) { var i = f.querySelector('[name="' + k + '"]'); if (i) x[k] = i.value.trim() || null; });
      if (x.upi_id && !/^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,40}$/.test(x.upi_id)) { toast('UPI ID looks wrong. It is like name@bank.'); return; }
      var turnOn = S.super && (!DN.adm.settings || DN.adm.settings.status !== 'on');
      return busy(btn, async function () {
        var rev = await D.saveSettings(mid, x);
        if (turnOn) { var on = { status: 'on', admin_note: null }; if (rev != null) on.checked_rev = rev; await D.superSet(mid, on); await refresh(); delete DN.data[mid]; }
        await loadAdm(mid);
      }, turnOn ? w('sa_turned_on') : w('a_saved'));
    }
    if (kind === 'dedit') {
      var id = f.getAttribute('data-id'), g = function (n) { var i = f.querySelector('[name="' + n + '"]'); return i ? (i.type === 'checkbox' ? i.checked : i.value.trim() || null) : undefined; };
      var upd = { donor_name: g('donor_name'), in_name_of: g('in_name_of'), show_name: g('show_name') }; if (g('utr') !== undefined) upd.utr = (g('utr') || '').replace(/[^0-9A-Za-z]/g, '') || null;
      return busy(btn, async function () { await D.editDonation(id, upd); DN.dedit = null; await loadAdm(mid); delete DN.data[mid]; }, w('e_saved'));
    }
    if (kind === 'update') { var body = ($('du-body') || {}).value.trim(); return busy(btn, async function () { await D.addUpdate(mid, body); await loadAdm(mid); delete DN.data[mid]; }, w('u_posted')); }
    if (kind === 'offline') {
      var o = DN.off, a = DN.adm, ap = a.appeals.filter(function (p) { return p.id === o.ap; })[0], line;
      if (o.kind === 'kind' && ap.kind === 'boq') { var q = parseFloat(o.qty); if (!(q > 0)) { toast(w('o_qty')); return; } line = { appeal: ap.id, item: o.item, qty: q }; }
      else { var amt = parseFloat(String(o.amt).replace(/[^0-9.]/g, '')); if (!(amt > 0)) { toast(w('amount')); return; } line = { appeal: ap.id, amount: amt, label: '' }; }
      return busy(btn, async function () { await D.donate(mid, [line], { source: o.mode, name: o.who, show: o.show }); DN.off.qty = ''; DN.off.amt = ''; DN.off.who = ''; await loadAdm(mid); delete DN.data[mid]; }, w('o_saved'));
    }
    if (kind === 'appeal') {
      readEditor(); var e = DN.edit;
      var rec = { id: e.id, mosque_id: mid, kind: e.kind, title: e.title, details: e.details, photo_path: e.photo_path, target: e.kind === 'simple' ? (+String(e.target || '').replace(/[^0-9.]/g, '') || null) : null,
        area_sqft: e.kind === 'area' ? +e.area_sqft : null, rate_sqft: e.kind === 'area' ? +e.rate_sqft : null, musalla_sqft: e.kind === 'area' && +e.musalla_sqft ? +e.musalla_sqft : null };
      if (e.kind === 'area' && !(rec.area_sqft > 0 && rec.rate_sqft > 0)) { toast(w('a_area')); return; }
      var rows = (e.rows || []).filter(function (r) { return (r.name || '').trim(); }).map(function (r) { return Object.assign({}, r, { rate: +String(r.rate).replace(/[^0-9.]/g, ''), qty_needed: +String(r.qty_needed).replace(/[^0-9.]/g, ''), units: r.units && r.unit === (e.rows.filter(function (q) { return q.id === r.id; })[0] || {}).unit ? r.units : plural(r.unit) }); });
      if (e.kind === 'boq' && rows.some(function (r) { return !(r.rate > 0 && r.qty_needed > 0 && r.unit && r.category); })) { toast(w('col_rate') + ' / ' + w('col_qty')); return; }
      if (e.kind === 'boq' && !rows.length) { toast(w('a_items')); return; }
      return busy(btn, async function () {
        var saved = await D.saveAppeal(rec);
        if (e.kind === 'boq') await D.saveItems(saved.id, rows, e.removed || []);
        var isNew = !e.id, was = e.status; DN.edit = null; await loadAdm(mid); delete DN.data[mid];
        var now = ((DN.adm && DN.adm.appeals) || []).filter(function (x) { return x.id === saved.id; })[0];
        toast(isNew ? w('a_sent') : (!S.super && was !== 'pending' && now && now.status === 'pending' ? w('a_review_t') : w('a_saved')));
      });
    }
  }
  async function onPhoto(inp) {
    var file = inp.files && inp.files[0]; if (!file) return; readEditor();
    var target = inp.getAttribute('data-dnphoto');
    try {
      var blob = window.MF_COMM && window.MF_COMM.compress ? await window.MF_COMM.compress(file, 1200, 0.8) : file;
      var r = await D.upload(S.amid, blob);
      if (target === 'appeal') { DN.edit.photo_path = r.path; DN.edit.photo = r.url; } else { var row = DN.edit.rows[+target]; row.photo_path = r.path; row.photo = r.url; }
      A.render();
    } catch (e) { toast(errMsg(e)); }
  }
  document.addEventListener('submit', function (e) { var f = e.target.closest && e.target.closest('form[data-dnform]'); if (!f) return; e.preventDefault(); submitForm(f.getAttribute('data-dnform'), f); });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'dn-amt') { var v = +t.value.replace(/\D/g, ''); DN.form.amt = v || ''; var b = document.querySelector('[data-act="dnquickpay"]'); if (b) b.disabled = !(v > 0); var l = $('dn-paylbl'); if (l) l.textContent = w('get_qr', { n: inr(v) }); document.querySelectorAll('[data-act="dnamt"]').forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-v') === v); }); }
    if (t.getAttribute && t.getAttribute('data-dnoff')) { var k = t.getAttribute('data-dnoff'); if (k === 'qty' || k === 'amt' || k === 'who') DN.off[k] = t.value; if (k === 'qty') { var it = DN.adm.items.filter(function (i) { return i.id === DN.off.item; })[0], vv = $('do-val'); if (it && vv) vv.textContent = w('o_value', { r: inr(it.rate) + ' ' + w('per') + ' ' + it.unit, v: inr((+t.value || 0) * it.rate) }); } }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-dnqty')) { var m = mOf(), cur = (bLine(m.id, t.getAttribute('data-a'), t.getAttribute('data-dnqty')) || {}).qty || 0; addItem(m.id, t.getAttribute('data-a'), t.getAttribute('data-dnqty'), (parseFloat(t.value) || 0) - cur); A.render(); }
    if (t.getAttribute && t.getAttribute('data-dnsh')) shareTick(t);
    if (t.id === 'dn-hq') { DN.hall.qty = parseInt(t.value.replace(/\D/g, ''), 10) || 0; A.render(); }
    if (t.getAttribute && t.getAttribute('data-dnoff')) { var k = t.getAttribute('data-dnoff'); if (k === 'ap' || k === 'item') { DN.off[k] = t.value; DN.off.qty = ''; A.render(); } if (k === 'show') DN.off.show = t.checked; }
    if (t.getAttribute && t.getAttribute('data-dnphoto') != null) onPhoto(t);
  });
  // after each render: draw the QR on the pay page
  var mo = new MutationObserver(function () { if ($('dn-qr')) drawQR(); });
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });

  window.MF_DON = { refresh: refresh, isOn: isOn, open: open, view: view, act: act, mosqueStrip: mosqueStrip, mosqueCard: mosqueCard, adminTab: adminTab, adminCount: adminCount, superTab: superTab, superCount: superCount, loadSuper: loadSup, reloadAdmin: function () { DN.adm = null; } };
})();
