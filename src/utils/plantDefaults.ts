import { InventoryItem, MaintenanceTask } from '../types';

function daysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export const INITIAL_INVENTORY_ITEMS: InventoryItem[] = [
  {
    id: 'inv-cartridge-5',
    name: 'فلتر كارتريدج 5 ميكرون',
    category: 'filters',
    quantity: 48,
    minQuantity: 20,
    unit: 'قطعة',
    location: 'رف A1',
  },
  {
    id: 'inv-cip-acid',
    name: 'محلول غسيل حمضي (CIP Acid)',
    category: 'chemicals',
    quantity: 120,
    minQuantity: 50,
    unit: 'لتر',
    location: 'مخزن الكيماويات B1',
  },
  {
    id: 'inv-cip-alkali',
    name: 'محلول غسيل قلوي (CIP Alkaline)',
    category: 'chemicals',
    quantity: 45,
    minQuantity: 50,
    unit: 'لتر',
    location: 'مخزن الكيماويات B2',
  },
  {
    id: 'inv-antiscalant',
    name: 'مانع ترسبات (Antiscalant)',
    category: 'chemicals',
    quantity: 180,
    minQuantity: 60,
    unit: 'لتر',
    location: 'مخزن الكيماويات C1',
  },
  {
    id: 'inv-pump-seal',
    name: 'مانع تسرب ميكانيكي للمضخات (Mechanical Seal)',
    category: 'mechanical',
    quantity: 6,
    minQuantity: 4,
    unit: 'طقم',
    location: 'رف M3',
  },
  {
    id: 'inv-ro-membrane',
    name: 'غشاء تناضح عكسي 8040 (SWRO Membrane)',
    category: 'membranes',
    quantity: 8,
    minQuantity: 4,
    unit: 'عنصر',
    location: 'مخزن الأغشية R1',
  },
];

export const INITIAL_MAINTENANCE_TASKS: MaintenanceTask[] = [
  {
    id: 'mt-swro-cip',
    title: 'غسيل كيميائي لأغشية SWRO (دورة CIP كاملة)',
    departmentId: 'swro',
    category: 'cip',
    intervalDays: 30,
    lastDoneAt: daysFromToday(-28),
    nextDueAt: daysFromToday(2),
    sparePartId: 'inv-cip-acid',
    sparePartQty: 25,
    notes: 'فحص فرق الضغط (ΔP) والملوحة بعد الغسيل الحمضي والقلوي.',
  },
  {
    id: 'mt-cartridge-change',
    title: 'تغيير فلاتر الكارتريدج 5 ميكرون',
    departmentId: 'mmf',
    category: 'filter',
    intervalDays: 21,
    lastDoneAt: daysFromToday(-23),
    nextDueAt: daysFromToday(-2),
    sparePartId: 'inv-cartridge-5',
    sparePartQty: 12,
    notes: 'التأكد من ثبات الضغط قبل وبعد الفلتر بعد الاستبدال.',
  },
  {
    id: 'mt-hpp-seal',
    title: 'فحص وصيانة مضخة الضغط العالي ومانع التسرب',
    departmentId: 'swro',
    category: 'pump',
    intervalDays: 45,
    lastDoneAt: daysFromToday(-30),
    nextDueAt: daysFromToday(15),
    sparePartId: 'inv-pump-seal',
    sparePartQty: 1,
    notes: 'فحص الاهتزاز والحرارة ومستوى زيت التبريد.',
  },
  {
    id: 'mt-ph-calib',
    title: 'معايرة حساسات pH و TDS في المختبر والخط',
    departmentId: 'lab',
    category: 'calibration',
    intervalDays: 14,
    lastDoneAt: daysFromToday(-7),
    nextDueAt: daysFromToday(7),
    notes: 'معايرة باستخدام محاليل pH 4 / 7 / 10 القياسية.',
  },
];
