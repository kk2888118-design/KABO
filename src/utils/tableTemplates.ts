import * as XLSX from 'xlsx';
import { TableColumn } from '../types';
import { Lang } from './i18n';

export interface PlantTableTemplate {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  suggestedDeptId: string;
  entryMode: 'columns' | 'rows';
  paramColId?: string;
  unitColId?: string;
  lockStructure?: boolean;
  columns: TableColumn[];
  rows: Record<string, any>[];
}

export const PLANT_TABLE_TEMPLATES: PlantTableTemplate[] = [
  {
    id: 'tpl-swro-2h',
    nameAr: 'متابعة وحدة SWRO (الضغوط والتدفق والملوحة)',
    nameEn: 'SWRO Train Monitoring (Pressure, Flow, TDS)',
    descAr: 'جدول جاهز لحساب فرق الضغط ΔP ونسبة الاستخلاص مع تنبيهات الملوحة',
    descEn: 'Ready log calculating ΔP & recovery % with TDS alert bounds',
    suggestedDeptId: 'swro',
    entryMode: 'columns',
    lockStructure: true,
    columns: [
      { id: 'col_1', name: 'رقم الوحدة', type: 'text' },
      { id: 'col_2', name: 'ضغط الدخول (bar)', type: 'number', min: 45, max: 68 },
      { id: 'col_3', name: 'ضغط الخروج المركز (bar)', type: 'number', min: 40, max: 66 },
      { id: 'col_4', name: 'فرق الضغط ΔP', type: 'number', formula: 'col_2 - col_3', max: 3.5 },
      { id: 'col_5', name: 'تدفق المنتج (m³/h)', type: 'number', min: 20, max: 250 },
      { id: 'col_6', name: 'ملوحة المنتج (ppm)', type: 'number', min: 10, max: 450 },
    ],
    rows: [
      { col_1: 'SWRO-1', col_2: 61.5, col_3: 59.8, col_4: 1.7, col_5: 112, col_6: 210 },
      { col_1: 'SWRO-2', col_2: 62.0, col_3: 60.1, col_4: 1.9, col_5: 110, col_6: 225 },
    ],
  },
  {
    id: 'tpl-chemicals-daily',
    nameAr: 'استهلاك الكيماويات والجرعات اليومية',
    nameEn: 'Daily Chemical Dosing & Consumption',
    descAr: 'حساب الكمية المستهلكة تلقائياً (الرصيد السابق - الرصيد الحالي) مع تنبيه المخزون',
    descEn: 'Auto-calculates daily usage (opening - closing) with low-level alert',
    suggestedDeptId: 'chemical',
    entryMode: 'columns',
    lockStructure: true,
    columns: [
      { id: 'col_1', name: 'المادة الكيميائية', type: 'text' },
      { id: 'col_2', name: 'رصيد البداية (لتر)', type: 'number', min: 50 },
      { id: 'col_3', name: 'الرصيد الحالي (لتر)', type: 'number', min: 50 },
      { id: 'col_4', name: 'الاستهلاك اليومي', type: 'number', formula: 'col_2 - col_3', min: 0 },
      { id: 'col_5', name: 'معدل الحقن (ppm)', type: 'number', min: 0.5, max: 15 },
    ],
    rows: [
      { col_1: 'مانع الترسيب Antiscalant', col_2: 850, col_3: 795, col_4: 55, col_5: 3.2 },
      { col_1: 'ميتابيسلفيت الصوديوم SMBS', col_2: 620, col_3: 580, col_4: 40, col_5: 4.0 },
    ],
  },
  {
    id: 'tpl-mmf-sdi',
    nameAr: 'الفلاتر الرملية MMF ومؤشر SDI',
    nameEn: 'MMF Filters & SDI Matrix',
    descAr: 'جدول صفوف براميترات لمتابعة الغسيل العكسي وفحص العكارة و SDI على مدار الساعات',
    descEn: 'Row-parameter matrix tracking turbidity, ΔP & SDI across reading times',
    suggestedDeptId: 'mmf',
    entryMode: 'rows',
    paramColId: 'col_1',
    unitColId: 'col_2',
    lockStructure: true,
    columns: [
      { id: 'col_1', name: 'البند / القياس', type: 'text' },
      { id: 'col_2', name: 'الوحدة', type: 'text' },
      { id: 'col_3', name: '08:00 AM', type: 'number' },
      { id: 'col_4', name: '02:00 PM', type: 'number' },
    ],
    rows: [
      { col_1: 'ضغط دخول الفلتر', col_2: 'bar', col_3: 3.4, col_4: 3.5 },
      { col_1: 'ضغط خروج الفلتر', col_2: 'bar', col_3: 3.1, col_4: 3.15 },
      { col_1: 'العكارة بعد الفلتر', col_2: 'NTU', col_3: 0.35, col_4: 0.38 },
      { col_1: 'مؤشر كثافة الطمي SDI', col_2: 'SDI15', col_3: 2.6, col_4: 2.8 },
    ],
  },
  {
    id: 'tpl-electrical-amps',
    nameAr: 'أحمال المحركات الكهربائية والأمبير',
    nameEn: 'Electrical Motors & Amps Inspection',
    descAr: 'متابعة الجهد، شدة التيار (أمبير)، القدرة والحرارة مع حد أقصى للأمان',
    descEn: 'Voltage, current amps, power kW & temperature with safety max limits',
    suggestedDeptId: 'electrical',
    entryMode: 'columns',
    lockStructure: true,
    columns: [
      { id: 'col_1', name: 'اسم المضخة / المحرك', type: 'text' },
      { id: 'col_2', name: 'الجهد (V)', type: 'number', min: 360, max: 420 },
      { id: 'col_3', name: 'التيار (A)', type: 'number', min: 10, max: 220 },
      { id: 'col_4', name: 'القدرة (kW)', type: 'number', min: 5, max: 350 },
      { id: 'col_5', name: 'حرارة المحرك (°C)', type: 'number', min: 20, max: 75 },
    ],
    rows: [
      { col_1: 'HPP-1 (مضخة الضغط العالي)', col_2: 398, col_3: 145, col_4: 92, col_5: 54 },
      { col_1: 'Feed Pump-1 (التغذية)', col_2: 395, col_3: 68, col_4: 41, col_5: 46 },
    ],
  },
];

export function downloadSampleExcelTemplate(mode: 'columns' | 'rows', lang: Lang = 'ar') {
  const isEn = lang === 'en';
  const rowsData =
    mode === 'columns'
      ? isEn
        ? [
            ['Unit', 'Inlet Pressure (bar)', 'Permeate Flow (m3/h)', 'Product TDS (ppm)', 'Notes'],
            ['SWRO-1', 61.5, 110, 215, 'Normal operation'],
            ['SWRO-2', 62.1, 108, 228, 'Stable'],
          ]
        : [
            ['اسم الوحدة', 'ضغط الدخول (bar)', 'تدفق المنتج (m3/h)', 'ملوحة المنتج (ppm)', 'ملاحظات'],
            ['SWRO-1', 61.5, 110, 215, 'تشغيل مستقر'],
            ['SWRO-2', 62.1, 108, 228, 'مستقر'],
          ]
      : isEn
      ? [
          ['Parameter', 'Unit', '08:00 AM', '12:00 PM', '04:00 PM'],
          ['Feed Pressure', 'bar', 61.2, 61.5, 61.4],
          ['Permeate Flow', 'm3/h', 112, 111, 113],
          ['Product TDS', 'ppm', 210, 215, 212],
        ]
      : [
          ['البند / القياس', 'الوحدة', '08:00 ص', '12:00 م', '04:00 م'],
          ['ضغط التغذية', 'bar', 61.2, 61.5, 61.4],
          ['تدفق المنتج', 'm3/h', 112, 111, 113],
          ['ملوحة المنتج', 'ppm', 210, 215, 212],
        ];

  const ws = XLSX.utils.aoa_to_sheet(rowsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, mode === 'columns' ? 'Template_Columns' : 'Template_Matrix');
  const fileName =
    mode === 'columns'
      ? 'RO_KABO_Template_Columns.xlsx'
      : 'RO_KABO_Template_Matrix.xlsx';
  XLSX.writeFile(wb, fileName);
}
