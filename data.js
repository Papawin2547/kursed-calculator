(function (global) {
  'use strict';

  const WH = (global.WH = global.WH || {});

  WH.BOT_PREFIX = '@WingHorizon#4704';
  WH.GOLD_BASE_RATE_CENTS = 200; // 2.00 THB per 1 gold

  WH.RANKS = [
    {
      id: 'baron',
      name: 'Baron & Baroness',
      shortName: 'Baron',
      discountPct: 0,
      pending: false,
    },
    {
      id: 'earl',
      name: 'Earl & Countess',
      shortName: 'Earl',
      discountPct: 5,
      pending: false,
    },
    {
      id: 'viscount',
      name: 'Viscount & Viscountess',
      shortName: 'Viscount',
      discountPct: 5,
      pending: false,
    },
    {
      id: 'marquess',
      name: 'Marquess & Marchioness',
      shortName: 'Marquess',
      discountPct: 10,
      pending: false,
    },
    {
      id: 'duke',
      name: 'Duke & Duchess',
      shortName: 'Duke',
      discountPct: 12,
      pending: true,
      pendingNote: 'รอยืนยันจากต้นฉบับที่เขียน "12"',
    },
    {
      id: 'prince',
      name: 'Prince & Princess',
      shortName: 'Prince',
      discountPct: 15,
      pending: false,
    },
  ];

  WH.KURSED_SUPPLY = {
    id: 'kursed_supply',
    name: 'KURSED SUPPLY (ธ.ค.)',
    itemCode: 'kursed_supply2',
    basePriceCents: 1000, // 10.00 THB / box
    promoThresholdCents: 200000, // 2,000.00 THB in 1 bill
    promoBonusBoxes: 15,
    promoNote: 'ซื้อขั้นต่ำ 2,000 บาท ใน 1 บิล (บิลแรกเท่านั้น ห้ามสะสมบิล) แถมฟรี 15 กล่อง · 1 คนต่อ 1 สิทธิ์',
  };

  WH.FIXED_ITEMS = [
    {
      id: 'vip1',
      name: 'VIP1',
      subtitle: 'แพ็กเกจ VIP 30 วัน',
      itemCode: 'vip_30_day',
      codePending: false,
      basePriceCents: 34500,
      discountLocked: false,
      discountPending: true,
    },
    {
      id: 'vip2',
      name: 'VIP2',
      subtitle: 'แพ็กเกจ VIP Plus 30 วัน',
      itemCode: 'vip_30_day_p',
      codePending: false,
      basePriceCents: 54500,
      discountLocked: false,
      discountPending: true,
    },
    {
      id: 'ck',
      name: 'CK',
      subtitle: 'รีเซ็ตตัวละคร (ไม่ร่วมส่วนลดยศ)',
      itemCode: '',
      codePlaceholder: 'ck_item_pending',
      codePending: true,
      basePriceCents: 35000,
      discountLocked: true, // Confirmed: no rank discount
      discountPending: false,
    },
    {
      id: 'audio_player',
      name: 'เครื่องเล่นเสียง',
      subtitle: 'ไอเทมเครื่องเล่นเสียง',
      itemCode: '',
      codePlaceholder: 'audio_player_pending',
      codePending: true,
      basePriceCents: 50000,
      discountLocked: false,
      discountPending: true,
    },
    {
      id: 'plastic_surgery',
      name: 'ศัลยกรรม',
      subtitle: 'บัตร/ไอเทมศัลยกรรม',
      itemCode: '',
      codePlaceholder: 'surgery_pending',
      codePending: true,
      basePriceCents: 49900,
      discountLocked: false,
      discountPending: true,
    },
  ];

  WH.MADAME_CATEGORIES = [
    {
      id: 'parasol',
      name: 'ร่ม',
      englishName: 'Parasol',
      items: [
        { code: 'parasol_blue', color: 'น้ำเงิน', swatch: '#2B5EA7' },
        { code: 'parasol_green', color: 'เขียว', swatch: '#2E7D56' },
        { code: 'parasol_black', color: 'ดำ', swatch: '#202124' },
        { code: 'parasol_red', color: 'แดง', swatch: '#B83333' },
      ],
    },
    {
      id: 'moonhat',
      name: 'หมวกลูกไม้ทรงเอียง',
      englishName: 'Moon Hat',
      items: [
        { code: 'moonhat_black', color: 'ดำ', swatch: '#202124' },
        { code: 'moonhat_blue', color: 'ฟ้าอมเทา', swatch: '#7A99AC' },
        { code: 'moonhat_pink', color: 'ชมพู', swatch: '#E29AB0' },
        { code: 'moonhat_purple', color: 'ม่วง', swatch: '#7B5EA7' },
        { code: 'moonhat_white', color: 'ขาว', swatch: '#F5F5F4', lightSwatch: true },
      ],
    },
    {
      id: 'vhat',
      name: 'หมวกลูกไม้ปีกกว้าง',
      englishName: 'Wide Lace Hat',
      items: [
        { code: 'vhat_black', color: 'ดำ', swatch: '#202124' },
        { code: 'vhat_blackred', color: 'ดำแดง', swatch: 'linear-gradient(135deg, #202124 50%, #B83333 50%)' },
        { code: 'vhat_white', color: 'ขาว', swatch: '#F5F5F4', lightSwatch: true },
        { code: 'vhat_whitered', color: 'ขาวแดง', swatch: 'linear-gradient(135deg, #F5F5F4 50%, #B83333 50%)', lightSwatch: true },
      ],
    },
    {
      id: 'bonnet',
      name: 'หมวกบอนเน็ต',
      englishName: 'Bonnet',
      items: [
        { code: 'bonnet_beige', color: 'เบจ', variant: 'รุ่น 1', swatch: '#D6C2A3', lightSwatch: true },
        { code: 'bonnet_black', color: 'ดำ', variant: 'รุ่น 1', swatch: '#202124' },
        { code: 'bonnet_blue', color: 'ฟ้า', variant: 'รุ่น 1', swatch: '#6BA6D4' },
        { code: 'bonnet_pink', color: 'ชมพู', variant: 'รุ่น 1', swatch: '#E29AB0' },
        { code: 'bonnet_red', color: 'แดง', variant: 'รุ่น 1', swatch: '#B83333' },
        { code: 'bonnet_white', color: 'ขาว', variant: 'รุ่น 1', swatch: '#F5F5F4', lightSwatch: true },
        { code: 'bonnet2_black', color: 'ดำ', variant: 'รุ่น 2', swatch: '#202124' },
        { code: 'bonnet2_cream', color: 'ครีม', variant: 'รุ่น 2', swatch: '#F2E7CE', lightSwatch: true },
        { code: 'bonnet2_red', color: 'แดง', variant: 'รุ่น 2', swatch: '#B83333' },
        { code: 'bonnet2_white', color: 'ขาว', variant: 'รุ่น 2', swatch: '#F5F5F4', lightSwatch: true },
        { code: 'bonnet3_black', color: 'ดำ', variant: 'รุ่น 3', swatch: '#202124' },
        { code: 'bonnet3_pink', color: 'ชมพู', variant: 'รุ่น 3', swatch: '#E29AB0' },
      ],
    },
    {
      id: 'lace_fan',
      name: 'พัดลูกไม้',
      englishName: 'Lace Fan',
      items: [
        { code: 'lace_fan_blue', color: 'ฟ้า', swatch: '#6BA6D4' },
        { code: 'lace_fan_green', color: 'เขียว', swatch: '#3C8C66' },
        { code: 'lace_fan_pink', color: 'ชมพู', swatch: '#E29AB0' },
        { code: 'lace_fan_purple', color: 'ม่วง', swatch: '#7B5EA7' },
      ],
    },
    {
      id: 'bow',
      name: 'โบว์',
      englishName: 'Bow',
      items: [
        { code: 'bow_black', color: 'ดำ', swatch: '#202124' },
        { code: 'bow_blue', color: 'ฟ้า', swatch: '#6BA6D4' },
        { code: 'bow_pink', color: 'ชมพู', swatch: '#E29AB0' },
        { code: 'bow_red', color: 'แดง', swatch: '#B83333' },
        { code: 'bow_white', color: 'ขาว', swatch: '#F5F5F4', lightSwatch: true },
      ],
    },
  ];

  // Flat lookup map for all Madame Shop items
  WH.MADAME_ITEM_MAP = {};
  WH.MADAME_CATEGORIES.forEach(function (cat) {
    cat.items.forEach(function (item) {
      WH.MADAME_ITEM_MAP[item.code] = {
        code: item.code,
        color: item.color,
        variant: item.variant || '',
        swatch: item.swatch,
        lightSwatch: !!item.lightSwatch,
        categoryId: cat.id,
        categoryName: cat.name,
        displayName: cat.name + ' (' + item.color + (item.variant ? ' · ' + item.variant : '') + ')',
      };
    });
  });

  WH.DEFAULT_SETTINGS = {
    goldRounding: 'floor', // 'floor' | 'round' | 'exact'
    kursedPromoBasis: 'net', // 'net' (หลังลดยศ >= 2,000฿) | 'base' (ก่อนลด / ครบ 200 กล่อง)
    dukeDiscountPct: 12,
    stackRankDiscount: {
      vip1: false,
      vip2: false,
      audio_player: false,
      plastic_surgery: false,
    },
    customItemCodes: {
      ck: '',
      audio_player: '',
      plastic_surgery: '',
    },
    // Base price in THB (null = pending confirmation)
    madameCategoryPrices: {
      parasol: null,
      moonhat: null,
      vhat: null,
      bonnet: null,
      lace_fan: null,
      bow: null,
    },
    // Optional per-item base price override (e.g., bonnet2_black vs bonnet_black)
    madameItemPrices: {},
  };

  WH.MATTE_PALETTES = [
    // 4 Light Matte Two-Tone Pairs
    {
      id: 'linen-terracotta',
      mode: 'light',
      name: 'Linen & Terracotta',
      thaiName: 'ลินิน · ดินเผา',
      pairHex: ['#F5F1EA', '#B35C44'],
      desc: 'อบอุ่น เรียบหรู สบายตา',
    },
    {
      id: 'concrete-sage',
      mode: 'light',
      name: 'Concrete & Sage',
      thaiName: 'ปูนเปลือย · เซจ',
      pairHex: ['#EFF1EE', '#526E5B'],
      desc: 'มินิมอลนอร์ดิก เขียวหม่น',
    },
    {
      id: 'cloud-ceramic',
      mode: 'light',
      name: 'Cloud & Ceramic',
      thaiName: 'หมอก · เซรามิก',
      pairHex: ['#F1F4F8', '#406494'],
      desc: 'โทนเย็น สะอาดตาแบบงานระบบ',
    },
    {
      id: 'paper-ink',
      mode: 'light',
      name: 'Paper & Ink',
      thaiName: 'กระดาษ · หมึกดำ',
      pairHex: ['#EFECE6', '#2B2926'],
      desc: 'มินิมอลขาว-ดำแมต ลดแสงสะท้อน',
    },
    // 4 Dark Matte Two-Tone Pairs
    {
      id: 'obsidian-champagne',
      mode: 'dark',
      name: 'Obsidian & Champagne',
      thaiName: 'ชาร์โคล · แชมเปญ',
      pairHex: ['#161618', '#CFA355'],
      desc: 'ดาร์กแมตทองด้าน เอกลักษณ์ KURSED SERVER',
    },
    {
      id: 'alpine-brass',
      mode: 'dark',
      name: 'Alpine & Brass',
      thaiName: 'สนเข้ม · ทองเหลือง',
      pairHex: ['#141A17', '#C9A86A'],
      desc: 'เขียวสนเข้มคู่ทองเหลืองด้าน',
    },
    {
      id: 'slate-periwinkle',
      mode: 'dark',
      name: 'Slate & Periwinkle',
      thaiName: 'สเลต · ฟ้าหม่น',
      pairHex: ['#161920', '#8CA6D9'],
      desc: 'เทาอมฟ้า ทำงานกลางคืนสบายตา',
    },
    {
      id: 'espresso-clay',
      mode: 'dark',
      name: 'Espresso & Clay',
      thaiName: 'เอสเปรสโซ · ดินเผา',
      pairHex: ['#1B1816', '#D2846A'],
      desc: 'น้ำตาลเข้มวาบิซาบิ คู่ดินเผาอ่อน',
    },
  ];

  WH.cloneDefaultSettings = function () {
    return JSON.parse(JSON.stringify(WH.DEFAULT_SETTINGS));
  };
})(typeof window !== 'undefined' ? window : globalThis);
