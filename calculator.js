(function (global) {
  'use strict';

  const WH = (global.WH = global.WH || {});

  function clampNumber(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function toCents(thb) {
    const n = Number(thb);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(n * 100);
  }

  function formatTHB(cents, showSign) {
    const value = cents / 100;
    const absStr = Math.abs(value).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (cents < 0) return '-' + absStr;
    if (showSign && cents > 0) return '+' + absStr;
    return absStr;
  }

  function formatQty(num) {
    if (!Number.isFinite(num)) return '0';
    if (Math.abs(num - Math.round(num)) < 1e-9) {
      return Math.round(num).toLocaleString('en-US');
    }
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function getRank(rankId, settings) {
    const base =
      WH.RANKS.find(function (r) {
        return r.id === rankId;
      }) || WH.RANKS[0];
    const discountPct =
      base.id === 'duke' && settings && Number.isFinite(Number(settings.dukeDiscountPct))
        ? clampNumber(settings.dukeDiscountPct, 0, 99)
        : base.discountPct;
    const multiplier = (100 - discountPct) / 100;
    const goldUnitCents = Math.round((WH.GOLD_BASE_RATE_CENTS * (100 - discountPct)) / 100);
    return {
      id: base.id,
      name: base.name,
      shortName: base.shortName,
      discountPct: discountPct,
      multiplier: multiplier,
      goldUnitCents: goldUnitCents,
      pending: base.pending,
      pendingNote: base.pendingNote || '',
    };
  }

  function calculateGold(params) {
    const mode = params.mode === 'gold' ? 'gold' : 'thb';
    const discountPct = clampNumber(params.discountPct, 0, 99);
    const roundingMode = params.roundingMode || 'floor';
    const rawInput = Number(params.inputValue);
    const unitCents = Math.round((WH.GOLD_BASE_RATE_CENTS * (100 - discountPct)) / 100);

    if (!Number.isFinite(rawInput) || rawInput <= 0 || unitCents <= 0) {
      return {
        active: false,
        mode: mode,
        unitCents: unitCents,
        exactGold: 0,
        grantedGold: 0,
        enteredThbCents: 0,
        actualCostCents: 0,
        normalPriceCents: 0,
        discountSavedCents: 0,
        remainderCents: 0,
        nextGoldAddCents: 0,
        nextGoldTarget: 0,
        roundingMode: roundingMode,
      };
    }

    if (mode === 'thb') {
      const enteredThbCents = Math.round(rawInput * 100);
      const exactGold = enteredThbCents / unitCents;
      let grantedGold;
      if (roundingMode === 'round') {
        grantedGold = Math.round(exactGold + 1e-9);
      } else if (roundingMode === 'exact') {
        grantedGold = Math.round(exactGold * 100) / 100;
      } else {
        grantedGold = Math.floor(exactGold + 1e-9);
      }

      const actualCostCents = Math.round(grantedGold * unitCents);
      const normalPriceCents = Math.round(grantedGold * WH.GOLD_BASE_RATE_CENTS);
      const discountSavedCents = Math.max(0, normalPriceCents - actualCostCents);
      const remainderCents = enteredThbCents - actualCostCents;
      const nextWholeGold = Math.floor(exactGold + 1e-9) + 1;
      const nextGoldAddCents = Math.max(0, nextWholeGold * unitCents - enteredThbCents);

      return {
        active: true,
        mode: mode,
        unitCents: unitCents,
        exactGold: exactGold,
        grantedGold: grantedGold,
        enteredThbCents: enteredThbCents,
        actualCostCents: actualCostCents,
        normalPriceCents: normalPriceCents,
        discountSavedCents: discountSavedCents,
        remainderCents: remainderCents,
        nextGoldAddCents: nextGoldAddCents,
        nextGoldTarget: nextWholeGold,
        roundingMode: roundingMode,
      };
    }

    // mode === 'gold'
    const grantedGold =
      roundingMode === 'exact'
        ? Math.round(rawInput * 100) / 100
        : Math.floor(rawInput + 1e-9);
    const actualCostCents = Math.round(grantedGold * unitCents);
    const normalPriceCents = Math.round(grantedGold * WH.GOLD_BASE_RATE_CENTS);
    const discountSavedCents = Math.max(0, normalPriceCents - actualCostCents);

    return {
      active: grantedGold > 0,
      mode: mode,
      unitCents: unitCents,
      exactGold: grantedGold,
      grantedGold: grantedGold,
      enteredThbCents: actualCostCents,
      actualCostCents: actualCostCents,
      normalPriceCents: normalPriceCents,
      discountSavedCents: discountSavedCents,
      remainderCents: 0,
      nextGoldAddCents: 0,
      nextGoldTarget: 0,
      roundingMode: roundingMode,
    };
  }

  function calculateKursedSupply(params) {
    const mode = params.mode === 'thb' ? 'thb' : 'boxes';
    const discountPct = clampNumber(params.discountPct, 0, 99);
    const promoBasis = params.promoBasis === 'base' ? 'base' : 'net';
    const isFirstBill = params.isFirstBill !== false;
    const rawInput = Number(params.inputValue);

    const baseUnitCents = WH.KURSED_SUPPLY.basePriceCents;
    // Confirmed: Kursed Supply always applies rank discount
    const unitCents = Math.round((baseUnitCents * (100 - discountPct)) / 100);
    const minBoxesForPromo =
      promoBasis === 'base'
        ? Math.ceil(WH.KURSED_SUPPLY.promoThresholdCents / baseUnitCents)
        : Math.ceil(WH.KURSED_SUPPLY.promoThresholdCents / unitCents);

    if (!Number.isFinite(rawInput) || rawInput <= 0 || unitCents <= 0) {
      return {
        active: false,
        mode: mode,
        unitCents: unitCents,
        baseUnitCents: baseUnitCents,
        promoBasis: promoBasis,
        minBoxesForPromo: minBoxesForPromo,
        purchasedBoxes: 0,
        bonusBoxes: 0,
        totalBoxes: 0,
        enteredThbCents: 0,
        baseTotalCents: 0,
        netTotalCents: 0,
        discountSavedCents: 0,
        remainderCents: 0,
        promoMeasureCents: 0,
        promoQualified: false,
        isFirstBill: isFirstBill,
        remainingForPromoCents: WH.KURSED_SUPPLY.promoThresholdCents,
        boxesNeededForPromo: minBoxesForPromo,
        progressPct: 0,
      };
    }

    let purchasedBoxes;
    let enteredThbCents;
    let netTotalCents;
    let remainderCents;

    if (mode === 'thb') {
      enteredThbCents = Math.round(rawInput * 100);
      purchasedBoxes = Math.floor(enteredThbCents / unitCents + 1e-9);
      netTotalCents = purchasedBoxes * unitCents;
      remainderCents = enteredThbCents - netTotalCents;
    } else {
      purchasedBoxes = Math.floor(rawInput + 1e-9);
      netTotalCents = purchasedBoxes * unitCents;
      enteredThbCents = netTotalCents;
      remainderCents = 0;
    }

    const baseTotalCents = purchasedBoxes * baseUnitCents;
    const discountSavedCents = Math.max(0, baseTotalCents - netTotalCents);
    const promoMeasureCents = promoBasis === 'base' ? baseTotalCents : netTotalCents;
    const promoQualified = promoMeasureCents >= WH.KURSED_SUPPLY.promoThresholdCents;
    const bonusBoxes = promoQualified && isFirstBill ? WH.KURSED_SUPPLY.promoBonusBoxes : 0;
    const totalBoxes = purchasedBoxes + bonusBoxes;
    const remainingForPromoCents = Math.max(0, WH.KURSED_SUPPLY.promoThresholdCents - promoMeasureCents);
    const boxesNeededForPromo = Math.max(0, minBoxesForPromo - purchasedBoxes);
    const progressPct = Math.min(100, Math.round((promoMeasureCents / WH.KURSED_SUPPLY.promoThresholdCents) * 100));

    return {
      active: purchasedBoxes > 0,
      mode: mode,
      unitCents: unitCents,
      baseUnitCents: baseUnitCents,
      promoBasis: promoBasis,
      minBoxesForPromo: minBoxesForPromo,
      purchasedBoxes: purchasedBoxes,
      bonusBoxes: bonusBoxes,
      totalBoxes: totalBoxes,
      enteredThbCents: enteredThbCents,
      baseTotalCents: baseTotalCents,
      netTotalCents: netTotalCents,
      discountSavedCents: discountSavedCents,
      remainderCents: remainderCents,
      promoMeasureCents: promoMeasureCents,
      promoQualified: promoQualified,
      isFirstBill: isFirstBill,
      remainingForPromoCents: remainingForPromoCents,
      boxesNeededForPromo: boxesNeededForPromo,
      progressPct: progressPct,
    };
  }

  function getFixedItemPricing(item, rank, settings) {
    const allowDiscount = !item.discountLocked && !!(settings.stackRankDiscount && settings.stackRankDiscount[item.id]);
    const unitCents = allowDiscount
      ? Math.round((item.basePriceCents * (100 - rank.discountPct)) / 100)
      : item.basePriceCents;
    const customCode =
      item.codePending && settings.customItemCodes && settings.customItemCodes[item.id]
        ? String(settings.customItemCodes[item.id]).trim()
        : '';
    const resolvedCode = item.codePending ? customCode : item.itemCode;
    return {
      allowDiscount: allowDiscount,
      unitCents: unitCents,
      baseUnitCents: item.basePriceCents,
      resolvedCode: resolvedCode,
      isCodeMissing: !resolvedCode,
    };
  }

  function getMadameCategoryPricing(categoryId, rank, settings) {
    const rawPrice =
      settings.madameCategoryPrices && settings.madameCategoryPrices[categoryId];
    if (rawPrice === null || rawPrice === undefined || rawPrice === '' || !Number.isFinite(Number(rawPrice)) || Number(rawPrice) <= 0) {
      return {
        hasPrice: false,
        baseUnitCents: null,
        unitCents: null,
      };
    }
    const baseUnitCents = Math.round(Number(rawPrice) * 100);
    const unitCents = Math.round((baseUnitCents * (100 - rank.discountPct)) / 100);
    return {
      hasPrice: true,
      baseUnitCents: baseUnitCents,
      unitCents: unitCents,
    };
  }

  function getMadameItemPricing(itemCode, categoryId, rank, settings) {
    const itemOverride =
      settings.madameItemPrices && settings.madameItemPrices[itemCode];
    if (
      itemOverride !== null &&
      itemOverride !== undefined &&
      itemOverride !== '' &&
      Number.isFinite(Number(itemOverride)) &&
      Number(itemOverride) > 0
    ) {
      const baseUnitCents = Math.round(Number(itemOverride) * 100);
      const unitCents = Math.round((baseUnitCents * (100 - rank.discountPct)) / 100);
      return {
        hasPrice: true,
        isOverride: true,
        baseUnitCents: baseUnitCents,
        unitCents: unitCents,
      };
    }
    const catPricing = getMadameCategoryPricing(categoryId, rank, settings);
    return {
      hasPrice: catPricing.hasPrice,
      isOverride: false,
      baseUnitCents: catPricing.baseUnitCents,
      unitCents: catPricing.unitCents,
    };
  }

  function calculateBill(state, settings) {
    const rank = getRank(state.rankId, settings);
    const playerIdClean = String(state.playerId || '').trim();
    const playerToken = playerIdClean || '[playerid]';

    const gold = calculateGold({
      mode: state.goldMode,
      inputValue: state.goldInput,
      discountPct: rank.discountPct,
      roundingMode: settings.goldRounding,
    });

    const kursed = calculateKursedSupply({
      mode: state.kursedMode,
      inputValue: state.kursedInput,
      discountPct: rank.discountPct,
      promoBasis: settings.kursedPromoBasis || 'net',
      isFirstBill: state.kursedFirstBill,
    });

    const lines = [];
    const commands = [];
    const warnings = [];

    let baseTotalCents = 0;
    let netTotalCents = 0;
    let discountTotalCents = 0;
    let unpricedMadameCount = 0;

    // 1. Gold line
    if (gold.active && gold.grantedGold > 0) {
      // In THB transfer mode, bill shows actual gold value, and tracks transfer remainder transparently
      const lineNetCents = gold.mode === 'thb' ? gold.enteredThbCents : gold.actualCostCents;
      const lineBaseCents = gold.normalPriceCents + (gold.mode === 'thb' && gold.remainderCents > 0 ? gold.remainderCents : 0);
      baseTotalCents += lineBaseCents;
      netTotalCents += lineNetCents;
      discountTotalCents += gold.discountSavedCents;

      let meta = formatQty(gold.grantedGold) + ' ทอง × ' + formatTHB(gold.unitCents) + ' ฿';
      if (gold.mode === 'thb' && gold.remainderCents !== 0) {
        meta += ' · เศษ ' + formatTHB(gold.remainderCents, true) + ' ฿';
      }

      lines.push({
        key: 'gold',
        kind: 'gold',
        name: 'เติมทอง',
        code: 'gold',
        qtyLabel: formatQty(gold.grantedGold) + ' ทอง',
        meta: meta,
        baseCents: lineBaseCents,
        netCents: lineNetCents,
        hasPrice: true,
      });

      const cmdGoldAmt =
        Math.abs(gold.grantedGold - Math.round(gold.grantedGold)) < 1e-9
          ? String(Math.round(gold.grantedGold))
          : gold.grantedGold.toFixed(2);

      commands.push({
        key: 'gold',
        type: 'gold',
        command: WH.BOT_PREFIX + ' givemoney ' + playerToken + ' gold ' + cmdGoldAmt,
        label: 'เติมทอง ' + formatQty(gold.grantedGold) + ' ทอง',
        missingCode: false,
      });
    }

    // 2. Kursed Supply line
    if (kursed.active && kursed.purchasedBoxes > 0) {
      baseTotalCents += kursed.baseTotalCents;
      netTotalCents += kursed.netTotalCents;
      discountTotalCents += kursed.discountSavedCents;

      let meta =
        kursed.purchasedBoxes +
        ' กล่อง × ' +
        formatTHB(kursed.unitCents) +
        ' ฿' +
        (rank.discountPct > 0 ? ' (ลด ' + rank.discountPct + '%)' : '') +
        (kursed.bonusBoxes > 0 ? ' · แถมฟรี +' + kursed.bonusBoxes + ' กล่อง' : '');

      lines.push({
        key: 'kursed',
        kind: 'kursed',
        name: WH.KURSED_SUPPLY.name,
        code: WH.KURSED_SUPPLY.itemCode,
        qtyLabel:
          kursed.bonusBoxes > 0
            ? kursed.totalBoxes + ' กล่อง (ซื้อ ' + kursed.purchasedBoxes + ' + แถม ' + kursed.bonusBoxes + ')'
            : kursed.purchasedBoxes + ' กล่อง',
        meta: meta,
        baseCents: kursed.baseTotalCents,
        netCents: kursed.netTotalCents,
        hasPrice: true,
      });

      commands.push({
        key: 'kursed',
        type: 'item',
        command: WH.BOT_PREFIX + ' giveitem ' + playerToken + ' ' + WH.KURSED_SUPPLY.itemCode + ' ' + kursed.totalBoxes,
        label: 'KURSED SUPPLY รวม ' + kursed.totalBoxes + ' กล่อง',
        missingCode: false,
      });
    }

    // 3. Fixed items
    WH.FIXED_ITEMS.forEach(function (item) {
      const qty = Math.floor(Number((state.fixedQty && state.fixedQty[item.id]) || 0));
      if (qty <= 0) return;

      const pricing = getFixedItemPricing(item, rank, settings);
      const lineBaseCents = pricing.baseUnitCents * qty;
      const lineNetCents = pricing.unitCents * qty;
      baseTotalCents += lineBaseCents;
      netTotalCents += lineNetCents;
      discountTotalCents += Math.max(0, lineBaseCents - lineNetCents);

      const codeForCmd = pricing.resolvedCode || '<' + (item.codePlaceholder || 'รหัส_' + item.id) + '>';
      if (pricing.isCodeMissing) {
        warnings.push('ยังไม่ได้ยืนยันรหัสไอเทมของ "' + item.name + '"');
      }

      lines.push({
        key: 'fixed:' + item.id,
        kind: 'fixed',
        itemId: item.id,
        name: item.name,
        code: pricing.resolvedCode || 'รอยืนยันรหัส',
        qtyLabel: qty + ' ชิ้น',
        meta:
          qty +
          ' × ' +
          formatTHB(pricing.unitCents) +
          ' ฿' +
          (pricing.allowDiscount && rank.discountPct > 0 ? ' (ลด ' + rank.discountPct + '%)' : ''),
        baseCents: lineBaseCents,
        netCents: lineNetCents,
        hasPrice: true,
      });

      commands.push({
        key: 'fixed:' + item.id,
        type: 'item',
        command: WH.BOT_PREFIX + ' giveitem ' + playerToken + ' ' + codeForCmd + ' ' + qty,
        label: item.name + ' × ' + qty,
        missingCode: pricing.isCodeMissing,
      });
    });

    // 4. Madame Shop items
    WH.MADAME_CATEGORIES.forEach(function (cat) {
      cat.items.forEach(function (item) {
        const qty = Math.floor(Number((state.madameQty && state.madameQty[item.code]) || 0));
        if (qty <= 0) return;

        const info = WH.MADAME_ITEM_MAP[item.code];
        const itemPricing = getMadameItemPricing(item.code, cat.id, rank, settings);
        let lineBaseCents = 0;
        let lineNetCents = 0;

        if (itemPricing.hasPrice) {
          lineBaseCents = itemPricing.baseUnitCents * qty;
          lineNetCents = itemPricing.unitCents * qty;
          baseTotalCents += lineBaseCents;
          netTotalCents += lineNetCents;
          discountTotalCents += Math.max(0, lineBaseCents - lineNetCents);
        } else {
          unpricedMadameCount += qty;
        }

        lines.push({
          key: 'madame:' + item.code,
          kind: 'madame',
          itemCode: item.code,
          name: info.displayName,
          code: item.code,
          qtyLabel: qty + ' ชิ้น',
          meta: itemPricing.hasPrice
            ? qty + ' × ' + formatTHB(itemPricing.unitCents) + ' ฿' + (rank.discountPct > 0 ? ' (ลด ' + rank.discountPct + '%)' : '')
            : 'รอระบุราคาฐาน (' + cat.name + ')',
          baseCents: lineBaseCents,
          netCents: lineNetCents,
          hasPrice: itemPricing.hasPrice,
        });

        commands.push({
          key: 'madame:' + item.code,
          type: 'item',
          command: WH.BOT_PREFIX + ' giveitem ' + playerToken + ' ' + item.code + ' ' + qty,
          label: info.displayName + ' × ' + qty,
          missingCode: false,
        });
      });
    });

    if (lines.length > 0 && !playerIdClean) {
      warnings.unshift('ยังไม่ได้กรอก Player ID — คำสั่งจะใช้ [playerid] แทนชั่วคราว');
    }

    if (unpricedMadameCount > 0) {
      warnings.push('มีสินค้าร้านมาดาม ' + unpricedMadameCount + ' ชิ้นที่ยังไม่ได้กำหนดราคาฐาน');
    }

    // Slip check calculation
    const slipCents = toCents(state.slipAmount);
    const hasSlip = slipCents > 0;
    const slipDiffCents = hasSlip ? slipCents - netTotalCents : 0;
    const slipOverpaidGold =
      hasSlip && slipDiffCents > 0
        ? calculateGold({
            mode: 'thb',
            inputValue: slipDiffCents / 100,
            discountPct: rank.discountPct,
            roundingMode: settings.goldRounding,
          })
        : null;

    // Receipt text for Discord customer reply
    const receiptLines = [
      'สรุปรายการสั่งซื้อ' + (playerIdClean ? ' (ID: ' + playerIdClean + ')' : ''),
      'ยศ: ' + rank.name + ' (ส่วนลด ' + rank.discountPct + '%)',
      '--------------------------------',
    ];
    lines.forEach(function (line, idx) {
      const priceText = line.hasPrice ? formatTHB(line.netCents) + ' บาท' : 'รอยืนยันราคา';
      receiptLines.push(idx + 1 + '. ' + line.name + ' — ' + line.qtyLabel + ' (' + priceText + ')');
    });
    receiptLines.push('--------------------------------');
    if (discountTotalCents > 0) {
      receiptLines.push('ส่วนลดยศรวม: -' + formatTHB(discountTotalCents) + ' บาท');
    }
    receiptLines.push(
      'ยอดสุทธิ: ' +
        formatTHB(netTotalCents) +
        ' บาท' +
        (unpricedMadameCount > 0 ? ' (+ ร้านมาดามรอยืนยันราคา)' : '')
    );
    if (hasSlip) {
      receiptLines.push('ยอดโอนตามสลิป: ' + formatTHB(slipCents) + ' บาท');
      if (slipDiffCents > 0) {
        receiptLines.push('โอนเกิน: +' + formatTHB(slipDiffCents) + ' บาท');
      } else if (slipDiffCents < 0) {
        receiptLines.push('โอนขาด: ' + formatTHB(slipDiffCents) + ' บาท');
      }
    }

    return {
      rank: rank,
      playerId: playerIdClean,
      gold: gold,
      kursed: kursed,
      lines: lines,
      commands: commands,
      warnings: warnings,
      baseTotalCents: baseTotalCents,
      discountTotalCents: discountTotalCents,
      netTotalCents: netTotalCents,
      unpricedMadameCount: unpricedMadameCount,
      hasSlip: hasSlip,
      slipCents: slipCents,
      slipDiffCents: slipDiffCents,
      slipOverpaidGold: slipOverpaidGold,
      allCommandsText: commands
        .map(function (c) {
          return c.command;
        })
        .join('\n'),
      receiptText: receiptLines.join('\n'),
    };
  }

  WH.calc = {
    toCents: toCents,
    formatTHB: formatTHB,
    formatQty: formatQty,
    getRank: getRank,
    calculateGold: calculateGold,
    calculateKursedSupply: calculateKursedSupply,
    getFixedItemPricing: getFixedItemPricing,
    getMadameCategoryPricing: getMadameCategoryPricing,
    getMadameItemPricing: getMadameItemPricing,
    calculateBill: calculateBill,
  };
})(typeof window !== 'undefined' ? window : globalThis);
