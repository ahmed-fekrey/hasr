import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Caption, Closing, CopyButton, FileButton, FileCard, Header, Link, NavLink, Route, Routes, useCurrentPath, useLocalState } from './kit';

type RoomType = 'غرفة' | 'ريسبشن' | 'مطبخ' | 'حمام' | 'طرقة' | 'بلكونة';
const TYPES: RoomType[] = ['غرفة', 'ريسبشن', 'مطبخ', 'حمام', 'طرقة', 'بلكونة'];
const WET: RoomType[] = ['مطبخ', 'حمام'];

type Room = { id: string; name: string; type: RoomType; l: string; w: string; open: string; ow: string; sk: boolean };
type Settings = {
    h: string; thick: string; brickLen: string; shared: string; bl: string; bw: string; bh: string;
    joint: string; waste: string; coats: string; puttyCoats: string; primerFaces: string; cover: string; ceiling: boolean; wetH: string; skirtH: string;
    wBrick: string; wMortar: string; wPlaster: string; wPaint: string; wPutty: string; wPrimer: string; wFloor: string; wWall: string;
};
type Prices = { brick: string; mortar: string; plaster: string; ceiling: string; paint: string; putty: string; primer: string; floor: string; wall: string };

type SheetRow = {
    key: string; name: string; unit: string; qty: string; wastePct: number;
    f1: string; f2: string; priceLabel: string; price: string; cost: number;
};
type SheetItem = {
    key: string; name: string; unit?: string; qty?: string; price?: string; cost: number;
    subLines?: { name: string; value: React.ReactNode }[];
    f1?: string; f2?: string; priceLabel?: string; children?: SheetRow[];
    groupTotal?: number; groupIncomplete?: boolean; sumLine?: string; priceKey?: string; baseNote?: string;
    hidePrice?: boolean; ownQty?: string; ownWastePct?: number;
};
type SupPrice = { id: string; material: string; unit: string; price: string; date: string };
type Supplier = {
    id: string; name: string; type: string; cat: string; phone: string; place: string; link: string;
    core: boolean; prices: SupPrice[];
};
type Store = { v: number; rooms: Room[]; s: Settings; p: Prices; sup: Supplier[]; fin: Record<string, string> };

const DEFAULT_SETTINGS: Settings = {
    h: '3.00', thick: '0.12', brickLen: '', shared: '0', bl: '25', bw: '12', bh: '6', joint: '1.0',
    waste: '5', coats: '2', puttyCoats: '2', primerFaces: '1', cover: '10', ceiling: true, wetH: '2.10', skirtH: '0.10',
    wBrick: '5', wMortar: '5', wPlaster: '5', wPaint: '5', wPutty: '5', wPrimer: '5', wFloor: '5', wWall: '5',
};
const DEFAULT_PRICES: Prices = { brick: '', mortar: '', plaster: '', ceiling: '', paint: '', putty: '', primer: '', floor: '', wall: '' };

/* الموردين: سجل بيكتبه هو، مفيش أي بيانات جاهزة */
/* أقسام الموردين: كل مورد لازم يكون في قسم واحد */
const SUP_CATS = [
    { key: 'cement', label: 'أسمنت وحديد' },
    { key: 'sand', label: 'رمل وزلط' },
    { key: 'brick', label: 'طوب' },
    { key: 'tiles', label: 'بلاط وسيراميك' },
    { key: 'plumb', label: 'سباكة' },
    { key: 'elec', label: 'كهربا' },
    { key: 'paint', label: 'دهانات' },
    { key: 'gypsum', label: 'جبس وأسقف' },
    { key: 'insul', label: 'عزل' },
    { key: 'tools', label: 'أدوات ومعدات' },
];
const SUP_CAT_KEYS = SUP_CATS.map((c) => c.key);
/* الموردين القدام كان عندهم «نوع» بدل القسم، بنحوّله هنا */
const TYPE_TO_CAT: Record<string, string> = {
    'أسمنت': 'cement', 'حديد': 'cement', 'رمل': 'sand', 'زلط': 'sand', 'طوب': 'brick',
    'بلاط': 'tiles', 'سيراميك': 'tiles', 'سباكة': 'plumb', 'كهربا': 'elec', 'دهانات': 'paint',
    'جبس': 'gypsum', 'عزل': 'insul', 'أدوات': 'tools', 'معدات': 'tools',
};
const catLabel = (key: string) => {
    const hit = SUP_CATS.filter((c) => c.key === key)[0];
    return hit ? hit.label : 'من غير قسم';
};
const normCat = (x: any) => {
    const c = String((x && x.cat) || '');
    if (SUP_CAT_KEYS.indexOf(c) !== -1) return c;
    return TYPE_TO_CAT[String((x && x.type) || '')] || '';
};
const SUP_UNITS = ['م²', 'م³', 'شيكارة', 'طن', 'ألف طوبة', 'م.ط', 'لفة'];

/* موردين احصرلى: قائمة ثابتة بتتحمّل من catalog.json في الريبو، مش بتتعدل من هنا */
const CATALOG_KEY = 'takeoff.catalog';
type CatalogEntry = {
    id: string; name: string; cat: string; phone: string; place: string; link: string;
    core: boolean; prices: SupPrice[]; fromCatalog: true;
};
function normCatalog(input: any): CatalogEntry[] {
    const list = Array.isArray(input) ? input : (input && Array.isArray(input.suppliers) ? input.suppliers : []);
    return list.filter((x: any) => x && typeof x === 'object').map((x: any, i: number) => {
        const mats = Array.isArray(x.materials) ? x.materials : [];
        const prices: SupPrice[] = mats.map((m: any, j: number) => ({
            id: 'cp' + i + '-' + j,
            material: String((m && m.material) || ''),
            unit: String((m && m.unit) || ''),
            price: String((m && m.price) || ''),
            date: String((m && m.date) || ''),
        }));
        return {
            id: 'cat-' + String(x.id || i),
            name: String(x.name || ''),
            cat: normCat(x),
            phone: String(x.phone || ''),
            place: String(x.place || ''),
            link: String(x.link || ''),
            core: false,
            prices,
            fromCatalog: true as true,
        };
    }).filter((x: CatalogEntry) => x.name.trim());
}
function readCatalogCache(): CatalogEntry[] {
    try {
        const raw = localStorage.getItem(CATALOG_KEY);
        if (!raw) return [];
        const obj = JSON.parse(raw);
        return normCatalog(obj && obj.list ? obj.list : obj);
    } catch (e) {
        return [];
    }
}
/* تشطيب: بنود وأسعار من صفحة شطبلي، بتتحمّل من finishing.json */
const FIN_KEY = 'takeoff.finishing';
type FinItem = { id: string; name: string; basis: string; unit: string; price: number; waste: number };
type FinTrade = { key: string; name: string; items: FinItem[] };
type FinData = { title: string; priceLabel: string; priceDate: string; trades: FinTrade[]; excluded: string[] };
function normFinData(input: any): FinData | null {
    if (!input || !Array.isArray(input.trades)) return null;
    const trades: FinTrade[] = input.trades
        .filter((t: any) => t && Array.isArray(t.items))
        .map((t: any) => ({
            key: String(t.key || ''),
            name: String(t.name || ''),
            items: t.items.filter((i: any) => i && i.name).map((i: any) => ({
                id: String(i.id || ''),
                name: String(i.name || ''),
                basis: String(i.basis || ''),
                unit: String(i.unit || ''),
                price: Number(i.price) || 0,
                waste: Number(i.waste) || 0,
            })),
        }))
        .filter((t: FinTrade) => t.items.length > 0);
    if (!trades.length) return null;
    return {
        title: String(input.title || 'تشطيب'),
        priceLabel: String(input.priceLabel || ''),
        priceDate: String(input.priceDate || ''),
        trades,
        excluded: Array.isArray(input.excluded) ? input.excluded.map((x: any) => String(x)) : [],
    };
}
function readFinCache(): FinData | null {
    try {
        const raw = localStorage.getItem(FIN_KEY);
        if (!raw) return null;
        return normFinData(JSON.parse(raw));
    } catch (e) {
        return null;
    }
}

/* تحية حسب الوقت، عشان الرسالة ما تقولش «مساء الخير» الساعة ٨ الصبح */
function hello(): string {
    const h = new Date().getHours();
    if (h >= 4 && h < 12) return 'صباح الخير';
    if (h >= 12 && h < 18) return 'مساء الخير';
    return 'مساء الخير';
}
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function todayISO(): string {
    const d = new Date();
    const two = (n: number) => (n < 10 ? '0' + n : String(n));
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
}
function showDate(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (!isFinite(d.getTime())) return iso;
    if (iso === todayISO()) return 'اليوم';
    return d.getDate() + ' ' + AR_MONTHS[d.getMonth()];
}
function emptyPrice(): SupPrice {
    return { id: '', material: '', unit: '', price: '', date: todayISO() };
}
function emptySupplier(): Supplier {
    return { id: '', name: '', type: '', cat: '', phone: '', place: '', link: '', core: false, prices: [emptyPrice()] };
}
function normSupplier(x: any): Supplier {
    const raw = Array.isArray(x && x.prices) ? x.prices : null;
    const prices: SupPrice[] = (raw || []).map((p: any) => ({
        id: String((p && p.id) || ''),
        material: String((p && p.material) || ''),
        unit: String((p && p.unit) || ''),
        price: String((p && p.price) || ''),
        date: String((p && p.date) || ''),
    }));
    /* الصفوف القديمة كان فيها مادة وسعر واحد بس */
    if (!raw && x && (x.material || x.price)) {
        prices.push({ id: '', material: String(x.material || ''), unit: String(x.unit || ''), price: String(x.price || ''), date: String(x.date || '') });
    }
    return {
        id: String((x && x.id) || ''),
        name: String((x && (x.name || x.company || x.supplier)) || ''),
        type: String((x && x.type) || ''),
        cat: normCat(x),
        phone: String((x && x.phone) || ''),
        place: String((x && x.place) || ''),
        link: String((x && x.link) || ''),
        core: !!(x && x.core),
        prices,
    };
}
function normSuppliers(input: any): Supplier[] {
    if (!Array.isArray(input)) return [];
    return input.filter((x: any) => x && typeof x === 'object').map(normSupplier);
}
/* رقم واتساب دولي من رقم محلي زي 01001234567 */
function waNumber(phone: string): string {
    const d = String(phone || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) return d.slice(2);
    if (d.charAt(0) === '0') return '20' + d.slice(1);
    return d;
}
function safeUrl(link: string): string {
    const s = String(link || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
}

/* old save codes only had one waste value for the tiles; carry it into the new per-item fields */
function normSettings(raw: any): Settings {
    const s = Object.assign({}, DEFAULT_SETTINGS, raw || {}) as Settings;
    if (raw && raw.wFloor === undefined) s.wFloor = String(raw.waste !== undefined ? raw.waste : DEFAULT_SETTINGS.wFloor);
    if (raw && raw.wWall === undefined) s.wWall = String(raw.waste !== undefined ? raw.waste : DEFAULT_SETTINGS.wWall);
    if (raw && raw.puttyCoats === undefined) s.puttyCoats = DEFAULT_SETTINGS.puttyCoats;
    if (raw && raw.primerFaces === undefined) s.primerFaces = DEFAULT_SETTINGS.primerFaces;
    if (raw && raw.shared === undefined) s.shared = DEFAULT_SETTINGS.shared;
    if (raw && raw.skirtH === undefined) s.skirtH = DEFAULT_SETTINGS.skirtH;
    return s;
}

const OPEN_BY_TYPE: Record<RoomType, string> = {
    'غرفة': '3.33', 'ريسبشن': '3.33', 'مطبخ': '3.33', 'حمام': '1.89', 'طرقة': '1.89', 'بلكونة': '0',
};

let seq = 0;
const newId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;
function room(name: string, type: RoomType, l: string, w: string): Room {
    return { id: newId(), name, type, l, w, open: OPEN_BY_TYPE[type], ow: '0', sk: true };
}
const DEFAULT_ROOMS: Room[] = [
    room('ريسبشن', 'ريسبشن', '5.00', '4.00'),
    room('غرفة نوم ١', 'غرفة', '4.00', '3.50'),
    room('غرفة نوم ٢', 'غرفة', '3.50', '3.20'),
    room('مطبخ', 'مطبخ', '3.00', '2.40'),
    room('حمام', 'حمام', '2.40', '1.80'),
    room('طرقة', 'طرقة', '4.00', '1.20'),
];
const INITIAL: Store = { v: 4, rooms: DEFAULT_ROOMS, s: DEFAULT_SETTINGS, p: DEFAULT_PRICES, sup: [], fin: {} };

/* ---------- numbers ---------- */
function norm(input: string): string {
    let s = String(input || '');
    const arabic = '٠١٢٣٤٥٦٧٨٩';
    const persian = '۰۱۲۳۴۵۶۷۸۹';
    s = s.replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)));
    s = s.replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)));
    s = s.replace(/٫/g, '.');
    s = s.replace(/[,\u066C]/g, () => (s.indexOf('.') === -1 ? '.' : ''));
    s = s.replace(/[^\d.]/g, '');
    const firstDot = s.indexOf('.');
    if (firstDot !== -1) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, '');
    return s;
}
const num = (v: string): number => {
    const x = parseFloat(norm(v));
    return isFinite(x) ? x : 0;
};
const fmt = (n: number, d = 2): string =>
    isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '0.00';
const raw = (n: number, d = 2): string => (isFinite(n) ? n.toFixed(d) : '0');
const money = (n: number): string => (isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 0 }) : '0');
const NB = '\u00A0';
const L = (v: string) => '\u2066' + v + '\u2069';
const m1 = (n: number, d = 2) => fmt(n, d) + NB + 'م';
const m2 = (n: number, d = 2) => fmt(n, d) + NB + 'م²';
const m3 = (n: number, d = 2) => fmt(n, d) + NB + 'م³';


/* ---------- save / restore without storage ---------- */
const b64u = {
    enc(bytes: Uint8Array): string {
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
            bin += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, i, i + 0x8000) as number[]);
        }
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    dec(str: string): Uint8Array {
        const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    },
};

async function packState(store: Store): Promise<string> {
    const bytes = new TextEncoder().encode(JSON.stringify({ v: 4, rooms: store.rooms, s: store.s, p: store.p, sup: store.sup || [], fin: store.fin || {} }));
    const CS = (window as any).CompressionStream;
    if (typeof CS === 'function') {
        try {
            const stream = new Blob([bytes as any]).stream().pipeThrough(new CS('deflate-raw'));
            const buf = new Uint8Array(await new Response(stream).arrayBuffer());
            return 'k1' + b64u.enc(buf);
        } catch (e) { /* fall back to plain */ }
    }
    return 'k0' + b64u.enc(bytes);
}

async function unpackState(code: string): Promise<Store | null> {
    const c = String(code || '').replace(/\s+/g, '');
    const m = /^k([01])([A-Za-z0-9\-_]+)$/.exec(c);
    if (!m) return null;
    let bytes: Uint8Array;
    try { bytes = b64u.dec(m[2]); } catch (e) { return null; }
    if (m[1] === '1') {
        const DS = (window as any).DecompressionStream;
        if (typeof DS !== 'function') return null;
        try {
            const stream = new Blob([bytes as any]).stream().pipeThrough(new DS('deflate-raw'));
            bytes = new Uint8Array(await new Response(stream).arrayBuffer());
        } catch (e) { return null; }
    }
    try {
        const obj = JSON.parse(new TextDecoder().decode(bytes));
        if (!obj || !Array.isArray(obj.rooms) || !obj.s || !obj.p) return null;
        return { v: 4, rooms: obj.rooms as Room[], s: normSettings(obj.s), p: Object.assign({}, DEFAULT_PRICES, obj.p || {}) as Prices, sup: normSuppliers(obj.sup), fin: (obj.fin && typeof obj.fin === 'object' ? obj.fin : {}) as Record<string, string> };
    } catch (e) { return null; }
}

/* ---------- the maths ---------- */
type Derived = { area: number; per: number; gross: number; open: number; net: number; wet: boolean; floorTile: number; wallTile: number; wallTileNet: number; openW: number; skirtOn: boolean; skirtLen: number; skirtArea: number };

function derive(r: Room, s: Settings): Derived {
    const L = num(r.l), W = num(r.w), H = num(s.h);
    const area = L * W;
    const per = 2 * (L + W);
    const gross = per * H;
    const open = Math.min(num(r.open), gross);
    const net = Math.max(0, gross - open);
    const wet = WET.indexOf(r.type) !== -1;
    const wallNet = wet ? Math.max(0, per * num(s.wetH) - open) : 0;
    /* الوزرة: المحيط ناقص عرض الأبواب والفتحات اللي بتوصل للأرض */
    const openW = Math.min(num(r.ow), per);
    const skirtOn = r.sk !== false;
    const skirtLen = skirtOn ? Math.max(0, per - openW) : 0;
    return {
        area, per, gross, open, net, wet, floorTile: area, wallTile: wallNet, wallTileNet: wallNet,
        openW, skirtOn, skirtLen, skirtArea: skirtLen * num(s.skirtH),
    };
}

type Totals = {
    area: number; per: number; gross: number; open: number; net: number; ceil: number; plaster: number;
    coats: number; puttyCoats: number; primerFaces: number; cover: number; liters: number;
    brickLen: number; brickLenAuto: boolean; sharedDeduct: number; brickVol: number; bricksBase: number; bricks: number;
    module: number; brickUnit: number; modL: number; modW: number; modH: number;
    mortarBase: number; mortar: number;
    plasterQ: number; plasterWallQ: number; ceilQ: number; paintBase: number; paintQ: number;
    skirtH: number; skirtLen: number; skirtArea: number; openW: number;
    puttyBase: number; puttyQ: number; primerBase: number; primerQ: number;
    floorBase: number; floorQ: number; wallBase: number; wallQ: number;
    w: { brick: number; mortar: number; plaster: number; paint: number; putty: number; primer: number; floor: number; wall: number };
    perRoom: { room: Room; d: Derived }[];
};

function totals(rooms: Room[], s: Settings): Totals {
    const perRoom = rooms.map((r) => ({ room: r, d: derive(r, s) }));
    const sum = (f: (d: Derived) => number) => perRoom.reduce((a, x) => a + f(x.d), 0);
    const area = sum((d) => d.area);
    const per = sum((d) => d.per);
    const net = sum((d) => d.net);
    const ceil = s.ceiling ? area : 0;
    const plaster = net + ceil;
    const coats = Math.max(1, Math.round(num(s.coats)) || 1);
    const puttyCoats = Math.max(1, Math.round(num(s.puttyCoats)) || 1);
    const primerFaces = Math.max(1, Math.round(num(s.primerFaces)) || 1);
    const cover = num(s.cover) || 10;
    const autoLen = Math.max(0, per - num(s.shared));
    const typed = num(s.brickLen);
    const sharedDeduct = num(s.shared);
    const brickLen = typed > 0 ? typed : autoLen;
    const brickVol = brickLen * num(s.h) * num(s.thick);
    const bl = num(s.bl) / 100, bw = num(s.bw) / 100, bh = num(s.bh) / 100, j = num(s.joint) / 100;
    const module = (bl + j) * (bw + j) * (bh + j);
    const brickUnit = bl * bw * bh;
    const bricksBase = module > 0 ? brickVol / module : 0;
    const mortarBase = Math.max(0, brickVol - bricksBase * brickUnit);
    const w = {
        brick: num(s.wBrick), mortar: num(s.wMortar), plaster: num(s.wPlaster), paint: num(s.wPaint),
        putty: num(s.wPutty), primer: num(s.wPrimer), floor: num(s.wFloor), wall: num(s.wWall),
    };
    const withW = (v: number, pct: number) => v * (1 + Math.max(0, pct) / 100);
    const plasterQ = withW(plaster, w.plaster);
    /* الدهانات كلها بتتحسب على نفس مساحة المحارة اللي في الشيت */
    const paintBase = plasterQ * coats;
    const puttyBase = plasterQ * puttyCoats;
    const primerBase = plasterQ * primerFaces;
    const wallNet = sum((d) => d.wallTile);
    const skirtH = num(s.skirtH);
    const skirtLen = sum((d) => d.skirtLen);
    const skirtArea = skirtLen * skirtH;
    const openW = sum((d) => (d.skirtOn ? d.openW : 0));
    return {
        area, per, gross: sum((d) => d.gross), open: sum((d) => d.open), net, ceil, plaster,
        coats, puttyCoats, primerFaces, cover, liters: paintBase / cover,
        brickLen, brickLenAuto: typed <= 0, sharedDeduct, brickVol, bricksBase, bricks: withW(bricksBase, w.brick),
        module, brickUnit, modL: bl + j, modW: bw + j, modH: bh + j,
        mortarBase, mortar: withW(mortarBase, w.mortar),
        plasterQ, plasterWallQ: withW(net, w.plaster), ceilQ: withW(ceil, w.plaster),
        paintBase, paintQ: paintBase,
        puttyBase, puttyQ: withW(puttyBase, w.putty),
        primerBase, primerQ: withW(primerBase, w.primer),
        floorBase: area, floorQ: withW(area, w.floor),
        wallBase: wallNet, wallQ: withW(wallNet, w.wall),
        skirtH, skirtLen, skirtArea, openW,
        w, perRoom,
    };
}

/* ---------- chevron ---------- */
function Chev({ open }: { open?: boolean }) {
    return (
        <svg className={'tk-chev' + (open ? ' is-open' : '')} viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
            <path d="M2.5 4.5 L6 8 L9.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

/* ---------- inputs ---------- */
function Num({ label, value, onChange, unit, placeholder, inline }: {
    label: string; value: string; onChange: (v: string) => void; unit?: string; placeholder?: string; inline?: boolean;
}) {
    return (
        <label className={inline ? 'tk-inline' : 'tk-field'}>
            <span className="tk-field-label">{unit ? label + ' (' + unit + ')' : label}</span>
            <span className="tk-input-wrap">
                <input
                    className="tk-input"
                    inputMode="decimal"
                    dir="ltr"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder || '0'}
                    aria-label={label}
                />
            </span>
        </label>
    );
}


/* ---------- text field (names, links, dates) ---------- */
function Txt({ label, value, onChange, type, dir, placeholder, inputMode }: {
    label: string; value: string; onChange: (v: string) => void;
    type?: string; dir?: string; placeholder?: string; inputMode?: string;
}) {
    return (
        <label className="tk-field">
            <span className="tk-field-label">{label}</span>
            <input
                className="tk-tin"
                type={type || 'text'}
                dir={dir || 'auto'}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                inputMode={inputMode as any}
                aria-label={label}
            />
        </label>
    );
}

/* ---------- install prompt (Android Chrome) ---------- */
function useInstallPrompt() {
    const [evt, setEvt] = useState<any>(null);
    const [installed, setInstalled] = useState(false);
    useEffect(() => {
        const onPrompt = (e: any) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            setEvt(e);
        };
        const onInstalled = () => {
            setInstalled(true);
            setEvt(null);
        };
        window.addEventListener('beforeinstallprompt', onPrompt as any);
        window.addEventListener('appinstalled', onInstalled);
        try {
            if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true);
        } catch (e) {
            /* ignore */
        }
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt as any);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);
    const install = async () => {
        try {
            const gc = (window as any).goatcounter;
            if (gc && typeof gc.count === 'function') {
                gc.count({ path: 'install-tapped', title: 'Install tapped', event: true });
            }
        } catch (e) {
            /* analytics must never break the app */
        }
        if (!evt || typeof evt.prompt !== 'function') return;
        try {
            await evt.prompt();
        } catch (e) {
            /* ignore */
        }
        setEvt(null);
    };
    return { canInstall: !!evt && !installed, install };
}

/* ---------- page ---------- */
export function App() {
    const [stored, setStored, saved] = useLocalState<Store>('takeoff.v2', INITIAL);
    const [local, setLocal] = useState<Store>(INITIAL);
    const touched = useRef(false);
    const [openRoom, setOpenRoom] = useState<string | null>(null);
    const [openItem, setOpenItem] = useState<string | null>(null);
    const [code, setCode] = useState('');
    const [paste, setPaste] = useState('');
    const [saveMsg, setSaveMsg] = useState('');
    const [note, setNote] = useState('');
    const { canInstall, install } = useInstallPrompt();
    const path = useCurrentPath();
    const isSheet = path === '/rooms' || path === '/settings' || path === '/sheet';


    useEffect(() => {
        if (!saved.ready || touched.current) return;
        if (stored && ((Array.isArray(stored.rooms) && stored.rooms.length > 0) || (Array.isArray(stored.sup) && stored.sup.length > 0))) setLocal(Object.assign({}, INITIAL, stored));
    }, [saved.ready, stored]);

    const store = local;
    const rooms = store && Array.isArray(store.rooms) ? store.rooms : DEFAULT_ROOMS;
    const s: Settings = normSettings(store && store.s);
    const p: Prices = Object.assign({}, DEFAULT_PRICES, (store && store.p) || {});

    const patch = (next: Partial<Store>) => {
        touched.current = true;
        const merged = Object.assign({}, store, { v: 3 }, next);
        setLocal(merged);
        setStored(merged);
    };
    const setS = (key: keyof Settings, value: string | boolean) => patch({ s: Object.assign({}, s, { [key]: value }) as Settings });
    const setP = (key: keyof Prices, value: string) => patch({ p: Object.assign({}, p, { [key]: value }) as Prices });
    const setRoom = (id: string, key: keyof Room, value: string | boolean) =>
        patch({ rooms: rooms.map((r) => (r.id === id ? (Object.assign({}, r, { [key]: value }) as Room) : r)) });

    const sup: Supplier[] = normSuppliers(store && store.sup);
    const fin: Record<string, string> = (store && store.fin && typeof store.fin === 'object') ? store.fin : {};
    const setFin = (id: string, value: string) => patch({ fin: Object.assign({}, fin, { [id]: value }) as Record<string, string> });
    const clearFin = () => patch({ fin: {} });
    const [finData, setFinData] = useState<FinData | null>(() => readFinCache());
    const [finCat, setFinCat] = useState('all');
    useEffect(() => {
        let alive = true;
        if (typeof fetch !== 'function') return () => { alive = false; };
        fetch('./finishing.json', { cache: 'no-cache' })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
                if (!alive) return;
                const norm = normFinData(j);
                if (!norm) return;
                setFinData(norm);
                try {
                    localStorage.setItem(FIN_KEY, JSON.stringify(norm));
                } catch (e) {
                    /* النسخة المحفوظة اختيارية */
                }
            })
            .catch(() => {
                /* من غير نت: بنكمل بالنسخة اللي في الجهاز */
            });
        return () => {
            alive = false;
        };
    }, []);
    const [supDraft, setSupDraft] = useState<Supplier>(emptySupplier());
    const [supMsg, setSupMsg] = useState('');
    const [supQ, setSupQ] = useState('');
    const [supCat, setSupCat] = useState('all');
    const [supEditingId, setSupEditingId] = useState<string | null>(null);
    const [catalog, setCatalog] = useState<CatalogEntry[]>(() => readCatalogCache());

    /* موردين احصرلى بيتقروا من catalog.json، ولو مفيش نت بنكمل بالنسخة المحفوظة */
    useEffect(() => {
        let alive = true;
        if (typeof fetch !== 'function') return () => { alive = false; };
        fetch('./catalog.json', { cache: 'no-cache' })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
                if (!alive || !j) return;
                const list = normCatalog(j);
                setCatalog(list);
                try {
                    localStorage.setItem(CATALOG_KEY, JSON.stringify({ v: 1, list }));
                } catch (e) {
                    /* النسخة المحفوظة اختيارية */
                }
            })
            .catch(() => {
                /* من غير نت: بنكمل بالنسخة اللي في الجهاز */
            });
        return () => {
            alive = false;
        };
    }, []);

    const setSupList = (next: Supplier[]) => patch({ sup: next });
    const setSupField = (id: string, key: keyof Supplier, value: string | boolean) =>
        setSupList(sup.map((x) => (x.id === id ? (Object.assign({}, x, { [key]: value }) as Supplier) : x)));
    const setSupPriceField = (id: string, priceId: string, key: keyof SupPrice, value: string) =>
        setSupList(sup.map((x) => (x.id === id
            ? (Object.assign({}, x, {
                prices: x.prices.map((p) => (p.id === priceId ? (Object.assign({}, p, { [key]: value }) as SupPrice) : p)),
            }) as Supplier)
            : x)));
    const addSupPriceLine = (id: string) =>
        setSupList(sup.map((x) => (x.id === id
            ? (Object.assign({}, x, { prices: x.prices.concat([Object.assign(emptyPrice(), { id: newId() }) as SupPrice]) }) as Supplier)
            : x)));
    const delSupPriceLine = (id: string, priceId: string) =>
        setSupList(sup.map((x) => (x.id === id
            ? (Object.assign({}, x, { prices: x.prices.filter((p) => p.id !== priceId) }) as Supplier)
            : x)));
    const setDraft = (key: keyof Supplier, value: string | boolean) =>
        setSupDraft(Object.assign({}, supDraft, { [key]: value }) as Supplier);
    const setDraftPrice = (key: keyof SupPrice, value: string) =>
        setSupDraft(Object.assign({}, supDraft, {
            prices: [Object.assign({}, supDraft.prices[0], { [key]: value }) as SupPrice],
        }) as Supplier);
    const saveSupplier = () => {
        if (!supDraft.name.trim()) {
            setSupMsg('اكتب اسم المورد الأول.');
            return;
        }
        if (!supDraft.cat) {
            setSupMsg('اختار القسم الأول (أسمنت وحديد، طوب، سباكة...) عشان المورد يظهر في مكانه.');
            return;
        }
        const id = newId();
        const row = Object.assign({}, supDraft, {
            id,
            prices: supDraft.prices.map((p) => Object.assign({}, p, { id: newId() }) as SupPrice),
        }) as Supplier;
        setSupList(sup.concat([row]));
        setSupDraft(emptySupplier());
        setSupMsg('');
        window.location.hash = '#/suppliers/' + id;
    };
    const pasteSupLink = async () => {
        try {
            const t = await (navigator as any).clipboard.readText();
            if (t && String(t).trim()) setDraft('link', String(t).trim());
        } catch (e) {
            setSupMsg('مقرتش أقرأ من الحافظة. الصق اللينك بإيدك.');
        }
    };

    const makeCode = async () => {
        setSaveMsg('');
        try {
            setCode(await packState({ v: 4, rooms, s, p, sup }));
        } catch (e) {
            setSaveMsg('مقدرتش أعمل الكود. جرب تاني.');
        }
    };
    const restore = async () => {
        const st = await unpackState(paste);
        if (!st) {
            setSaveMsg('الكود مش مظبوط. اتأكد إنك نسخته كله من غير ما ينقص حرف.');
            return;
        }
        patch({ rooms: st.rooms, s: st.s, p: st.p, sup: st.sup, fin: st.fin });
        setPaste('');
        setCode('');
        setSaveMsg('تم الاسترجاع، الأوض والأسعار والموردين رجعوا زي ما كانوا.');
    };

    const t = useMemo(() => totals(rooms, s), [rooms, s]);
    /* الكميات بتتقري لأقرب منزلتين، والتكلفة بتتحسب من نفس الرقم اللي على الشاشة */
    const r2 = (n: number) => Math.round(n * 100) / 100;
    /* each line is rounded to the pound so the column adds up to the total exactly */
    const cost = {
        brick: Math.round((t.bricks / 1000) * num(p.brick)),
        plaster: Math.round(r2(t.plasterWallQ) * num(p.plaster)),
        ceiling: Math.round(r2(t.ceilQ) * num(p.ceiling)),
        paint: Math.round(r2(t.plasterQ) * num(p.paint)),
        floor: Math.round(r2(t.floorQ + t.skirtArea) * num(p.floor)),
        wall: Math.round(r2(t.wallQ) * num(p.wall)),
    };
    const grand = cost.brick + cost.plaster + cost.ceiling + cost.paint + cost.floor + cost.wall;
    const lenNote = t.brickLenAuto
        ? (t.sharedDeduct > 0 ? 'مجموع محيط الأوض ' + m1(t.per) + ' − خصم المشترك ' + m1(t.sharedDeduct) + ' =' : 'مجموع محيط الأوض كامل')
        : 'الطول اللي انت كتبته';
    const pct = (v: number) => raw(v, 0) + '%';

    const items: SheetItem[] = [
        {
            key: 'brick', name: 'مباني الطوب', unit: 'طوبة', qty: raw(t.bricks, 0),
            f1: `${lenNote} ${L(m1(t.brickLen) + ' × ' + m1(num(s.h)) + ' × ' + fmt(num(s.thick), 2) + NB + 'م')} = ${m3(t.brickVol)} مباني`,
            f2: `${m3(t.brickVol)} ÷ ${L('(' + raw(t.modL) + ' × ' + raw(t.modW) + ' × ' + raw(t.modH) + ')')} م للطوبة = ${raw(t.bricksBase, 0) + NB + 'طوبة'}، + هالك ${L(pct(t.w.brick))} = ${raw(t.bricks, 0) + NB + 'طوبة'}`,
            priceLabel: 'سعر الألف طوبة', price: p.brick, cost: cost.brick,
        },
        {
            key: 'plaster', name: 'المحارة', unit: 'م²', qty: raw(t.plasterWallQ),
            f1: `حوائط صافي ${m2(t.net)} ${L('(' + fmt(t.gross) + ' − ' + fmt(t.open) + ')')}`,
            f2: `+ هالك ${L(pct(t.w.plaster))} = ${m2(t.plasterWallQ)}`,
            priceLabel: 'سعر المتر المسطح', price: p.plaster, cost: cost.plaster,
        },
        {
            key: 'ceiling', name: 'محارة السقف (الكومازيت)', unit: 'م²', qty: raw(t.ceilQ),
            f1: `مساحة الأسقف ${m2(t.ceil)}`,
            f2: `+ هالك ${L(pct(t.w.plaster))} = ${m2(t.ceilQ)}`,
            priceLabel: 'سعر المتر المسطح', price: p.ceiling, cost: cost.ceiling,
        },
        {
            key: 'paint', name: 'النقاشة', unit: 'م²', qty: raw(r2(t.plasterWallQ) + r2(t.ceilQ)),
            f1: `الكمية = المحارة ${m2(t.plasterWallQ)} + محارة السقف ${m2(t.ceilQ)} = ${m2(r2(t.plasterWallQ) + r2(t.ceilQ))}`,
            f2: '', priceLabel: 'سعر المتر', price: p.paint, cost: cost.paint,
        },
        {
            key: 'floor', name: 'بلاط الأرضيات', unit: 'م²', qty: raw(r2(t.floorQ + t.skirtArea)),
            f1: `${m2(t.floorBase)} مساحة + هالك ${L(pct(t.w.floor))} = ${m2(t.floorQ)}`,
            f2: `+ الوزرة ${m2(t.skirtArea)} ${L('(' + m1(t.skirtLen) + ' × ' + m1(t.skirtH) + ')')} = ${m2(r2(t.floorQ + t.skirtArea))}`,
            subLines: [{
                name: 'منها الوزرة',
                value: (
                    <>
                        <b>{fmt(t.skirtLen)}</b><em>م</em><span className="tk-sub-txt"> طول · </span><b>{fmt(t.skirtArea)}</b><em>م²</em>
                    </>
                ),
            }],
            priceLabel: 'سعر المتر المسطح', price: p.floor, cost: cost.floor,
        },
        {
            key: 'wall', name: 'بلاط الحوائط', unit: 'م²', qty: raw(t.wallQ),
            f1: `حوائط المطبخ والحمام حتى ${m1(num(s.wetH))} − الفتحات = ${m2(t.wallBase)}`,
            f2: `+ هالك ${L(pct(t.w.wall))} = ${m2(t.wallQ)}`,
            priceLabel: 'سعر المتر المسطح', price: p.wall, cost: cost.wall,
        },
    ];

    const exportText = useMemo(() => {
        const lines: string[] = [];
        const row = (cells: string[]) => lines.push(cells.join('\t'));
        row(['حصر كميات التشطيبات — شيت كميات']);
        row(['ارتفاع السقف (م)', raw(num(s.h))]);
        row(['سمك الحائط (م)', raw(num(s.thick))]);
        row(['خصم الحوائط المشتركة (م)', raw(t.sharedDeduct)]);
        row(['طول الحوائط للمباني (م)', raw(t.brickLen) + (t.brickLenAuto ? ' (تلقائي)' : '')]);
        row(['طول الطوبة (سم)', raw(num(s.bl), 0)]);
        row(['سمك الطوبة (سم)', raw(num(s.bw), 0)]);
        row(['ارتفاع الطوبة (سم)', raw(num(s.bh), 0)]);
        row(['سمك المونة (سم)', raw(num(s.joint), 1)]);
        row(['محارة السقف', s.ceiling ? 'محسوبة' : 'غير محسوبة']);
        row(['ارتفاع بلاط الحوائط (م)', raw(num(s.wetH))]);
        row(['ارتفاع الوزرة (م)', raw(num(s.skirtH))]);
        row(['هالك المباني', raw(t.w.brick, 0) + '%']);
        row(['هالك المونة', raw(t.w.mortar, 0) + '%']);
        row(['هالك المحارة', raw(t.w.plaster, 0) + '%']);
        row(['هالك بلاط الأرضيات', raw(t.w.floor, 0) + '%']);
        row(['هالك بلاط الحوائط', raw(t.w.wall, 0) + '%']);
        row([]);
        row(['البند', 'الوحدة', 'الكمية', 'الهالك', 'المعادلة', 'سعر الوحدة', 'التكلفة']);
        const wpct: Record<string, number> = {
            brick: t.w.brick, plaster: t.w.plaster, ceiling: t.w.plaster, floor: t.w.floor, wall: t.w.wall,
        };
        items.forEach((it) => {
            row([
                it.name, it.unit || '', it.qty || '', raw(wpct[it.key] || 0, 0) + '%',
                (it.f1 || '') + (it.f2 ? ' — ' + it.f2 : ''), raw(num(it.price), 0), raw(it.cost, 0),
            ]);
            if (it.key === 'floor') {
                row(['منها الوزرة (مساحة)', 'م²', raw(t.skirtArea), '', 'الطول ' + raw(t.skirtLen) + ' م × ارتفاع الوزرة ' + raw(t.skirtH) + ' م', '', '']);
                row(['منها الوزرة (طول)', 'م', raw(t.skirtLen), '', 'المحيط ' + raw(t.per) + ' م − عرض الفتحات ' + raw(t.openW) + ' م', '', '']);
            }
        });
        row(['الإجمالي', '', '', '', '', '', raw(grand, 0)]);
        row([]);
        row(['الأوضة', 'النوع', 'الطول (م)', 'العرض (م)', 'المساحة (م²)', 'المحيط (م)', 'الفتحات (م²)', 'محارة الحوائط (م²)', 'بلاط أرضية (م²)', 'بلاط حوائط (م²)', 'عرض الفتحات (م)', 'وزرة (م)', 'وزرة (م²)']);
        t.perRoom.forEach(({ room: r, d }) => row([
            r.name, r.type, raw(num(r.l)), raw(num(r.w)), raw(d.area), raw(d.per), raw(d.open), raw(d.net), raw(d.floorTile), raw(d.wallTile), raw(d.openW), raw(d.skirtLen), raw(d.skirtArea),
        ]));
        return lines.join('\n');
    }, [t, s, p, grand, items]);

    const roomsPanel = (
        <div className="tk-panel">
            <div className="tk-list">
                {t.perRoom.map(({ room: r, d }, i) => {
                    const open = openRoom === r.id;
                    return (
                        <div className={'tk-row' + (open ? ' is-open' : '')} key={r.id}>
                            <button
                                type="button"
                                className="tk-row-head"
                                aria-expanded={open}
                                onClick={() => setOpenRoom(open ? null : r.id)}
                            >
                                <span className="tk-row-num">{i + 1}</span>
                                <span className="tk-row-name">{r.name || 'أوضة'}</span>
                                <span className="tk-row-meta">
                                    <b>{fmt(d.area)}</b> م²<span className="tk-dot">·</span><b>{fmt(d.per)}</b> م
                                </span>
                                <Chev open={open} />
                            </button>
                            {open ? (
                                <div className="tk-row-body">
                                    <div className="tk-types" role="group" aria-label="نوع الأوضة">
                                        {TYPES.map((tp) => (
                                            <button
                                                key={tp}
                                                type="button"
                                                aria-pressed={tp === r.type}
                                                className={'tk-type' + (tp === r.type ? ' is-on' : '')}
                                                onClick={() => {
                                                    patch({
                                                        rooms: rooms.map((x) => (x.id === r.id
                                                            ? (Object.assign({}, x, { type: tp, open: OPEN_BY_TYPE[tp] }) as Room)
                                                            : x)),
                                                    });
                                                }}
                                            >
                                                {tp}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="tk-grid3">
                                        <Num label="الطول" unit="م" value={r.l} onChange={(v) => setRoom(r.id, 'l', v)} />
                                        <Num label="العرض" unit="م" value={r.w} onChange={(v) => setRoom(r.id, 'w', v)} />
                                        <Num label="خصم الفتحات" unit="م²" value={r.open} onChange={(v) => setRoom(r.id, 'open', v)} />
                                        <Num label="عرض الأبواب والفتحات" unit="م" value={r.ow} onChange={(v) => setRoom(r.id, 'ow', v)} />
                                    </div>
                                    <div className="tk-toggle-row">
                                        <span className="tk-field-label">الوزرة في الأوضة دي</span>
                                        <button
                                            type="button"
                                            className={'tk-switch' + (r.sk !== false ? ' is-on' : '')}
                                            aria-pressed={r.sk !== false}
                                            onClick={() => setRoom(r.id, 'sk', r.sk === false)}
                                        >
                                            <span className="tk-switch-knob" />
                                            <span>{r.sk !== false ? 'محسوبة' : 'مش محسوبة'}</span>
                                        </button>
                                    </div>
                                    <Caption>الوزرة بتتحسب على المحيط ناقص عرض الأبواب والفتحات اللي بتوصل للأرض.</Caption>
                                    <div className="tk-row-foot">
                                        <span>محارة الحوائط <b>{fmt(d.net)}</b> م²</span>
                                        <span>بلاط أرضية <b>{fmt(d.floorTile)}</b> م²</span>
                                        {d.wet ? <span>بلاط حوائط <b>{fmt(d.wallTile)}</b> م²</span> : null}
                                        <span>وزرة <b>{fmt(d.skirtLen)}</b> م</span>
                                        <button
                                            type="button"
                                            className="tk-del"
                                            onClick={() => {
                                                patch({ rooms: rooms.filter((x) => x.id !== r.id) });
                                                setOpenRoom(null);
                                            }}
                                        >
                                            امسح الأوضة
                                        </button>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
            <div className="tk-actions">
                <FileButton
                    variant="primary"
                    onClick={() => {
                        const fresh = room('أوضة جديدة', 'غرفة', '3.00', '3.00');
                        patch({ rooms: rooms.concat([fresh]) });
                        setOpenRoom(fresh.id);
                    }}
                >
                    أضف أوضة
                </FileButton>
                <Link className="file-button is-compact" data-variant="secondary" to="/sheet">روح لشيت الحصر</Link>
            </div>
        </div>
    );

    const settingsPanel = (
        <div className="tk-panel">
            <div className="tk-grid3">
                <Num label="ارتفاع السقف" unit="م" value={s.h} onChange={(v) => setS('h', v)} />
                <Num label="سمك الحائط" unit="م" value={s.thick} onChange={(v) => setS('thick', v)} />
                <Num label="ارتفاع بلاط الحوائط" unit="م" value={s.wetH} onChange={(v) => setS('wetH', v)} />
                <Num label="ارتفاع الوزرة" unit="م" value={s.skirtH} onChange={(v) => setS('skirtH', v)} />
            </div>
            <Caption>ارتفاع الوزرة {m1(num(s.skirtH))} يعني {L(raw(num(s.skirtH) * 100, 0) + ' سم')}، وبيتطبق على كل الأوض اللي الوزرة فيها مفتوحة.</Caption>
            <div className="tk-toggle-row">
                <span className="tk-field-label">محارة السقف</span>
                <button type="button" className={'tk-switch' + (s.ceiling ? ' is-on' : '')} aria-pressed={s.ceiling} onClick={() => setS('ceiling', !s.ceiling)}>
                    <span className="tk-switch-knob" />
                    <span>{s.ceiling ? 'محسوبة' : 'مش محسوبة'}</span>
                </button>
            </div>
            <Caption>الأرقام دي بتتطبق على كل الأوض. مقاس الطوبة والهالك لكل بند تحت في إعدادات متقدمة.</Caption>
            <details className="tk-details">
                <summary>إعدادات متقدمة<Chev /></summary>
                <div className="tk-grid3" style={{ marginTop: '14px' }}>
                    <Num label="طول الطوبة" unit="سم" value={s.bl} onChange={(v) => setS('bl', v)} />
                    <Num label="سمك الطوبة" unit="سم" value={s.bw} onChange={(v) => setS('bw', v)} />
                    <Num label="ارتفاع الطوبة" unit="سم" value={s.bh} onChange={(v) => setS('bh', v)} />
                    <Num label="سمك المونة" unit="سم" value={s.joint} onChange={(v) => setS('joint', v)} />
                    <Num label="طول الحوائط للمباني" unit="م" value={s.brickLen} placeholder={raw(Math.max(0, t.per - num(s.shared)))} onChange={(v) => setS('brickLen', v)} />
                </div>
                <div className="tk-shared">
                    <label className="tk-shared-in">
                        <span className="tk-field-label">طول الحوائط المشتركة</span>
                        <span className="tk-shared-box">
                            <input
                                className="tk-input"
                                inputMode="decimal"
                                dir="ltr"
                                value={s.shared}
                                placeholder="0"
                                aria-label="طول الحوائط المشتركة"
                                onChange={(e) => setS('shared', e.target.value)}
                            />
                            <em>م</em>
                        </span>
                    </label>
                    <div className="tk-shared-out">
                        <span>المخصوم من المباني</span>
                        <b>{m2(num(s.shared) * num(s.h))}</b>
                        <i>{L(m1(num(s.shared)) + ' × ' + m1(num(s.h)))}</i>
                    </div>
                    <div className="tk-shared-out">
                        <span>الباقي للحوائط</span>
                        <b>{m1(Math.max(0, t.per - num(s.shared)))}</b>
                        <i>{L('من ' + m1(t.per))}</i>
                    </div>
                </div>
                <Caption>
                    الطوبة بمقاس {L(raw(num(s.bl), 0) + ' × ' + raw(num(s.bw), 0) + ' × ' + raw(num(s.bh), 0) + ' سم')} وسمك مونة {L(raw(num(s.joint), 1) + ' سم')}،
                    يعني الطوبة بمساحة المونة حواليها = {L(raw(t.modL) + ' × ' + raw(t.modW) + ' × ' + raw(t.modH))} م، وده {L(raw(t.module > 0 ? 1 / t.module : 0, 0))} طوبة في المتر المكعب.
                </Caption>
                <div className="tk-sub-h">الهالك لكل بند</div>
                <div className="tk-grid3">
                    <Num label="هالك المباني" unit="%" value={s.wBrick} onChange={(v) => setS('wBrick', v)} />
                    <Num label="هالك المونة" unit="%" value={s.wMortar} onChange={(v) => setS('wMortar', v)} />
                    <Num label="هالك المحارة" unit="%" value={s.wPlaster} onChange={(v) => setS('wPlaster', v)} />
                    <Num label="هالك بلاط الأرضيات" unit="%" value={s.wFloor} onChange={(v) => setS('wFloor', v)} />
                    <Num label="هالك بلاط الحوائط" unit="%" value={s.wWall} onChange={(v) => setS('wWall', v)} />
                </div>
                <Caption>كل بند بياخد الهالك بتاعه لوحده، وبيتحسب في كميته وتكلفته، والمعادلة في الشيت بتوريه.</Caption>
            </details>
        </div>
    );

    const sheetPanel = (
        <div className="tk-panel">
            <div className="tk-table" role="table" aria-label="شيت الحصر">
                <div className="tk-thead" role="row">
                    <span role="columnheader">البند</span>
                    <span role="columnheader">الكمية</span>
                    <span role="columnheader">السعر</span>
                    <span role="columnheader">التكلفة</span>
                </div>
                {items.map((it) => {
                    const open = openItem === it.key;
                    const shownCost = it.cost;
                    const priced = num(it.price) > 0;
                    return (
                        <div className={'tk-tbody' + (open ? ' is-open' : '')} key={it.key}>
                            <button type="button" className="tk-trow" aria-expanded={open} onClick={() => setOpenItem(open ? null : it.key)}>
                                <span className="tk-cell-name" role="cell">
                                    {it.name}
                                </span>
                                <span className="tk-cell-qty" role="cell">
                                    <b>{it.qty}</b>
                                    <em>{it.unit}</em>

                                </span>
                                <span className="tk-cell-price" role="cell">
                                    <span className="tk-cell-price-in">
                                        <input
                                            className="tk-price-input"
                                            inputMode="decimal"
                                            dir="ltr"
                                            value={it.price}
                                            placeholder="—"
                                            aria-label={it.priceLabel}
                                            onClick={(e) => e.stopPropagation()}
                                            onChange={(e) => setP(it.key as keyof Prices, e.target.value)}
                                        />
                                    </span>
                                </span>
                                <span className="tk-cell-cost" role="cell">
                                    {priced ? money(shownCost) : <span className="tk-noprice">من غير سعر</span>}
                                </span>
                            </button>
                            {it.subLines ? (
                                <div className="tk-subs">
                                    {it.subLines.map((sb) => (
                                        <div className="tk-sub-line" key={sb.name}>
                                            <span>{sb.name}</span>
                                            <b>{sb.value}</b>
                                        </div>
                                    ))}
                                </div>
                            ) : null}
                            {open ? (
                                <div className="tk-trow-detail">
                                    <div className="tk-formula">{it.f1}</div>
                                    {it.f2 ? <div className="tk-formula">{it.f2}</div> : null}
                                    <div className="tk-formula">{it.priceLabel}</div>
                                </div>
                            ) : null}
                        </div>
                    );
                })}
                <div className={'tk-tfoot' + (grand > 0 ? '' : ' is-zero')}>
                    <span>الإجمالي التقديري</span>
                    <b>{money(grand)} ج.م</b>
                </div>
            </div>
            <Caption>
                {grand > 0
                    ? 'التكلفة = الكمية × سعر الوحدة. دوس على أي بند تشوف معادلته.'
                    : 'لسه مفيش أسعار. اكتب سعر أي بند، والإجمالي هيتحسب على طول. دوس على البند تشوف معادلته.'}
            </Caption>

            <details className="tk-details">
                <summary>التفصيل أوضة أوضة<Chev /></summary>
                <div className="tk-breakdown">
                    {t.perRoom.map(({ room: r, d }) => (
                        <div className="tk-brow" key={'b' + r.id}>
                            <div className="tk-bname">{r.name} <span>{r.type}</span></div>
                            <div className="tk-bvals">
                                <span>مساحة <b>{fmt(d.area)}</b></span>
                                <span>محيط <b>{fmt(d.per)}</b></span>
                                <span>محارة <b>{fmt(d.net)}</b></span>
                                <span>بلاط أرضية <b>{fmt(d.floorTile)}</b></span>
                                {d.wet ? <span>بلاط حوائط <b>{fmt(d.wallTile)}</b></span> : null}
                                <span>وزرة <b>{fmt(d.skirtLen)}</b></span>
                            </div>
                        </div>
                    ))}
                </div>
            </details>

            <div className="tk-export">
                <CopyButton text={exportText} label="انسخ الجدول لإكسل" />
                <span className="tk-export-note">الصق في أول خانة في إكسل، الأعمدة بتفصل لوحدها.</span>
            </div>
            <details className="tk-details">
                <summary>شوف النص اللي هيتنسخ<Chev /></summary>
                <pre className="tk-pre">{exportText}</pre>
            </details>

            <section className="tk-save">
                <h3 className="tk-save-h">احفظ شغلك</h3>
                <p className="tk-save-p">
                    شغلك بيتحفظ على جهازك لوحده. الكود ده للاحتياط، أو لو هتفتح الشيت على جهاز تاني: خده معاك في واتساب أو نوتس، ولما ترجع الصقه تحت وكل حاجة ترجع زي ما هي.
                </p>
                {code ? (
                    <div className="tk-save-out">
                        <textarea className="tk-save-code" readOnly rows={7} value={code} onFocus={(e) => e.currentTarget.select()} />
                        <CopyButton text={code} label="انسخ الكود" />
                    </div>
                ) : null}
                <div className="tk-save-actions">
                    <button type="button" className="tk-btn is-primary" onClick={makeCode}>{code ? 'اعمل كود جديد' : 'اعمل كود حفظ'}</button>
                </div>
                <label className="tk-save-paste">
                    <span>عندك كود؟ الصقه هنا</span>
                    <textarea
                        className="tk-save-code"
                        rows={3}
                        value={paste}
                        onChange={(e) => setPaste(e.target.value)}
                        placeholder="k1..."
                        spellCheck={false}
                    />
                </label>
                <div className="tk-save-actions">
                    <button type="button" className="tk-btn" onClick={restore} disabled={!paste.trim()}>استرجاع</button>
                </div>
                {saveMsg ? <p className="tk-save-msg">{saveMsg}</p> : null}
            </section>

        </div>
    );

    const scopeItems = [
        { key: 'brick', name: 'مباني الطوب', unit: 'طوبة', qty: raw(t.bricks, 0), note: m3(t.brickVol) + ' مباني، طول الحوائط ' + m1(t.brickLen) },
        { key: 'plaster', name: 'المحارة', unit: 'م²', qty: raw(t.plasterWallQ), note: 'حوائط صافي ' + m2(t.net) + ' + هالك ' + raw(t.w.plaster, 0) + '%' },
        { key: 'ceiling', name: 'محارة السقف (الكومازيت)', unit: 'م²', qty: s.ceiling ? raw(t.ceilQ) : '—', note: s.ceiling ? 'أسقف ' + m2(t.ceil) + ' + هالك ' + raw(t.w.plaster, 0) + '%' : 'محارة السقف مقفولة من الإعدادات' },
        { key: 'paint', name: 'النقاشة', unit: 'م²', qty: raw(r2(t.plasterWallQ) + r2(t.ceilQ)), note: 'المحارة ' + m2(t.plasterWallQ) + ' + محارة السقف ' + m2(t.ceilQ) },
        { key: 'floor', name: 'بلاط الأرضيات', unit: 'م²', qty: raw(r2(t.floorQ + t.skirtArea)), note: 'مساحة ' + m2(t.floorBase) + ' + هالك ' + raw(t.w.floor, 0) + '% + وزرة ' + m2(t.skirtArea) },
        { key: 'wall', name: 'بلاط الحوائط', unit: 'م²', qty: raw(t.wallQ), note: 'المطبخ والحمام حتى ' + m1(num(s.wetH)) },
    ];
    const todoItems = [
        { name: 'الخرسانة المسلحة', unit: 'م³', note: 'هتتحسب من أبعاد القطاعات اللي هتكتبها. لسه مش في التطبيق.' },
        { name: 'حديد التسليح', unit: 'كجم', note: 'هيتحسب من أوزان الحديد لكل قطاع. لسه مش في التطبيق.' },
    ];

    const makayasaPanel = (
        <div className="tk-panel">
            <div className="tk-scope">
                <div className="tk-scope-h">نطاق القياس</div>
                <div className="tk-scope-grid">
                    <div className="tk-fact"><span>الأوض</span><b>{rooms.length}</b></div>
                    <div className="tk-fact"><span>المساحة</span><b>{fmt(t.area)} <i>م²</i></b></div>
                    <div className="tk-fact"><span>محيط الحوائط</span><b>{fmt(t.per)} <i>م</i></b></div>
                    <div className="tk-fact"><span>حوائط صافي</span><b>{fmt(t.net)} <i>م²</i></b></div>
                    <div className="tk-fact"><span>الأسقف</span><b>{fmt(t.ceil)} <i>م²</i></b></div>
                    <div className="tk-fact"><span>حوائط المباني</span><b>{fmt(t.brickLen)} <i>م</i></b></div>
                </div>
            </div>

            <div className="tk-sub-h">بنود محسوبة دلوقتي</div>
            <div className="tk-scope-list">
                {scopeItems.map((it) => (
                    <Link key={it.key} to="/sheet" className="tk-scope-row">
                        <span className="tk-scope-name">{it.name}<em>{it.note}</em></span>
                        <span className="tk-scope-qty"><b>{it.qty}</b><i>{it.unit}</i></span>
                        <span className="tk-badge is-on">محسوب</span>
                    </Link>
                ))}
            </div>

            <div className="tk-sub-h">بنود لسه</div>
            <div className="tk-scope-list">
                {todoItems.map((it) => (
                    <div key={it.name} className="tk-scope-row is-todo">
                        <span className="tk-scope-name">{it.name}<em>{it.note}</em></span>
                        <span className="tk-scope-qty"><b>—</b><i>{it.unit}</i></span>
                        <span className="tk-badge">لسه</span>
                    </div>
                ))}
            </div>
            <Caption>الأرقام دي بتتحدث لوحدها من الأوض والإعدادات. دوس على أي بند محسوب تروح لمعادلته في شيت الحصر.</Caption>
        </div>
    );

    /* ---------- الموردين ---------- */
    const supRows: (Supplier & { fromCatalog?: boolean })[] = (catalog as any[]).concat(sup as any[]);
    const priceCountOf = (list: any[]) =>
        list.reduce((a: number, x: any) => a + x.prices.filter((p: SupPrice) => p.material.trim() || num(p.price) > 0).length, 0);
    const supPriceCount = priceCountOf(supRows);
    const supQn = supQ.trim().toLowerCase();
    const catOf = (x: any) => (SUP_CAT_KEYS.indexOf(x.cat) !== -1 ? x.cat : 'none');
    const matchesQ = (x: any) => {
        if (!supQn) return true;
        const hay = (x.name + ' ' + catLabel(x.cat) + ' ' + x.place + ' ' + x.prices.map((p: SupPrice) => p.material).join(' ')).toLowerCase();
        return hay.indexOf(supQn) !== -1;
    };
    const supGroups = SUP_CATS.map((c) => ({ key: c.key, label: c.label, rows: supRows.filter((x) => catOf(x) === c.key) }))
        .concat([{ key: 'none', label: 'من غير قسم', rows: supRows.filter((x) => catOf(x) === 'none') }])
        .filter((g) => g.rows.length > 0)
        .filter((g) => supCat === 'all' || supCat === g.key)
        .map((g) => ({
            key: g.key,
            label: g.label,
            count: g.rows.length,
            rows: g.rows.filter(matchesQ).slice().sort((a, b) => (b.core ? 1 : 0) - (a.core ? 1 : 0)),
        }));
    const shownCount = supGroups.reduce((a, g) => a + g.rows.length, 0);

    const supCard = (x: any) => {
        const first = x.prices[0];
        const link = safeUrl(x.link);
        const sub = first && first.material ? first.material : 'لسه مفيش مواد';
        return (
            <div className={'tk-sup-card' + (x.fromCatalog ? ' is-cat' : '')} key={x.id}>
                <div className="tk-sup-card-top">
                    <div className="tk-sup-card-main">
                        <a className="tk-sup-card-name" href={'#/suppliers/' + x.id}>{x.name || 'مورد'}</a>
                        <div className="tk-sup-card-sub">{sub}</div>
                        <div className="tk-sup-card-date">{first && first.date ? 'آخر تحديث ' + showDate(first.date) : ''}</div>
                        {x.fromCatalog ? <span className="tk-sup-badge is-cat">موردين احصرلى</span> : x.core ? <span className="tk-sup-badge">أساسي</span> : null}
                    </div>
                    <div className="tk-sup-card-price">
                        <b>{first && num(first.price) > 0 ? money(num(first.price)) : '—'}</b>
                        <i>{first && first.unit ? 'ج.م / ' + first.unit : 'ج.م'}</i>
                    </div>
                </div>
                <div className="tk-sup-card-actions">
                    {link ? (
                        <a className="tk-sup-open" href={link} target="_blank" rel="noreferrer">
                            افتح الموقع
                            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false">
                                <path d="M4.5 2.5h5v5M9.5 2.5 4 8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </a>
                    ) : (
                        <span className="tk-sup-nolink">لسه مفيش لينك</span>
                    )}
                    {x.fromCatalog ? (
                        <a className="tk-sup-edit2" href={'#/suppliers/' + x.id}>تفاصيل</a>
                    ) : (
                        <a className="tk-sup-edit2" href={'#/suppliers/' + x.id} onClick={() => setSupEditingId(x.id)}>تعديل</a>
                    )}
                </div>
            </div>
        );
    };

    const supListPanel = (
        <div className="tk-panel">
            <div className="tk-scr-head">
                <div className="tk-scr-titles">
                    <b>الموردين</b>
                    <span>
                        {supRows.length === 0 ? '0 مورد' : supRows.length + ' ' + plural(supRows.length, 'مورد', 'موردين')}
                        {' · ' + supPriceCount + ' ' + plural(supPriceCount, 'سعر', 'سعر')}
                        {catalog.length > 0 ? ' · منهم ' + catalog.length + ' من احصرلى' : ''}
                    </span>
                </div>
                <a className="tk-new" href="#/suppliers/new">+ جديد</a>
            </div>

            <div className="tk-search">
                <input
                    type="search"
                    value={supQ}
                    onChange={(e) => setSupQ(e.target.value)}
                    placeholder="دوّر على مورد أو مادة"
                    aria-label="دوّر على مورد أو مادة"
                />
            </div>

            <div className="tk-chips" role="group" aria-label="أقسام الموردين">
                <button
                    type="button"
                    className={'tk-chip' + (supCat === 'all' ? ' is-on' : '')}
                    aria-pressed={supCat === 'all'}
                    onClick={() => setSupCat('all')}
                >
                    الكل<span className="tk-chip-n">{supRows.length}</span>
                </button>
                {SUP_CATS.map((c) => {
                    const n = supRows.filter((x) => catOf(x) === c.key).length;
                    return (
                        <button
                            key={c.key}
                            type="button"
                            className={'tk-chip' + (supCat === c.key ? ' is-on' : '') + (n === 0 ? ' is-empty' : '')}
                            aria-pressed={supCat === c.key}
                            onClick={() => setSupCat(c.key)}
                        >
                            {c.label}
                            {n > 0 ? <span className="tk-chip-n">{n}</span> : null}
                        </button>
                    );
                })}
            </div>

            {supRows.length === 0 ? (
                <div className="tk-empty">
                    <b>لسه مفيش موردين</b>
                    <span>ضيف أول مورد: اسمه، القسم، المادة وسعرها، ولينك موقعه. بعدها هتلاقي كل مورد بسعره وزرار «افتح الموقع» جاهزين.</span>
                    <a className="tk-btn is-primary" href="#/suppliers/new">ضيف مورد</a>
                </div>
            ) : shownCount === 0 ? (
                <div className="tk-empty">
                    <b>مفيش نتايج</b>
                    <span>{supQn ? 'مفيش مورد مطابق للبحث في القسم ده.' : 'لسه مفيش موردين في القسم ده.'}</span>
                </div>
            ) : (
                supGroups.map((g) => (
                    <div className="tk-sup-group" key={g.key}>
                        <div className="tk-sup-group-h">
                            <b>{g.label}</b>
                            <span>{g.rows.length} {plural(g.rows.length, 'مورد', 'موردين')}</span>
                        </div>
                        {g.rows.map((x) => supCard(x))}
                    </div>
                ))
            )}
            <Caption>«موردين احصرلى» قائمة ثابتة مننا، مش بتتعدل من جهازك. اللي انت بتضيفه بنفسك بيتحفظ على جهازك.</Caption>
        </div>
    );

    const supDetailPanel = (s: Supplier & { fromCatalog?: boolean }) => {
        const ro = !!s.fromCatalog;
        const editing = !ro && supEditingId === s.id;
        const link = safeUrl(s.link);
        const wa = waNumber(s.phone);
        const sub = [catLabel(s.cat), s.place].filter((x) => !!x).join(' · ');
        const mats = s.prices.filter((p) => p.material.trim()).map((p) => p.material).join('، ');
        const askMsg = hello() + '، عايز أعرف سعر النهاردة' + (mats ? ': ' + mats : ' للأسعار اللي عندكم') + '. شكرًا.';
        const hiMsg = hello() + '، عايز أستفسر عن الأسعار اللي عندكم. شكرًا.';
        const waLink = wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(askMsg) : '';
        const waChat = wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(hiMsg) : '';
        const priceN = s.prices.filter((p) => p.material.trim()).length;
        return (
            <div className="tk-panel">
                <div className="tk-scr-head">
                    <a className="tk-back" href="#/suppliers" aria-label="رجوع">›</a>
                    <div className="tk-scr-titles">
                        <b>{s.name || 'مورد'}</b>
                        <span>{sub || 'مورد'}</span>
                    </div>
                    {ro ? <span className="tk-sup-badge is-cat">موردين احصرلى</span> : s.core ? <span className="tk-sup-badge">أساسي</span> : null}
                </div>

                <div className="tk-sup-actions3">
                    {link ? (
                        <a className="is-primary" href={link} target="_blank" rel="noreferrer">افتح الموقع</a>
                    ) : (
                        <span className="is-off">افتح الموقع</span>
                    )}
                    {s.phone ? <a href={'tel:' + s.phone.replace(/\s/g, '')}>اتصال</a> : <span className="is-off">اتصال</span>}
                    {wa ? <a href={waChat} target="_blank" rel="noreferrer">واتساب</a> : <span className="is-off">واتساب</span>}
                </div>
                {s.phone ? null : (
                    <div className="tk-hint">مفيش رقم مورد هنا، عشان كده اتصال وواتساب مقفولين. ضيف الرقم من «تعديل».</div>
                )}

                <div className="tk-sub-h">
                    قائمة الأسعار
                    {priceN ? ' · ' + priceN + ' ' + plural(priceN, 'مادة', 'مواد') : ''}
                </div>
                <div className="tk-sup-prices">
                    {s.prices.length === 0 ? <Caption>لسه مفيش أسعار. اضغط «حدّث الأسعار» وزود أول مادة.</Caption> : null}
                    {s.prices.map((p) => (
                        <div className="tk-price-line" key={p.id}>
                            {editing ? (
                                <div className="tk-price-edit">
                                    <input
                                        className="tk-tin"
                                        value={p.material}
                                        placeholder="المادة"
                                        aria-label="المادة"
                                        onChange={(e) => setSupPriceField(s.id, p.id, 'material', e.target.value)}
                                    />
                                    <div className="tk-price-edit-2">
                                        <label className="tk-pe">
                                            <span>السعر</span>
                                            <input
                                                className="tk-tin"
                                                dir="ltr"
                                                inputMode="decimal"
                                                value={p.price}
                                                placeholder="0"
                                                aria-label="السعر"
                                                onChange={(e) => setSupPriceField(s.id, p.id, 'price', e.target.value)}
                                            />
                                        </label>
                                        <label className="tk-pe">
                                            <span>الوحدة</span>
                                            <input
                                                className="tk-tin"
                                                value={p.unit}
                                                placeholder="م²"
                                                aria-label="الوحدة"
                                                onChange={(e) => setSupPriceField(s.id, p.id, 'unit', e.target.value)}
                                            />
                                        </label>
                                        <label className="tk-pe">
                                            <span>تاريخ السعر</span>
                                            <input
                                                className="tk-tin"
                                                type="date"
                                                dir="ltr"
                                                value={p.date}
                                                aria-label="تاريخ السعر"
                                                onChange={(e) => setSupPriceField(s.id, p.id, 'date', e.target.value)}
                                            />
                                        </label>
                                    </div>
                                    <button type="button" className="tk-del tk-price-del" onClick={() => delSupPriceLine(s.id, p.id)}>امسح المادة</button>
                                </div>
                            ) : (
                                <>
                                    <div className="tk-price-line-main">
                                        <b>{p.material || 'مادة'}</b>
                                        <span>{p.date ? 'آخر تحديث ' + showDate(p.date) : 'من غير تاريخ'}</span>
                                    </div>
                                    <div className="tk-price-line-val">
                                        <b>{num(p.price) > 0 ? money(num(p.price)) : '—'}</b>
                                        <i>{p.unit ? 'ج.م / ' + p.unit : 'ج.م'}</i>
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                    {editing ? (
                        <button type="button" className="tk-btn tk-sup-addline" onClick={() => addSupPriceLine(s.id)}>+ أضف مادة</button>
                    ) : null}
                </div>

                <div className="tk-actions">
                    {ro ? null : (
                        <button type="button" className="tk-btn is-primary" onClick={() => setSupEditingId(editing ? null : s.id)}>
                            {editing ? 'خلصت' : 'حدّث الأسعار'}
                        </button>
                    )}
                    {wa ? (
                        <a className="tk-btn" href={waLink} target="_blank" rel="noreferrer">اطلب سعر النهاردة</a>
                    ) : (
                        <button type="button" className="tk-btn" disabled>اطلب سعر النهاردة</button>
                    )}
                </div>
                <div className="tk-info-box">
                    {ro
                        ? 'ده مورد من قائمة «موردين احصرلى» الثابتة: الأسعار دي بتتحدث من عندنا، مش بتتعدل من جهازك. لو سعرك مختلف، ضيف موردك انت من «+ جديد».'
                        : '«حدّث الأسعار» بيخليك تعدل السعر والتاريخ لكل مادة. «اطلب سعر النهاردة» بيفتح واتساب للمورد برسالة جاهزة، وانت اللي بتبعتها.'}
                </div>

                <div className="tk-sub-h">بيانات المورد</div>
                {editing ? (
                    <div className="tk-sup-form tk-sup-info-box">
                        <Txt label="اسم المورد" value={s.name} onChange={(v) => setSupField(s.id, 'name', v)} />
                        <div className="tk-field">
                            <span className="tk-field-label">القسم</span>
                            <div className="tk-chips tk-chips-flat">
                                {SUP_CATS.map((c) => (
                                    <button
                                        key={c.key}
                                        type="button"
                                        className={'tk-chip' + (s.cat === c.key ? ' is-on' : '')}
                                        aria-pressed={s.cat === c.key}
                                        onClick={() => setSupField(s.id, 'cat', c.key)}
                                    >
                                        {c.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="tk-grid2">
                            <Txt label="التليفون" value={s.phone} onChange={(v) => setSupField(s.id, 'phone', v)} dir="ltr" inputMode="tel" placeholder="0100 123 4567" />
                            <Txt label="المكان" value={s.place} onChange={(v) => setSupField(s.id, 'place', v)} placeholder="مدينة نصر" />
                        </div>
                        <Txt label="لينك الموقع" value={s.link} onChange={(v) => setSupField(s.id, 'link', v)} type="url" dir="ltr" placeholder="https://" />
                        <div className="tk-toggle-row">
                            <span className="tk-field-label">خليه مورد أساسي</span>
                            <button
                                type="button"
                                className={'tk-switch' + (s.core ? ' is-on' : '')}
                                aria-pressed={s.core}
                                onClick={() => setSupField(s.id, 'core', !s.core)}
                            >
                                <span className="tk-switch-knob" />
                                <span>{s.core ? 'أساسي' : 'عادي'}</span>
                            </button>
                        </div>
                        <button
                            type="button"
                            className="tk-del"
                            onClick={() => {
                                setSupList(sup.filter((x) => x.id !== s.id));
                                setSupEditingId(null);
                                window.location.hash = '#/suppliers';
                            }}
                        >
                            امسح المورد
                        </button>
                    </div>
                ) : (
                    <div className="tk-sup-info">
                        <div className="tk-sup-info-row"><span>التليفون</span><b dir="ltr">{s.phone || '—'}</b></div>
                        <div className="tk-sup-info-row"><span>المكان</span><b>{s.place || '—'}</b></div>
                        <div className="tk-sup-info-row"><span>اللينك</span><b dir="ltr">{s.link ? s.link.replace(/^https?:\/\//i, '') : '—'}</b></div>
                        <div className="tk-sup-info-row"><span>القسم</span><b>{catLabel(s.cat)}</b></div>
                        <div className="tk-sup-info-row">
                            <span>{ro ? 'المصدر' : 'مورد أساسي'}</span>
                            {ro ? <span className="tk-sup-badge is-cat">موردين احصرلى</span> : s.core ? <span className="tk-sup-badge">مثبت في القائمة</span> : <b>لا</b>}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const supAddPanel = (
        <div className="tk-panel">
            <div className="tk-scr-head">
                <a className="tk-back" href="#/suppliers" aria-label="رجوع">›</a>
                <div className="tk-scr-titles">
                    <b>مورد جديد</b>
                    <span>مش محتاج تكتب كتير</span>
                </div>
            </div>

            <div className="tk-steps">
                <span className="tk-step is-on">1 · الاسم</span>
                <span className="tk-step">2 · المادة والسعر</span>
                <span className="tk-step">3 · اللينك</span>
            </div>

            <div className="tk-sup-form">
                <div className="tk-field">
                    <span className="tk-field-label">القسم <em className="tk-field-hint">مطلوب</em></span>
                    <div className="tk-chips tk-chips-flat">
                        {SUP_CATS.map((c) => (
                            <button
                                key={c.key}
                                type="button"
                                className={'tk-chip' + (supDraft.cat === c.key ? ' is-on' : '')}
                                aria-pressed={supDraft.cat === c.key}
                                onClick={() => setDraft('cat', c.key)}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>
                </div>

                <Txt label="اسم المورد" value={supDraft.name} onChange={(v) => setDraft('name', v)} placeholder="اسم الشركة أو المكتب" />
                <Txt label="التليفون (اختياري)" value={supDraft.phone} onChange={(v) => setDraft('phone', v)} dir="ltr" inputMode="tel" placeholder="0100 123 4567" />
                <Txt label="المادة" value={supDraft.prices[0].material} onChange={(v) => setDraftPrice('material', v)} placeholder="سيراميك أرضيات 60×60" />

                <div className="tk-field">
                    <span className="tk-field-label">الوحدة</span>
                    <div className="tk-chips tk-chips-flat">
                        {SUP_UNITS.map((u) => (
                            <button
                                key={u}
                                type="button"
                                className={'tk-chip' + (supDraft.prices[0].unit === u ? ' is-on' : '')}
                                aria-pressed={supDraft.prices[0].unit === u}
                                onClick={() => setDraftPrice('unit', u)}
                            >
                                {u}
                            </button>
                        ))}
                    </div>
                </div>

                <Txt label="السعر" value={supDraft.prices[0].price} onChange={(v) => setDraftPrice('price', v)} dir="ltr" inputMode="decimal" placeholder="0" />
                <Txt label="تاريخ السعر" value={supDraft.prices[0].date} onChange={(v) => setDraftPrice('date', v)} type="date" dir="ltr" />
                <div className="tk-paste-row">
                    <Txt label="لينك الموقع (اختياري)" value={supDraft.link} onChange={(v) => setDraft('link', v)} type="url" dir="ltr" placeholder="https://" />
                    <button type="button" className="tk-paste" onClick={pasteSupLink}>الصق</button>
                </div>

                <div className="tk-toggle-row">
                    <span className="tk-field-label">خليه مورد أساسي<em className="tk-field-hint">يفضل فوق في القائمة وبيتحفظ مع شغلك</em></span>
                    <button
                        type="button"
                        className={'tk-switch' + (supDraft.core ? ' is-on' : '')}
                        aria-pressed={supDraft.core}
                        onClick={() => setDraft('core', !supDraft.core)}
                    >
                        <span className="tk-switch-knob" />
                        <span>{supDraft.core ? 'أساسي' : 'عادي'}</span>
                    </button>
                </div>

                <button type="button" className="tk-btn is-primary tk-save-sup" onClick={saveSupplier}>احفظ المورد</button>
                {supMsg ? <p className="tk-sup-msg">{supMsg}</p> : null}
            </div>

            <div className="tk-info-box">
                لو بعتلي اسم المورد ولينكه على واتساب، أقدر أملأ الخانات دي لوحدي وانت بس تراجع السعر.
            </div>
        </div>
    );

    /* ---------- تشطيب ---------- */
    const finTrades = finData ? finData.trades : [];
    const finRows = finTrades.reduce((acc: { trade: FinTrade; item: FinItem; qty: number; sum: number }[], tr) => {
        tr.items.forEach((it) => {
            const q = num(fin[it.id]);
            acc.push({ trade: tr, item: it, qty: q, sum: q * it.price });
        });
        return acc;
    }, []);
    const finChosen = finRows.filter((r) => r.qty > 0);
    const finTotal = finChosen.reduce((a, r) => a + r.sum, 0);
    const finItemCount = finRows.length;
    const finTradeShown = finTrades.filter((tr) => finCat === 'all' || finCat === tr.key);
    const finPanel = (
        <div className="tk-panel">
            <div className="tk-scr-head">
                <div className="tk-scr-titles">
                    <b>تشطيب</b>
                    <span>بنود وأسعار تشطيب الشقة · {finItemCount} بند</span>
                </div>
                {finData && finData.priceLabel ? <span className="tk-fin-date">{finData.priceLabel}</span> : null}
            </div>

            {finData ? (
                <>
                    <div className="tk-fin-bar">
                        <div className="tk-fin-stat">
                            <span>بنود مختارة</span>
                            <b>{finChosen.length}</b>
                        </div>
                        <div className="tk-fin-stat tk-fin-total">
                            <span>الإجمالي</span>
                            <b>{money(finTotal)} ج.م</b>
                        </div>
                        {finChosen.length > 0 ? (
                            <button type="button" className="tk-fin-clear" onClick={clearFin}>امسح</button>
                        ) : null}
                    </div>

                    <div className="tk-chips" role="group" aria-label="أقسام التشطيب">
                        <button
                            type="button"
                            className={'tk-chip' + (finCat === 'all' ? ' is-on' : '')}
                            aria-pressed={finCat === 'all'}
                            onClick={() => setFinCat('all')}
                        >
                            الكل<span className="tk-chip-n">{finItemCount}</span>
                        </button>
                        {finTrades.map((tr) => (
                            <button
                                key={tr.key}
                                type="button"
                                className={'tk-chip' + (finCat === tr.key ? ' is-on' : '')}
                                aria-pressed={finCat === tr.key}
                                onClick={() => setFinCat(tr.key)}
                            >
                                {tr.name}
                            </button>
                        ))}
                    </div>

                    {finTradeShown.map((tr) => (
                        <div className="tk-sup-group" key={tr.key}>
                            <div className="tk-sup-group-h">
                                <b>{tr.name}</b>
                                <span>{tr.items.length} {plural(tr.items.length, 'بند', 'بنود')}</span>
                            </div>
                            {tr.items.map((it) => {
                                const q = num(fin[it.id]);
                                return (
                                    <div className={'tk-fin-row' + (q > 0 ? ' is-on' : '')} key={it.id}>
                                        <div className="tk-fin-main">
                                            <b>{it.name}</b>
                                            {it.basis ? <span>{it.basis}</span> : null}
                                            {it.waste > 0 ? <em>+{it.waste}% هالك على الخامات</em> : null}
                                        </div>
                                        <div className="tk-fin-price">
                                            <b>{money(it.price)}</b>
                                            <i>ج.م / {it.unit}</i>
                                        </div>
                                        <div className="tk-fin-qty">
                                            <input
                                                dir="ltr"
                                                inputMode="decimal"
                                                value={fin[it.id] || ''}
                                                placeholder="0"
                                                aria-label={'كمية ' + it.name + ' (' + it.unit + ')'}
                                                onChange={(e) => setFin(it.id, e.target.value)}
                                            />
                                            <span>{it.unit}</span>
                                        </div>
                                        <div className="tk-fin-sum">{q > 0 ? money(q * it.price) : '—'}</div>
                                    </div>
                                );
                            })}
                        </div>
                    ))}

                    <div className="tk-info-box">
                        الأسعار دي من صفحة «شطبلي» بتاريخ {finData.priceLabel || '١٢ ديسمبر ٢٠٢٦'}، وبتتحدّث من ملف في الريبو من غير كود.
                        الإجمالي هنا = الكمية اللي انت كتبتها × سعر الوحدة، من غير هالك — لو عايز تحسب هالك، زود الكمية نفسها.
                    </div>

                    {finData.excluded.length > 0 ? (
                        <details className="tk-fin-more">
                            <summary>بنود مش داخلة في المقايسة ({finData.excluded.length})</summary>
                            <p>{finData.excluded.join(' · ')}</p>
                        </details>
                    ) : null}
                </>
            ) : (
                <div className="tk-empty">
                    <b>ملف أسعار التشطيب مش متحمّل</b>
                    <span>افتح الصفحة وانت على النت مرة واحدة، وبعدها الأسعار بتتحفظ على جهازك وتشتغل من غير نت.</span>
                </div>
            )}
        </div>
    );

    /* ---------- الرئيسية ---------- */
    const homePanel = (
        <div className="tk-panel">
            <div className="tk-scr-head">
                <div className="tk-scr-titles">
                    <b>ابدأ من هنا</b>
                    <span>اختار القسم اللي انت فيه</span>
                </div>
            </div>
            <div className="tk-tiles">
                <a className="tk-tile" href="#/rooms">
                    <b>الشيت</b>
                    <span>مقاسات الأوض وشيت الحصر</span>
                    <em>{rooms.length} أوضة · {fmt(t.area)} م²</em>
                </a>
                <a className="tk-tile" href="#/makayasa">
                    <b>المقايسة</b>
                    <span>البنود المحسوبة والبنود اللي لسه</span>
                    <em>{scopeItems.length} بند محسوب</em>
                </a>
                <a className="tk-tile" href="#/suppliers">
                    <b>الموردين</b>
                    <span>موردينك وأسعارهم</span>
                    <em>{supRows.length === 0 ? 'لسه مفيش موردين' : supRows.length + ' ' + plural(supRows.length, 'مورد', 'موردين')}</em>
                </a>
                <a className="tk-tile" href="#/finishing">
                    <b>تشطيب</b>
                    <span>بنود تشطيب الشقة وأسعارها</span>
                    <em>{finItemCount} بند · {finData && finData.priceLabel ? finData.priceLabel : 'أسعار ١٢ ديسمبر'}</em>
                </a>
                <a className="tk-tile is-soon" href="#/sanayeya">
                    <b>الصنايعية<i>قريبًا</i></b>
                    <span>الصنايعي وشغله ورقمه</span>
                    <em>لسه بنجهزه</em>
                </a>
            </div>
            <Caption>الأرقام اللي فوق بتتحدث لوحدها من الأوض والإعدادات. كل حاجة بتتحفظ على جهازك.</Caption>
        </div>
    );

    /* ---------- الصنايعية (قريبًا) ---------- */
    const sanayeyaPanel = (
        <div className="tk-panel">
            <div className="tk-scr-head">
                <a className="tk-back" href="#/" aria-label="رجوع">›</a>
                <div className="tk-scr-titles">
                    <b>الصنايعية</b>
                    <span>لسه في الطريق</span>
                </div>
                <span className="tk-badge">قريبًا</span>
            </div>
            <div className="tk-empty">
                <b>الصنايعية لسه مش جاهزين</b>
                <span>هنحط هنا الصنايعية اللي بتتعامل معاهم: الاسم، الشغل، ورقم التليفون. لسه بنجهزه.</span>
                <a className="tk-btn is-primary" href="#/suppliers">روح للموردين</a>
            </div>
        </div>
    );

    const supNew = path === '/suppliers/new';
    const supDetailId = path.indexOf('/suppliers/') === 0 ? path.slice('/suppliers/'.length) : '';
    const supCurrent: (Supplier & { fromCatalog?: boolean }) | null = !supNew && supDetailId
        ? (sup.find((x) => x.id === supDetailId) || (catalog.find((x) => x.id === supDetailId) as any) || null)
        : null;
    const isSupRoute = path.indexOf('/suppliers') === 0;

    return (
        <FileCard lang="ar" dir="rtl">
            {isSupRoute ? null : (
                <Header
                    title="احصرلى"
                    fact="حصر كميات التشطيبات"
                    intro="اكتب مقاسات الأوض، والشيت بيتحسب لوحده. شغلك بيتحفظ على جهازك، وفي كود حفظ للاحتياط."
                />
            )}

            {canInstall && !isSupRoute ? (
                <div className="tk-install">
                    <span>نزّل احصرلى على شاشتك وافتحه من غير نت</span>
                    <button type="button" className="file-button is-compact is-primary" onClick={install}>
                        تثبيت
                    </button>
                </div>
            ) : null}

            <div className="tk-app">
            <nav className="tk-sections" aria-label="أقسام التطبيق">
                <a href="#/" className={'tk-sec' + (path === '/' ? ' is-on' : '')} aria-current={path === '/' ? 'page' : undefined}>الرئيسية</a>
                <a href="#/rooms" className={'tk-sec' + (isSheet ? ' is-on' : '')} aria-current={isSheet ? 'page' : undefined}>الشيت</a>
                <a href="#/makayasa" className={'tk-sec' + (path === '/makayasa' ? ' is-on' : '')} aria-current={path === '/makayasa' ? 'page' : undefined}>المقايسة</a>
                <a href="#/suppliers" className={'tk-sec' + (isSupRoute ? ' is-on' : '')} aria-current={isSupRoute ? 'page' : undefined}>الموردين</a>
                <a href="#/finishing" className={'tk-sec' + (path === '/finishing' ? ' is-on' : '')} aria-current={path === '/finishing' ? 'page' : undefined}>تشطيب</a>
                <a href="#/sanayeya" className={'tk-sec' + (path === '/sanayeya' ? ' is-on' : '')} aria-current={path === '/sanayeya' ? 'page' : undefined}>الصنايعية</a>
            </nav>
            {isSupRoute ? null : (
                <div className="tk-bar" role="status">
                    <div className="tk-stat"><span>المساحة</span><span className="tk-stat-v"><b>{fmt(t.area)}</b><i>م²</i></span></div>
                    <div className="tk-stat"><span>الطوب</span><span className="tk-stat-v"><b>{raw(t.bricks, 0)}</b><i>طوبة</i></span></div>
                    <div className={'tk-stat tk-stat-total' + (grand > 0 ? '' : ' is-zero')}>
                        <span>الإجمالي</span><span className="tk-stat-v"><b>{money(grand)}</b><i>ج.م</i></span>
                    </div>
                </div>
            )}

            {isSheet ? (
                <nav className="tk-tabs" aria-label="أقسام الشيت">
                    <NavLink to="/rooms" end className="tk-tab">الأوض<span className="tk-tab-n">{rooms.length}</span></NavLink>
                    <NavLink to="/settings" className="tk-tab">الإعدادات</NavLink>
                    <NavLink to="/sheet" className="tk-tab">شيت الحصر</NavLink>
                </nav>
            ) : null}
            {supNew ? supAddPanel : supCurrent ? supDetailPanel(supCurrent) : (
                <Routes>
                    <Route path="/" element={homePanel} />
                    <Route path="/rooms" element={roomsPanel} />
                    <Route path="/settings" element={settingsPanel} />
                    <Route path="/sheet" element={sheetPanel} />
                    <Route path="/makayasa" element={makayasaPanel} />
                    <Route path="/finishing" element={finPanel} />
                    <Route path="/sanayeya" element={sanayeyaPanel} />
                    <Route path="/suppliers" element={supListPanel} />
                </Routes>
            )}
            </div>

            {isSupRoute ? null : (
                <>
                <Callout title="دي أرقام تقديرية" tone="warning">
                    محسوبة من المقاسات اللي انت كتبتها، مش من قياس على المسقط. المباني من غير خصم الفتحات ومن غير أعمدة أو كمرات.
                </Callout>

                <Closing>الحساب كله بيتم على جهازك ومفيش حاجة بتتبعت لأي مكان، والشيت بيفتح من غير نت. شغلك بيتحفظ على جهازك لوحده، والكود اللي في شيت الحصر للاحتياط أو لنقل الشغل لجهاز تاني.</Closing>
                <Callout title="الدعم">
                    في حاجة مش واضحة، أو عندك اقتراح أو عايز تبعت ملاحظة؟{' '}
                    <a href="https://github.com/ahmed-fekrey" target="_blank" rel="noreferrer">github.com/ahmed-fekrey</a>
                    {' '}أو كلّمنا على{' '}
                    <a href="tel:+201023866563" dir="ltr">01023866563</a>
                </Callout>

                <Callout title="الملاحظات">
                    <textarea
                        className="tk-note"
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="لو عندك ملاحظة على الأبلكيشن أو حاجة عايزها تتطور اكتبها هنا"
                        aria-label="ملاحظات"
                    />
                    <a
                        className={'file-button is-compact tk-note-send' + (note.trim() ? '' : ' is-off')}
                        href={note.trim() ? 'https://wa.me/201023866563?text=' + encodeURIComponent(note.trim()) : undefined}
                        target="_blank"
                        rel="noreferrer"
                        aria-disabled={note.trim() ? undefined : true}
                        onClick={(e) => {
                            if (!note.trim()) e.preventDefault();
                        }}
                    >
                        ابعت على واتساب
                    </a>
                </Callout>
                </>
            )}

        </FileCard>
    );
}
