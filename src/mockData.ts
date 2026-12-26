import { Department, User, MeterReading, PlantAlert } from './types';

export const INITIAL_USERS: User[] = [
  // Founder (1)
  { id: 'f1', name: 'KABO', username: 'kabo', email: 'kabo@rokabo.com', role: 'founder', title: 'رئيس مجلس الإدارة والمؤسس', phone: '+966 50 000 0001' },
];

export const INITIAL_DEPARTMENTS: Department[] = [
  {
    id: 'mmf',
    name: 'قسم الفلاتر الرملية MMF',
    code: 'MMF-05',
    icon: 'Filter',
    description: 'تصفية المياه الابتدائية وإزالة العوالق عبر 5 محطات ترشيح متعددة الوسائط',
    unitCount: 5,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'swro',
    name: 'قسم التناضح العكسي لمياه البحر SWRO',
    code: 'SWRO-07',
    icon: 'Waves',
    description: 'تحلية مياه البحر عبر 7 محطات ضغط عالي واسترجاع الطاقة ERD',
    unitCount: 7,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'bwro',
    name: 'قسم المياه قليلة الملوحة BWRO',
    code: 'BWRO-02',
    icon: 'Droplets',
    description: 'معالجة وتحلية الآبار والمياه قليلة الملوحة (وحدتان، كل وحدة تحتوي على 2 Train)',
    unitCount: 2,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'edi',
    name: 'قسم إزالة الأيونات والأسرة المخلوطة EDI & MB',
    code: 'EDI-01',
    icon: 'Cpu',
    description: 'إنتاج المياه فائقة النقاوة عبر تقنية EDI والأسرة المخلوطة',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'chem',
    name: 'قسم الكيمكال والسامري',
    code: 'CHEM-01',
    icon: 'FlaskConical',
    description: 'إدارة الكيماويات، المضادات الحيوية، موانع الترسب، والتعقيم والسامري',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'hr',
    name: 'قسم الموارد البشرية HR',
    code: 'HR-01',
    icon: 'Users',
    description: 'إدارة شؤون الموظفين، الحضور، الرواتب، وجداول المناوبات',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'design',
    name: 'إدارة البيانات',
    code: 'DATA-01',
    icon: 'PenTool',
    description: 'إدارة البيانات وتصميم الجداول الهندسية وتوزيعها على الأقسام',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'finance',
    name: 'قسم المالية والمحاسبة',
    code: 'FIN-01',
    icon: 'Receipt',
    description: 'إدارة التكاليف التشغيلية، الإيرادات والميزانيات',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'warehouse',
    name: 'قسم المستودعات وقطع الغيار',
    code: 'WH-01',
    icon: 'Warehouse',
    description: 'إدارة المخزون الاستراتيجي، الكيماويات وقطع الغيار',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'maintenance',
    name: 'قسم الصيانة الميكانيكية',
    code: 'MAINT-01',
    icon: 'Wrench',
    description: 'الصيانة الوقائية والعلاجية للمضخات، الصمامات وشبكة الأنابيب',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  },
  {
    id: 'electrical',
    name: 'قسم الكهرباء وأنظمة التحكم',
    code: 'ELEC-01',
    icon: 'Zap',
    description: 'صيانة المحولات، لوحات VFD، محركات الضغط العالي وأنظمة SCADA',
    unitCount: 1,
    supervisorId: 'f1',
    memberIds: []
  }
];

export const INITIAL_READINGS: MeterReading[] = [
  {
    id: 'rd-1',
    departmentId: 'swro',
    unitIndex: 1,
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    recordedBy: 'حسام باوزير',
    pressure: 64.5,
    flow: 1250,
    tds: 320,
    ph: 7.4,
    temperature: 28.5,
    power: 340,
    recovery: 48.2,
    status: 'normal',
    notes: 'الضغوط مستقرة ومعدل التدفق ضمن المعيار الطبيعي.',
    aiAnalyzed: true,
    aiRecommendations: 'الأداء ممتاز. حافظ على معدل الجرعات الحالي.'
  },
  {
    id: 'rd-2',
    departmentId: 'swro',
    unitIndex: 3,
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    recordedBy: 'أيمن الكثيري',
    pressure: 71.2,
    flow: 1100,
    tds: 480,
    ph: 6.9,
    temperature: 29.1,
    power: 390,
    recovery: 42.0,
    status: 'warning',
    notes: 'ارتفاع طفيف في ضغط وحدة SWRO 3 وزيادة TDS مقارنة بالمعتاد.',
    aiAnalyzed: true,
    aiRecommendations: 'يُوصى بفحص فرق الضغط (DP) عبر غشاء المبرين وعمل غسيل كيميائي احترازي خلال 48 ساعة.'
  },
  {
    id: 'rd-3',
    departmentId: 'mmf',
    unitIndex: 2,
    timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
    recordedBy: 'راشد الجهني',
    pressure: 2.8,
    flow: 2400,
    tds: 38000,
    ph: 7.8,
    temperature: 28.0,
    power: 45,
    recovery: 90,
    status: 'normal',
    notes: 'الفلتر الرملي MMF رقم 2 يعمل بكفاءة وفرق الضغط أقل من 0.5 بار.',
    aiAnalyzed: true,
    aiRecommendations: 'الحالة مستقرة.'
  },
  {
    id: 'rd-4',
    departmentId: 'chem',
    unitIndex: 1,
    timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
    recordedBy: 'سامي الشهري',
    pressure: 4.2,
    flow: 15,
    tds: 1200,
    ph: 6.2,
    temperature: 26.5,
    power: 12,
    recovery: 100,
    status: 'normal',
    notes: 'جرعات مانع الترسب (Antiscalant) والصودا الكاوية منتظمة.',
    aiAnalyzed: true,
    aiRecommendations: 'المخزون الكيميائي يكفي لمدة 14 يوماً.'
  }
];

export const INITIAL_ALERTS: PlantAlert[] = [
  {
    id: 'alt-1',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    departmentId: 'swro',
    level: 'warning',
    message: 'ارتفاع ضغط التفاضلي (DP) في محطة SWRO رقم 3 فوق 1.8 بار.',
    resolved: false
  },
  {
    id: 'alt-2',
    timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
    departmentId: 'electrical',
    level: 'info',
    message: 'اكتمال الفحص الدوري لمحولات الجهد العالي في المحطة الرئيسية.',
    resolved: true
  }
];

export const INITIAL_CUSTOM_TABLES: any[] = [
  {
    id: 'tbl-swro-daily',
    title: 'جدول متابعة وحدات SWRO اليومي',
    description: 'تسجيل الضغوط وتدفق المنتج والملوحة لكل وحدة تحلية مياه بحر، مع حساب فرق الضغط تلقائياً.',
    targetDepartmentId: 'swro',
    entryMode: 'columns',
    columns: [
      { id: 'time', name: 'وقت القراءة', type: 'text' },
      { id: 'p_in', name: 'ضغط الدخول (bar)', type: 'number', min: 45, max: 70 },
      { id: 'p_out', name: 'ضغط الخروج (bar)', type: 'number', min: 40, max: 68 },
      { id: 'dp', name: 'فرق الضغط (bar)', type: 'number', formula: '=B - C', max: 3.5 },
      { id: 'flow', name: 'تدفق المنتج (m³/h)', type: 'number', min: 20, max: 250 },
      { id: 'tds', name: 'الملوحة (ppm)', type: 'number', min: 10, max: 500 },
    ],
    rows: [
      { time: '08:00 ص', p_in: 62.0, p_out: 60.4, dp: 1.6, flow: 145, tds: 280, _recordedUnit: 'وحدة #1', _recordedAt: '08:00 ص', _recordedBy: 'فريق التشغيل' },
      { time: '12:00 م', p_in: 62.4, p_out: 60.7, dp: 1.7, flow: 144, tds: 290, _recordedUnit: 'وحدة #2', _recordedAt: '12:00 م', _recordedBy: 'فريق التشغيل' },
    ],
    createdBy: 'إدارة البيانات',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tbl-mmf-daily',
    title: 'جدول متابعة الفلاتر الرملية MMF',
    description: 'متابعة ضغط دخول وخروج الفلتر الرملي وفرق الضغط والعكارة لتحديد موعد الغسيل العكسي.',
    targetDepartmentId: 'mmf',
    entryMode: 'columns',
    columns: [
      { id: 'time', name: 'وقت القراءة', type: 'text' },
      { id: 'p_in', name: 'ضغط الدخول (bar)', type: 'number', min: 1.5, max: 5.5 },
      { id: 'p_out', name: 'ضغط الخروج (bar)', type: 'number', min: 1.0, max: 5.0 },
      { id: 'dp', name: 'فرق الضغط (bar)', type: 'number', formula: '=B - C', max: 1.0 },
      { id: 'ntu', name: 'العكارة (NTU)', type: 'number', min: 0, max: 1.5 },
    ],
    rows: [
      { time: '08:00 ص', p_in: 3.4, p_out: 3.1, dp: 0.3, ntu: 0.35, _recordedUnit: 'وحدة #1', _recordedAt: '08:00 ص', _recordedBy: 'فريق التشغيل' },
    ],
    createdBy: 'إدارة البيانات',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tbl-bwro-daily',
    title: 'جدول متابعة وحدات BWRO اليومي',
    description: 'تسجيل ضغط التشغيل وتدفق التغذية والمنتج والملوحة لوحدات المياه قليلة الملوحة.',
    targetDepartmentId: 'bwro',
    entryMode: 'columns',
    columns: [
      { id: 'time', name: 'وقت القراءة', type: 'text' },
      { id: 'pressure', name: 'ضغط التشغيل (bar)', type: 'number', min: 8, max: 25 },
      { id: 'flow_in', name: 'تدفق التغذية (m³/h)', type: 'number', min: 10, max: 300 },
      { id: 'flow_out', name: 'تدفق المنتج (m³/h)', type: 'number', min: 5, max: 250 },
      { id: 'recovery', name: 'الاسترجاع (%)', type: 'number', formula: '=ROUND((D / C) * 100, 1)' },
      { id: 'tds', name: 'الملوحة (ppm)', type: 'number', min: 5, max: 400 },
    ],
    rows: [
      { time: '08:00 ص', pressure: 14.5, flow_in: 120, flow_out: 90, recovery: 75, tds: 110, _recordedUnit: 'وحدة #1', _recordedAt: '08:00 ص', _recordedBy: 'فريق التشغيل' },
    ],
    createdBy: 'إدارة البيانات',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tbl-chem-daily',
    title: 'جدول متابعة الكيماويات اليومي',
    description: 'متابعة أرصدة خزانات الكيماويات والكمية المستهلكة تلقائياً ومعدل الحقن.',
    targetDepartmentId: 'chem',
    entryMode: 'columns',
    columns: [
      { id: 'item', name: 'اسم المادة', type: 'text' },
      { id: 'prev_lvl', name: 'الرصيد السابق (لتر)', type: 'number', min: 50 },
      { id: 'curr_lvl', name: 'الرصيد الحالي (لتر)', type: 'number', min: 50 },
      { id: 'used', name: 'المستهلك اليومي (لتر)', type: 'number', formula: '=B - C', min: 0 },
      { id: 'dose', name: 'معدل الحقن (ppm)', type: 'number', min: 0, max: 20 },
    ],
    rows: [
      { item: 'مانع الترسيب (Antiscalant)', prev_lvl: 850, curr_lvl: 810, used: 40, dose: 3.2, _recordedAt: '08:00 ص', _recordedBy: 'فريق التشغيل' },
      { item: 'الكلور / هيبوكلوريت (Hypo)', prev_lvl: 1200, curr_lvl: 1150, used: 50, dose: 2.5, _recordedAt: '08:00 ص', _recordedBy: 'فريق التشغيل' },
    ],
    createdBy: 'إدارة البيانات',
    createdAt: new Date().toISOString(),
  },
];



