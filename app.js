(function () {
  'use strict';

  const WH = window.WH;
  const calc = WH.calc;
  const KEY_SETTINGS = 'wh_calc_settings_v2';
  const KEY_HISTORY = 'wh_calc_history_v1';
  const KEY_PALETTE = 'wh_calc_palette_v1';

  function loadSettings() {
    const def = WH.cloneDefaultSettings();
    try {
      const raw = localStorage.getItem(KEY_SETTINGS);
      if (!raw) return def;
      const p = JSON.parse(raw);
      return {
        goldRounding: p.goldRounding || def.goldRounding,
        kursedPromoBasis: p.kursedPromoBasis || def.kursedPromoBasis,
        dukeDiscountPct: p.dukeDiscountPct !== undefined ? Number(p.dukeDiscountPct) : def.dukeDiscountPct,
        stackRankDiscount: Object.assign({}, def.stackRankDiscount, p.stackRankDiscount || {}),
        customItemCodes: Object.assign({}, def.customItemCodes, p.customItemCodes || {}),
        madameCategoryPrices: Object.assign({}, def.madameCategoryPrices, p.madameCategoryPrices || {}),
        madameItemPrices: Object.assign({}, def.madameItemPrices, p.madameItemPrices || {}),
      };
    } catch (_) {
      return def;
    }
  }

  function saveSettings() {
    try { localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings)); } catch (_) {}
  }

  function loadPalette() {
    try {
      const saved = localStorage.getItem(KEY_PALETTE);
      if (saved && WH.MATTE_PALETTES.some(function (p) { return p.id === saved; })) return saved;
    } catch (_) {}
    return 'obsidian-champagne';
  }

  function applyPalette(paletteId) {
    state.paletteId = paletteId;
    document.documentElement.setAttribute('data-palette', paletteId);
    try { localStorage.setItem(KEY_PALETTE, paletteId); } catch (_) {}
  }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(KEY_HISTORY) || '[]'); } catch (_) { return []; }
  }

  function pushHistory(bill) {
    if (!bill || !bill.lines.length) return;
    const list = loadHistory();
    list.unshift({
      at: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      playerId: bill.playerId || '-',
      rankName: bill.rank.shortName,
      netCents: bill.netTotalCents,
      summary: bill.lines.map(function (l) { return l.name + ' (' + l.qtyLabel + ')'; }).join(', '),
      commands: bill.allCommandsText,
      snapshot: {
        playerId: state.playerId,
        rankId: state.rankId,
        goldMode: state.goldMode,
        goldInput: state.goldInput,
        kursedMode: state.kursedMode,
        kursedInput: state.kursedInput,
        kursedFirstBill: state.kursedFirstBill,
        fixedQty: Object.assign({}, state.fixedQty),
        madameQty: Object.assign({}, state.madameQty),
      },
    });
    try { localStorage.setItem(KEY_HISTORY, JSON.stringify(list.slice(0, 15))); } catch (_) {}
  }

  let settings = loadSettings();

  const state = {
    paletteId: loadPalette(),
    paletteOpen: false,
    tab: 'gold', // 'gold' | 'kursed' | 'catalog'
    deskCat: 'fixed',
    deskSearch: '',
    showGoldDetail: false,
    showSlip: false,
    drawer: null, // null | 'settings' | 'history'
    playerId: '',
    rankId: 'earl',
    goldMode: 'thb',
    goldInput: '270',
    kursedMode: 'boxes',
    kursedInput: '',
    kursedFirstBill: true,
    fixedQty: {},
    madameQty: {},
    slipAmount: '',
  };

  const $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function sumObj(o) {
    return Object.values(o).reduce(function (a, b) { return a + (Number(b) || 0); }, 0);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1650);
  }

  async function copyText(text, btn, msg) {
    if (!text) return showToast('ยังไม่มีรายการในบิล');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      }
      if (btn) {
        const prev = btn.textContent;
        btn.textContent = 'คัดลอกแล้ว ✓';
        setTimeout(function () { if (btn.isConnected) btn.textContent = prev; }, 1300);
      }
      showToast(msg || 'คัดลอกแล้ว');
    } catch (_) {
      showToast('คัดลอกไม่สำเร็จ');
    }
  }

  function getActivePalette() {
    return WH.MATTE_PALETTES.find(function (p) { return p.id === state.paletteId; }) || WH.MATTE_PALETTES[4];
  }

  function pairSwatchBg(pairHex) {
    return 'linear-gradient(135deg, ' + pairHex[0] + ' 50%, ' + pairHex[1] + ' 50%)';
  }

  function renderPalettePopover() {
    if (!state.paletteOpen) return '';
    const light = WH.MATTE_PALETTES.filter(function (p) { return p.mode === 'light'; });
    const dark = WH.MATTE_PALETTES.filter(function (p) { return p.mode === 'dark'; });

    function renderGroup(title, list) {
      return '<div>' +
        '<div class="palette-group-title">' + title + '</div>' +
        '<div class="palette-grid">' +
        list.map(function (p) {
          const on = p.id === state.paletteId;
          return '<button type="button" class="palette-opt ' + (on ? 'active' : '') + '" data-pick-palette="' + p.id + '" title="' + esc(p.desc) + '">' +
            '<span class="pair-dot" style="background:' + pairSwatchBg(p.pairHex) + ';"></span>' +
            '<div style="min-width:0;">' +
            '<div class="palette-opt-name">' + esc(p.thaiName) + '</div>' +
            '<div class="palette-opt-hex mono">' + p.pairHex[0] + ' · ' + p.pairHex[1] + '</div>' +
            '</div>' +
            '</button>';
        }).join('') +
        '</div></div>';
    }

    return '<div class="palette-popover" id="palette-popover" role="menu" aria-label="เลือกโทนสีแมต">' +
      renderGroup('โทนสว่างแบบแมต (Light Matte)', light) +
      renderGroup('โทนมืดแบบแมต (Dark Matte)', dark) +
      '</div>';
  }

  function renderGoldTab(bill) {
    const isThb = state.goldMode === 'thb';
    const g = bill.gold;
    const presets = isThb ? ['270', '500', '1000', '2000'] : ['100', '142', '500', '1000'];

    let ans = '<div class="muted tabular" style="font-size:13px;">อัตรา ' + calc.formatTHB(g.unitCents) + ' ฿ / ทอง</div>';
    if (g.active) {
      const val = isThb
        ? calc.formatQty(g.grantedGold) + '<span class="hero-answer-unit">ทอง</span>'
        : calc.formatTHB(g.actualCostCents) + '<span class="hero-answer-unit">บาท</span>';

      let whisper = calc.formatTHB(g.unitCents) + ' ฿/ทอง';
      if (isThb && g.remainderCents !== 0) whisper += ' · เศษ ' + calc.formatTHB(g.remainderCents, true) + ' ฿';
      else if (g.discountSavedCents > 0) whisper += ' · ประหยัด ' + calc.formatTHB(g.discountSavedCents) + ' ฿';

      const formula = isThb
        ? calc.formatTHB(g.enteredThbCents) + ' ÷ ' + calc.formatTHB(g.unitCents) + ' = ' + g.exactGold.toFixed(2) + ' → ' + calc.formatQty(g.grantedGold) + ' ทอง'
        : calc.formatQty(g.grantedGold) + ' × ' + calc.formatTHB(g.unitCents) + ' = ' + calc.formatTHB(g.actualCostCents) + ' ฿';

      ans =
        '<div class="hero-answer">' +
        '<div class="hero-answer-val tabular" aria-live="polite">' + val + '</div>' +
        '<button type="button" class="quiet-link tabular" data-action="toggle-gold-detail">' + esc(whisper) + (state.showGoldDetail ? ' ▴' : ' ▾') + '</button>' +
        '</div>' +
        (state.showGoldDetail
          ? '<div class="detail-box tabular">' +
            '<div class="mono">' + esc(formula) + '</div>' +
            '<div>มูลค่าทองสุทธิ ' + calc.formatTHB(g.actualCostCents) + ' ฿' + (g.discountSavedCents > 0 ? ' (ประหยัด ' + calc.formatTHB(g.discountSavedCents) + ' ฿)' : '') + '</div>' +
            (isThb && g.roundingMode === 'floor' && g.remainderCents > 0 && g.nextGoldAddCents > 0
              ? '<div>เพิ่มอีก <strong>' + calc.formatTHB(g.nextGoldAddCents) + ' ฿</strong> ได้เต็ม ' + g.nextGoldTarget + ' ทอง</div>'
              : '') +
            '</div>'
          : '');
    }

    return (
      '<div style="display:flex;flex-direction:column;gap:16px;">' +
      '<div>' +
      '<div class="muted" style="font-size:12px;margin-bottom:2px;">' + (isThb ? 'ยอดโอน (บาท)' : 'จำนวนทองที่ต้องการ') + '</div>' +
      '<div class="hero-input-row">' +
      '<input id="inp-gold" type="number" min="0" step="any" class="hero-num tabular" placeholder="0" value="' + esc(state.goldInput) + '" />' +
      '<button type="button" class="unit-toggle" data-action="swap-gold">' + (isThb ? 'บาท ⇄ ทอง' : 'ทอง ⇄ บาท') + '</button>' +
      '</div>' +
      '</div>' +
      '<div id="live-gold-ans" style="display:flex;flex-direction:column;gap:10px;">' + ans + '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
      '<div class="chips">' +
      presets.map(function (v) {
        return '<button type="button" class="chip tabular ' + (String(state.goldInput) === v ? 'active' : '') + '" data-gold-preset="' + v + '">' +
          Number(v).toLocaleString('en-US') + (isThb ? ' ฿' : ' ทอง') + '</button>';
      }).join('') +
      '</div>' +
      (state.goldInput ? '<button type="button" class="btn btn-sm btn-ghost" data-action="clear-gold">ล้าง</button>' : '') +
      '</div>' +
      '</div>'
    );
  }

  function renderKursedTab(bill) {
    const isBoxes = state.kursedMode === 'boxes';
    const k = bill.kursed;
    const minP = String(k.minBoxesForPromo);
    const presets = isBoxes ? ['10', '50', '100', minP] : ['500', '1000', '2000'];

    const ans = k.active
      ? '<div class="hero-answer">' +
        '<div class="hero-answer-val tabular" aria-live="polite">' + k.totalBoxes.toLocaleString('en-US') + '<span class="hero-answer-unit">กล่อง</span></div>' +
        '<div class="tabular" style="font-size:15px;font-weight:600;">' + calc.formatTHB(k.netTotalCents) + ' ฿' +
        (k.bonusBoxes > 0 ? ' <span class="text-ok" style="font-size:12px;">(+15 ฟรี)</span>' : '') + '</div>' +
        '</div>'
      : '<div class="muted tabular" style="font-size:13px;">' + calc.formatTHB(k.unitCents) + ' ฿/กล่อง · ครบ 2,000 ฿ แถมฟรี +15 กล่อง</div>';

    const progLabel = k.promoQualified
      ? (k.isFirstBill ? '<span class="text-ok">ครบโปรฯ แถมฟรี 15 กล่อง</span>' : '<span class="text-warn">ครบยอดแล้ว (ไม่ได้ติ๊กบิลแรก)</span>')
      : '<span class="muted tabular">อีก ' + calc.formatTHB(k.remainingForPromoCents) + ' ฿ (' + k.boxesNeededForPromo + ' กล่อง) รับแถม 15 กล่อง</span>';

    return (
      '<div style="display:flex;flex-direction:column;gap:16px;">' +
      '<div>' +
      '<div class="muted" style="font-size:12px;margin-bottom:2px;">' + (isBoxes ? 'จำนวนกล่องกาชา ธ.ค.' : 'ยอดโอนกาชา ธ.ค. (บาท)') + '</div>' +
      '<div class="hero-input-row">' +
      '<input id="inp-kursed" type="number" min="0" step="1" class="hero-num tabular" placeholder="0" value="' + esc(state.kursedInput) + '" />' +
      '<button type="button" class="unit-toggle" data-action="swap-kursed">' + (isBoxes ? 'กล่อง ⇄ บาท' : 'บาท ⇄ กล่อง') + '</button>' +
      '</div>' +
      '</div>' +
      '<div id="live-kursed-ans" style="display:flex;flex-direction:column;gap:10px;">' +
      ans +
      '<div class="thin-bar"><div class="thin-bar-fill ' + (k.bonusBoxes > 0 ? 'done' : '') + '" style="width:' + k.progressPct + '%"></div></div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;">' +
      progLabel +
      '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;" class="text-2"><input type="checkbox" id="chk-firstbill" ' + (state.kursedFirstBill ? 'checked' : '') + ' style="accent-color:var(--accent);" /> บิลแรก</label>' +
      '</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
      '<div class="chips">' +
      presets.map(function (v) {
        const lbl = isBoxes ? (v === minP ? v + ' กล่อง (ครบโปร)' : v + ' กล่อง') : Number(v).toLocaleString('en-US') + ' ฿';
        return '<button type="button" class="chip tabular ' + (String(state.kursedInput) === v ? 'active' : '') + '" data-kursed-preset="' + v + '">' + lbl + '</button>';
      }).join('') +
      '</div>' +
      (state.kursedInput ? '<button type="button" class="btn btn-sm btn-ghost" data-action="clear-kursed">ล้าง</button>' : '') +
      '</div>' +
      '</div>'
    );
  }

  function renderCatalogTab(bill) {
    const q = state.deskSearch.trim().toLowerCase();
    let body = '';

    if (q) {
      const rows = [];
      WH.FIXED_ITEMS.forEach(function (item) {
        if (item.name.toLowerCase().includes(q) || (item.itemCode && item.itemCode.toLowerCase().includes(q))) {
          const qty = Math.floor(Number(state.fixedQty[item.id] || 0));
          const p = calc.getFixedItemPricing(item, bill.rank, settings);
          rows.push(
            '<div class="clean-row">' +
            '<div><div style="font-weight:500;">' + esc(item.name) + '</div>' + (item.discountLocked ? '<div class="muted" style="font-size:11.5px;">ไม่ลดยศ</div>' : '') + '</div>' +
            '<div style="display:flex;align-items:center;gap:12px;"><span class="tabular" style="font-size:13px;">' + calc.formatTHB(p.unitCents) + ' ฿</span>' +
            '<div class="mini-step"><button type="button" data-fixed-step="' + item.id + '" data-delta="-1">−</button><span class="tabular">' + qty + '</span><button type="button" data-fixed-step="' + item.id + '" data-delta="1">+</button></div></div></div>'
          );
        }
      });
      WH.MADAME_CATEGORIES.forEach(function (cat) {
        cat.items.forEach(function (it) {
          if (cat.name.toLowerCase().includes(q) || it.color.toLowerCase().includes(q) || it.code.toLowerCase().includes(q) || (it.variant && it.variant.toLowerCase().includes(q))) {
            const qty = Math.floor(Number(state.madameQty[it.code] || 0));
            const pr = calc.getMadameItemPricing(it.code, cat.id, bill.rank, settings);
            rows.push(
              '<div class="clean-row">' +
              '<div style="display:flex;align-items:center;gap:9px;"><span class="swatch-dot" style="background:' + it.swatch + ';"></span><span style="font-weight:500;">' + esc(cat.name + ' · ' + it.color + (it.variant ? ' ' + it.variant : '')) + '</span></div>' +
              '<div style="display:flex;align-items:center;gap:12px;"><span class="tabular muted" style="font-size:12.5px;">' + (pr.hasPrice ? calc.formatTHB(pr.unitCents) + ' ฿' : 'รอราคา') + '</span>' +
              '<div class="mini-step"><button type="button" data-madame-step="' + it.code + '" data-delta="-1">−</button><span class="tabular">' + qty + '</span><button type="button" data-madame-step="' + it.code + '" data-delta="1">+</button></div></div></div>'
            );
          }
        });
      });
      body = rows.length ? '<div class="clean-list">' + rows.join('') + '</div>' : '<div class="muted" style="font-size:13px;padding:10px 0;">ไม่พบสินค้าที่ค้นหา</div>';
    } else if (state.deskCat === 'fixed') {
      body = '<div class="clean-list">' + WH.FIXED_ITEMS.map(function (item) {
        const qty = Math.floor(Number(state.fixedQty[item.id] || 0));
        const p = calc.getFixedItemPricing(item, bill.rank, settings);
        const sub = item.discountLocked ? 'ไม่ลดยศ' : (p.allowDiscount && bill.rank.discountPct > 0 ? 'ลด ' + bill.rank.discountPct + '%' : '');
        return '<div class="clean-row">' +
          '<div><div style="font-weight:500;">' + esc(item.name) + '</div>' + (sub ? '<div class="muted" style="font-size:11.5px;">' + sub + '</div>' : '') + '</div>' +
          '<div style="display:flex;align-items:center;gap:12px;"><span class="tabular" style="font-size:13.5px;font-weight:500;">' + calc.formatTHB(p.unitCents) + ' ฿</span>' +
          '<div class="mini-step"><button type="button" data-fixed-step="' + item.id + '" data-delta="-1">−</button><span class="tabular">' + qty + '</span><button type="button" data-fixed-step="' + item.id + '" data-delta="1">+</button></div></div></div>';
      }).join('') + '</div>';
    } else {
      const cat = WH.MADAME_CATEGORIES.find(function (c) { return c.id === state.deskCat; }) || WH.MADAME_CATEGORIES[0];
      const cp = calc.getMadameCategoryPricing(cat.id, bill.rank, settings);
      const priceHint = cp.hasPrice
        ? '<span class="muted tabular" style="font-size:12px;">' + calc.formatTHB(cp.unitCents) + ' ฿/ชิ้น (ลด ' + bill.rank.discountPct + '%)</span>'
        : '<button type="button" class="quiet-link" data-open-drawer="settings">ตั้งราคาฐานใน ⚙</button>';

      body =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">' +
        '<span class="muted" style="font-size:12px;">แตะสีเพื่อเพิ่มลงบิล</span>' +
        priceHint +
        '</div>' +
        '<div class="swatch-grid">' +
        cat.items.map(function (it) {
          const qty = Math.floor(Number(state.madameQty[it.code] || 0));
          return '<div class="swatch-pill ' + (qty > 0 ? 'active' : '') + '">' +
            '<button type="button" class="swatch-pill-main" data-madame-tap="' + it.code + '">' +
            '<span class="swatch-dot" style="background:' + it.swatch + ';"></span>' +
            '<span style="font-size:13px;">' + esc(it.color) + (it.variant ? ' <span class="muted" style="font-size:11px;">' + esc(it.variant) + '</span>' : '') + '</span>' +
            (qty > 0 ? '<span class="swatch-qty tabular">×' + qty + '</span>' : '') +
            '</button>' +
            (qty > 0 ? '<button type="button" class="swatch-minus" data-madame-step="' + it.code + '" data-delta="-1" aria-label="ลดจำนวน ' + esc(it.color) + '">−</button>' : '') +
            '</div>';
        }).join('') +
        '</div>';
    }

    const cats = [{ id: 'fixed', name: 'แพ็กเกจ' }].concat(WH.MADAME_CATEGORIES);

    return (
      '<div style="display:flex;flex-direction:column;gap:14px;">' +
      '<input id="inp-desk-search" type="search" class="input" placeholder="ค้นหาทุกสินค้า เช่น vip1, ck, ร่ม ดำ, บอนเน็ต... (กด /)" value="' + esc(state.deskSearch) + '" />' +
      (!q
        ? '<div class="chips">' +
          cats.map(function (c) {
            const cnt = c.id === 'fixed'
              ? sumObj(state.fixedQty)
              : c.items.reduce(function (s, it) { return s + (Number(state.madameQty[it.code]) || 0); }, 0);
            return '<button type="button" class="chip ' + (state.deskCat === c.id ? 'active' : '') + '" data-desk-cat="' + c.id + '">' +
              esc(c.name) + (cnt > 0 ? ' · ' + cnt : '') + '</button>';
          }).join('') +
          '</div>'
        : '') +
      '<div>' + body + '</div>' +
      '</div>'
    );
  }

  function renderSlipWidget(bill) {
    if (!state.showSlip) {
      return '<button type="button" class="quiet-link" data-action="toggle-slip">+ ตรวจยอดสลิปจริง / เงินทอน</button>';
    }
    let st = '';
    if (bill.hasSlip) {
      if (bill.slipDiffCents === 0) st = '<div class="text-ok" style="font-size:12px;">ยอดโอนตรงพอดีเป๊ะ</div>';
      else if (bill.slipDiffCents > 0) {
        const canConv = bill.slipOverpaidGold && bill.slipOverpaidGold.grantedGold > 0;
        st = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          '<span class="text-ok tabular" style="font-size:12px;">โอนเกิน +' + calc.formatTHB(bill.slipDiffCents) + ' ฿</span>' +
          (canConv ? '<button type="button" class="btn btn-sm btn-primary" data-action="convert-change">+ เติมทอง ' + calc.formatQty(bill.slipOverpaidGold.grantedGold) + ' ทอง</button>' : '') +
          '</div>';
      } else {
        st = '<div class="text-err tabular" style="font-size:12px;">โอนขาด ' + calc.formatTHB(bill.slipDiffCents) + ' ฿</div>';
      }
    }
    return (
      '<div style="display:flex;flex-direction:column;gap:8px;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;">' +
      '<span class="muted" style="font-size:12px;">ยอดโอนในสลิปจริง (บาท)</span>' +
      '<button type="button" class="quiet-link" data-action="toggle-slip">ซ่อน</button>' +
      '</div>' +
      '<input id="inp-slip" type="number" min="0" step="any" class="input tabular" placeholder="กรอกยอดในสลิป" value="' + esc(state.slipAmount) + '" />' +
      '<div id="live-slip-st">' + st + '</div>' +
      '</div>'
    );
  }

  function renderDrawer() {
    const bd = $('drawer-backdrop');
    const pn = $('drawer-panel');
    if (!state.drawer) { bd.classList.add('hidden'); return; }
    bd.classList.remove('hidden');

    if (state.drawer === 'history') {
      const list = loadHistory();
      pn.innerHTML =
        '<div class="drawer-head"><strong>ประวัติบิลล่าสุด</strong><button type="button" class="btn btn-icon btn-ghost" data-close-drawer>×</button></div>' +
        (list.length
          ? list.map(function (h, i) {
              return '<div class="drawer-sec" style="gap:6px;">' +
                '<div style="display:flex;justify-content:space-between;font-size:12px;" class="muted"><span>' + esc(h.at) + ' · ID ' + esc(h.playerId) + ' · ' + esc(h.rankName) + '</span><strong style="color:var(--ink);" class="tabular">' + calc.formatTHB(h.netCents) + ' ฿</strong></div>' +
                '<div style="font-size:12.5px;">' + esc(h.summary) + '</div>' +
                '<div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm" data-restore-hist="' + i + '">ดึงกลับมาแก้ไข</button><button type="button" class="btn btn-sm btn-ghost" data-copy-hist="' + i + '">ก๊อปคำสั่ง</button></div>' +
                '</div>';
            }).join('')
          : '<div class="muted" style="font-size:13px;">ยังไม่มีประวัติ (บันทึกอัตโนมัติเมื่อกดคัดลอกคำสั่ง)</div>');
      return;
    }

    pn.innerHTML =
      '<div class="drawer-head"><strong>ตั้งค่า &amp; กติการอยืนยัน</strong><button type="button" class="btn btn-icon btn-ghost" data-close-drawer>×</button></div>' +
      '<div class="drawer-sec">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:12.5px;">1. ราคาฐานร้านมาดาม (บาท)</strong><button type="button" class="quiet-link" data-action="fill-madame">ใส่ตัวอย่าง</button></div>' +
      '<div class="drawer-2col">' +
      WH.MADAME_CATEGORIES.map(function (c) {
        const v = settings.madameCategoryPrices[c.id];
        return '<div><div class="muted" style="font-size:11.5px;margin-bottom:3px;">' + esc(c.name) + '</div>' +
          '<input type="number" min="0" step="any" class="input tabular" style="width:100%;height:32px;" placeholder="รอระบุ" data-set-madame="' + c.id + '" value="' + (v ?? '') + '" /></div>';
      }).join('') +
      '</div></div>' +

      '<div class="drawer-sec">' +
      '<strong style="font-size:12.5px;">2. นโยบายปัดเศษทอง</strong>' +
      '<div class="seg-mini">' +
      '<button type="button" class="' + (settings.goldRounding === 'floor' ? 'active' : '') + '" data-set-rounding="floor">ปัดลง</button>' +
      '<button type="button" class="' + (settings.goldRounding === 'round' ? 'active' : '') + '" data-set-rounding="round">ปัดมาตรฐาน</button>' +
      '<button type="button" class="' + (settings.goldRounding === 'exact' ? 'active' : '') + '" data-set-rounding="exact">ทศนิยม 2 ตำแหน่ง</button>' +
      '</div></div>' +

      '<div class="drawer-sec">' +
      '<strong style="font-size:12.5px;">3. เกณฑ์โปรฯ กาชา 2,000 ฿ &amp; ส่วนลดสินค้า</strong>' +
      '<div class="seg-mini">' +
      '<button type="button" class="' + (settings.kursedPromoBasis !== 'base' ? 'active' : '') + '" data-set-basis="net">หลังลด ≥ 2,000฿</button>' +
      '<button type="button" class="' + (settings.kursedPromoBasis === 'base' ? 'active' : '') + '" data-set-basis="base">ก่อนลด / 200 กล่อง</button>' +
      '</div>' +
      '<div class="muted" style="font-size:11.5px;">ยืนยันแล้ว: ทอง, กาชา, ร้านมาดาม ลดยศ · CK ไม่ลดยศ</div>' +
      [
        { id: 'vip1', l: 'VIP1 (345 ฿) ร่วมลดยศ' },
        { id: 'vip2', l: 'VIP2 (545 ฿) ร่วมลดยศ' },
        { id: 'audio_player', l: 'เครื่องเล่นเสียง (500 ฿) ร่วมลดยศ' },
        { id: 'plastic_surgery', l: 'ศัลยกรรม (499 ฿) ร่วมลดยศ' },
      ].map(function (s) {
        return '<label class="switch-row"><span>' + s.l + '</span><input type="checkbox" data-set-stack="' + s.id + '" ' + (settings.stackRankDiscount[s.id] ? 'checked' : '') + ' /></label>';
      }).join('') +
      '</div>' +

      '<div class="drawer-sec">' +
      '<strong style="font-size:12.5px;">4. Duke % &amp; รหัสไอเทม</strong>' +
      '<div class="drawer-2col">' +
      '<div><div class="muted" style="font-size:11.5px;margin-bottom:3px;">Duke &amp; Duchess (%)</div><input type="number" min="0" max="99" class="input tabular" style="width:100%;height:32px;" data-set-duke value="' + settings.dukeDiscountPct + '" /></div>' +
      '<div><div class="muted" style="font-size:11.5px;margin-bottom:3px;">รหัส CK</div><input type="text" class="input mono" style="width:100%;height:32px;" placeholder="รอยืนยัน" data-set-code="ck" value="' + esc(settings.customItemCodes.ck || '') + '" /></div>' +
      '<div><div class="muted" style="font-size:11.5px;margin-bottom:3px;">เครื่องเล่นเสียง</div><input type="text" class="input mono" style="width:100%;height:32px;" placeholder="รอยืนยัน" data-set-code="audio_player" value="' + esc(settings.customItemCodes.audio_player || '') + '" /></div>' +
      '<div><div class="muted" style="font-size:11.5px;margin-bottom:3px;">ศัลยกรรม</div><input type="text" class="input mono" style="width:100%;height:32px;" placeholder="รอยืนยัน" data-set-code="plastic_surgery" value="' + esc(settings.customItemCodes.plastic_surgery || '') + '" /></div>' +
      '</div></div>';
  }

  let latestBill = null;

  function renderFull(focusId) {
    let pos = null;
    if (focusId && document.activeElement && document.activeElement.id === focusId && typeof document.activeElement.selectionStart === 'number') {
      pos = document.activeElement.selectionStart;
    }

    latestBill = calc.calculateBill(state, settings);
    const pal = getActivePalette();
    const catCount = sumObj(state.fixedQty) + sumObj(state.madameQty);

    let mainTabHtml = '';
    if (state.tab === 'gold') mainTabHtml = renderGoldTab(latestBill);
    else if (state.tab === 'kursed') mainTabHtml = renderKursedTab(latestBill);
    else mainTabHtml = renderCatalogTab(latestBill);

    const pills = latestBill.lines.map(function (l) {
      return '<span class="bill-pill"><span>' + esc(l.name) + ' · ' + esc(l.qtyLabel) + '</span><button type="button" data-rm="' + esc(l.key) + '" aria-label="ลบ">×</button></span>';
    }).join('');

    const cmdsHtml = latestBill.commands.length
      ? '<div class="cmd-strip">' + latestBill.commands.map(function (c, i) {
          return '<div class="cmd-row"><code class="cmd-code">' + esc(c.command) + '</code><button type="button" class="cmd-copy" data-copy-cmd="' + i + '">ก๊อป</button></div>';
        }).join('') + '</div>'
      : '<div class="muted" style="font-size:12px;">ยังไม่มีคำสั่งบอท</div>';

    $('app-mount').innerHTML =
      // Slim Top Bar with Matte Two-Tone Palette Switcher
      '<header class="topbar">' +
      '<div class="brand">' +
      '<span class="brand-name">KURSED SERVER</span>' +
      '<span class="brand-rate tabular">1 ทอง = ' + calc.formatTHB(latestBill.rank.goldUnitCents) + ' ฿</span>' +
      '</div>' +
      '<div class="topbar-actions">' +
      '<button type="button" class="btn btn-sm" id="btn-palette-toggle" aria-expanded="' + state.paletteOpen + '">' +
      '<span class="pair-dot" style="background:' + pairSwatchBg(pal.pairHex) + ';"></span>' +
      '<span>' + esc(pal.thaiName) + '</span>' +
      '</button>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-open-drawer="history">ประวัติ</button>' +
      '<button type="button" class="btn btn-icon btn-ghost" data-open-drawer="settings" title="ตั้งค่า & กติกา" aria-label="ตั้งค่า">⚙</button>' +
      renderPalettePopover() +
      '</div>' +
      '</header>' +

      // Row 1: Fast Context Strip (Player ID + 1-Click 6-Rank Bar)
      '<section class="context-strip">' +
      '<input id="inp-pid" type="text" inputmode="numeric" class="input pid-input mono" placeholder="Player ID" value="' + esc(state.playerId) + '" aria-label="Player ID" />' +
      '<div class="rank-strip" role="group" aria-label="เลือกยศลูกค้า">' +
      WH.RANKS.map(function (r) {
        const res = calc.getRank(r.id, settings);
        const on = r.id === state.rankId;
        return '<button type="button" class="rank-pill ' + (on ? 'active' : '') + '" data-rank="' + r.id + '" aria-pressed="' + on + '">' +
          esc(r.shortName) + ' <small class="tabular">' + res.discountPct + '%</small></button>';
      }).join('') +
      '</div>' +
      '</section>' +

      // Row 2: Main Quiet Workspace Card
      '<section class="desk-card">' +
      '<nav class="line-tabs" role="tablist">' +
      '<button type="button" class="line-tab ' + (state.tab === 'gold' ? 'active' : '') + '" data-tab="gold" role="tab" aria-selected="' + (state.tab === 'gold') + '">เติมทอง' + (latestBill.gold.active ? ' <span class="tab-count tabular">' + calc.formatQty(latestBill.gold.grantedGold) + '</span>' : '') + '</button>' +
      '<button type="button" class="line-tab ' + (state.tab === 'kursed' ? 'active' : '') + '" data-tab="kursed" role="tab" aria-selected="' + (state.tab === 'kursed') + '">กาชา ธ.ค.' + (latestBill.kursed.active ? ' <span class="tab-count tabular">' + latestBill.kursed.totalBoxes + '</span>' : '') + '</button>' +
      '<button type="button" class="line-tab ' + (state.tab === 'catalog' ? 'active' : '') + '" data-tab="catalog" role="tab" aria-selected="' + (state.tab === 'catalog') + '">สินค้า &amp; ร้านมาดาม' + (catCount ? ' <span class="tab-count tabular">' + catCount + '</span>' : '') + '</button>' +
      '</nav>' +
      mainTabHtml +
      '</section>' +

      // Row 3: Unified Bill Summary & Command Footer
      '<section class="desk-footer" id="live-footer">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
      '<div class="bill-pills">' + (pills || '<span class="muted" style="font-size:12.5px;">ยังไม่มีรายการในบิล</span>') + '</div>' +
      '<div style="text-align:right;" class="tabular">' +
      '<div style="font-size:21px;font-weight:700;" aria-live="polite">' + calc.formatTHB(latestBill.netTotalCents) + ' ฿</div>' +
      (latestBill.discountTotalCents > 0 ? '<div class="text-ok" style="font-size:11.5px;">ลดแล้ว -' + calc.formatTHB(latestBill.discountTotalCents) + ' ฿</div>' : '') +
      (latestBill.unpricedMadameCount > 0 ? '<div class="text-warn" style="font-size:11.5px;">+' + latestBill.unpricedMadameCount + ' ชิ้นรอราคา</div>' : '') +
      '</div>' +
      '</div>' +
      renderSlipWidget(latestBill) +
      cmdsHtml +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
      '<div style="display:flex;gap:8px;flex:1 1 260px;">' +
      '<button type="button" class="btn btn-primary" style="flex:1;" data-action="copy-all">คัดลอกคำสั่งทั้งหมด</button>' +
      '<button type="button" class="btn" data-action="copy-receipt">ใบเสร็จ</button>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost" data-action="next-customer">ลูกค้าถัดไป</button>' +
      '</div>' +
      '</section>';

    renderDrawer();

    if (focusId) {
      const el = $(focusId);
      if (el) {
        el.focus();
        if (pos !== null && el.type !== 'number' && typeof el.setSelectionRange === 'function') {
          try { el.setSelectionRange(pos, pos); } catch (_) {}
        }
      }
    }
  }

  function softUpdate(src) {
    latestBill = calc.calculateBill(state, settings);
    if (src === 'inp-desk-search') { renderFull('inp-desk-search'); return; }

    function swap(id, html) {
      const cur = $(id); if (!cur) return;
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      const fresh = tmp.querySelector('#' + id);
      if (fresh) cur.innerHTML = fresh.innerHTML;
    }

    if (src === 'inp-gold') swap('live-gold-ans', renderGoldTab(latestBill));
    if (src === 'inp-kursed') swap('live-kursed-ans', renderKursedTab(latestBill));
    if (src === 'inp-slip') swap('live-slip-st', renderSlipWidget(latestBill));

    if (src !== 'inp-slip') {
      const foot = $('live-footer');
      if (foot) {
        const pills = latestBill.lines.map(function (l) {
          return '<span class="bill-pill"><span>' + esc(l.name) + ' · ' + esc(l.qtyLabel) + '</span><button type="button" data-rm="' + esc(l.key) + '">×</button></span>';
        }).join('');
        const cmdsHtml = latestBill.commands.length
          ? '<div class="cmd-strip">' + latestBill.commands.map(function (c, i) {
              return '<div class="cmd-row"><code class="cmd-code">' + esc(c.command) + '</code><button type="button" class="cmd-copy" data-copy-cmd="' + i + '">ก๊อป</button></div>';
            }).join('') + '</div>'
          : '<div class="muted" style="font-size:12px;">ยังไม่มีคำสั่งบอท</div>';

        foot.innerHTML =
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
          '<div class="bill-pills">' + (pills || '<span class="muted" style="font-size:12.5px;">ยังไม่มีรายการในบิล</span>') + '</div>' +
          '<div style="text-align:right;" class="tabular">' +
          '<div style="font-size:21px;font-weight:700;" aria-live="polite">' + calc.formatTHB(latestBill.netTotalCents) + ' ฿</div>' +
          (latestBill.discountTotalCents > 0 ? '<div class="text-ok" style="font-size:11.5px;">ลดแล้ว -' + calc.formatTHB(latestBill.discountTotalCents) + ' ฿</div>' : '') +
          (latestBill.unpricedMadameCount > 0 ? '<div class="text-warn" style="font-size:11.5px;">+' + latestBill.unpricedMadameCount + ' ชิ้นรอราคา</div>' : '') +
          '</div></div>' +
          renderSlipWidget(latestBill) +
          cmdsHtml +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          '<div style="display:flex;gap:8px;flex:1 1 260px;">' +
          '<button type="button" class="btn btn-primary" style="flex:1;" data-action="copy-all">คัดลอกคำสั่งทั้งหมด</button>' +
          '<button type="button" class="btn" data-action="copy-receipt">ใบเสร็จ</button>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost" data-action="next-customer">ลูกค้าถัดไป</button>' +
          '</div>';
      }
    }

    document.querySelectorAll('.line-tab[data-tab="gold"]').forEach(function (t) {
      t.innerHTML = 'เติมทอง' + (latestBill.gold.active ? ' <span class="tab-count tabular">' + calc.formatQty(latestBill.gold.grantedGold) + '</span>' : '');
    });
    document.querySelectorAll('.line-tab[data-tab="kursed"]').forEach(function (t) {
      t.innerHTML = 'กาชา ธ.ค.' + (latestBill.kursed.active ? ' <span class="tab-count tabular">' + latestBill.kursed.totalBoxes + '</span>' : '');
    });
  }

  document.addEventListener('click', function (e) {
    const t = e.target;

    // Palette toggle & pick
    if (t.closest('#btn-palette-toggle')) {
      state.paletteOpen = !state.paletteOpen;
      renderFull();
      return;
    }
    const pickPal = t.closest('[data-pick-palette]');
    if (pickPal) {
      applyPalette(pickPal.getAttribute('data-pick-palette'));
      state.paletteOpen = false;
      renderFull();
      return;
    }
    if (state.paletteOpen && !t.closest('#palette-popover')) {
      state.paletteOpen = false;
      renderFull();
    }

    if (t.id === 'drawer-backdrop' || t.closest('[data-close-drawer]')) {
      state.drawer = null; renderDrawer(); return;
    }
    const od = t.closest('[data-open-drawer]');
    if (od) { state.drawer = od.getAttribute('data-open-drawer'); renderDrawer(); return; }

    const tb = t.closest('[data-tab]'); if (tb) { state.tab = tb.getAttribute('data-tab'); renderFull(); return; }
    const rb = t.closest('[data-rank]'); if (rb) { state.rankId = rb.getAttribute('data-rank'); renderFull(); return; }
    const gp = t.closest('[data-gold-preset]'); if (gp) { state.goldInput = gp.getAttribute('data-gold-preset'); renderFull(); return; }
    const kp = t.closest('[data-kursed-preset]'); if (kp) { state.kursedInput = kp.getAttribute('data-kursed-preset'); renderFull(); return; }
    const dc = t.closest('[data-desk-cat]'); if (dc) { state.deskCat = dc.getAttribute('data-desk-cat'); renderFull(); return; }

    const fs = t.closest('[data-fixed-step]');
    if (fs) {
      const id = fs.getAttribute('data-fixed-step');
      const n = Math.max(0, (Number(state.fixedQty[id]) || 0) + Number(fs.getAttribute('data-delta')));
      if (n === 0) delete state.fixedQty[id]; else state.fixedQty[id] = n;
      renderFull(); return;
    }
    const ms = t.closest('[data-madame-step]');
    if (ms) {
      const c = ms.getAttribute('data-madame-step');
      const n = Math.max(0, (Number(state.madameQty[c]) || 0) + Number(ms.getAttribute('data-delta')));
      if (n === 0) delete state.madameQty[c]; else state.madameQty[c] = n;
      renderFull(); return;
    }
    const mt = t.closest('[data-madame-tap]');
    if (mt) {
      const c = mt.getAttribute('data-madame-tap');
      state.madameQty[c] = (Number(state.madameQty[c]) || 0) + 1;
      renderFull(); return;
    }

    const rm = t.closest('[data-rm]');
    if (rm) {
      const k = rm.getAttribute('data-rm');
      if (k === 'gold') state.goldInput = '';
      else if (k === 'kursed') state.kursedInput = '';
      else if (k.startsWith('fixed:')) delete state.fixedQty[k.slice(6)];
      else if (k.startsWith('madame:')) delete state.madameQty[k.slice(7)];
      renderFull(); return;
    }

    const cc = t.closest('[data-copy-cmd]');
    if (cc && latestBill) {
      const cmd = latestBill.commands[Number(cc.getAttribute('data-copy-cmd'))];
      if (cmd) copyText(cmd.command, cc, 'คัดลอกคำสั่งแล้ว');
      return;
    }

    const sr = t.closest('[data-set-rounding]'); if (sr) { settings.goldRounding = sr.getAttribute('data-set-rounding'); saveSettings(); renderFull(); return; }
    const sb = t.closest('[data-set-basis]'); if (sb) { settings.kursedPromoBasis = sb.getAttribute('data-set-basis'); saveSettings(); renderFull(); return; }

    const rh = t.closest('[data-restore-hist]');
    if (rh) {
      const h = loadHistory()[Number(rh.getAttribute('data-restore-hist'))];
      if (h && h.snapshot) { Object.assign(state, h.snapshot); state.drawer = null; renderFull(); showToast('ดึงบิลเดิมกลับมาแล้ว'); }
      return;
    }
    const ch = t.closest('[data-copy-hist]');
    if (ch) {
      const h = loadHistory()[Number(ch.getAttribute('data-copy-hist'))];
      if (h) copyText(h.commands, ch, 'คัดลอกคำสั่งแล้ว');
      return;
    }

    const ab = t.closest('[data-action]'); if (!ab) return;
    const a = ab.getAttribute('data-action');
    if (a === 'swap-gold') {
      const nxt = state.goldMode === 'thb' ? 'gold' : 'thb';
      if (latestBill.gold.active) state.goldInput = nxt === 'gold' ? String(latestBill.gold.grantedGold) : (latestBill.gold.actualCostCents / 100).toFixed(2).replace(/\.00$/, '');
      state.goldMode = nxt; renderFull();
    } else if (a === 'swap-kursed') {
      const nxt = state.kursedMode === 'boxes' ? 'thb' : 'boxes';
      if (latestBill.kursed.active) state.kursedInput = nxt === 'thb' ? String(Math.round(latestBill.kursed.netTotalCents / 100)) : String(latestBill.kursed.purchasedBoxes);
      state.kursedMode = nxt; renderFull();
    } else if (a === 'toggle-gold-detail') { state.showGoldDetail = !state.showGoldDetail; renderFull(); }
    else if (a === 'toggle-slip') { state.showSlip = !state.showSlip; renderFull(); }
    else if (a === 'clear-gold') { state.goldInput = ''; renderFull(); }
    else if (a === 'clear-kursed') { state.kursedInput = ''; renderFull(); }
    else if (a === 'next-customer') {
      state.playerId = ''; state.goldInput = ''; state.kursedInput = ''; state.fixedQty = {}; state.madameQty = {}; state.slipAmount = ''; state.showSlip = false;
      renderFull(); showToast('พร้อมรับลูกค้าคนถัดไป');
    } else if (a === 'convert-change' && latestBill.slipDiffCents > 0) {
      const ex = latestBill.gold.active ? (latestBill.gold.mode === 'thb' ? latestBill.gold.enteredThbCents : latestBill.gold.actualCostCents) : 0;
      state.goldMode = 'thb';
      state.goldInput = ((ex + latestBill.slipDiffCents) / 100).toFixed(2).replace(/\.00$/, '');
      renderFull(); showToast('แปลงเงินทอนเข้าเติมทองแล้ว');
    } else if (a === 'copy-all') {
      if (latestBill.commands.length) pushHistory(latestBill);
      copyText(latestBill.allCommandsText, ab, 'คัดลอกคำสั่งทั้งหมดแล้ว');
    } else if (a === 'copy-receipt') {
      copyText(latestBill.lines.length ? latestBill.receiptText : '', ab, 'คัดลอกใบเสร็จแล้ว');
    } else if (a === 'fill-madame') {
      settings.madameCategoryPrices = { parasol: 150, moonhat: 180, vhat: 200, bonnet: 180, lace_fan: 120, bow: 90 };
      saveSettings(); renderFull(); showToast('ใส่ราคาตัวอย่างร้านมาดามแล้ว');
    }
  });

  document.addEventListener('input', function (e) {
    const t = e.target;
    if (t.id === 'inp-pid') { state.playerId = t.value; softUpdate('inp-pid'); }
    else if (t.id === 'inp-gold') { state.goldInput = t.value; softUpdate('inp-gold'); }
    else if (t.id === 'inp-kursed') { state.kursedInput = t.value; softUpdate('inp-kursed'); }
    else if (t.id === 'inp-desk-search') { state.deskSearch = t.value; softUpdate('inp-desk-search'); }
    else if (t.id === 'inp-slip') { state.slipAmount = t.value; softUpdate('inp-slip'); }
    else if (t.hasAttribute('data-set-madame')) {
      settings.madameCategoryPrices[t.getAttribute('data-set-madame')] = t.value.trim() === '' ? null : Number(t.value);
      saveSettings(); softUpdate('drawer');
    } else if (t.hasAttribute('data-set-duke')) {
      const v = Number(t.value);
      if (Number.isFinite(v) && v >= 0 && v <= 99) { settings.dukeDiscountPct = v; saveSettings(); softUpdate('drawer'); }
    } else if (t.hasAttribute('data-set-code')) {
      settings.customItemCodes[t.getAttribute('data-set-code')] = t.value.trim();
      saveSettings(); softUpdate('drawer');
    }
  });

  document.addEventListener('change', function (e) {
    const t = e.target;
    if (t.id === 'chk-firstbill') { state.kursedFirstBill = t.checked; renderFull(); }
    else if (t.hasAttribute('data-set-stack')) { settings.stackRankDiscount[t.getAttribute('data-set-stack')] = t.checked; saveSettings(); renderFull(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.drawer) { state.drawer = null; renderDrawer(); }
      else if (state.paletteOpen) { state.paletteOpen = false; renderFull(); }
    } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      state.tab = 'catalog';
      renderFull('inp-desk-search');
      e.preventDefault();
    }
  });

  applyPalette(state.paletteId);
  renderFull();
})();
