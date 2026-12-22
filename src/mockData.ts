import { Department, User, MeterReading, PlantAlert } from './types';

export const INITIAL_USERS: User[] = [
  // Founders (2)
  { id: 'f1', name: 'الشيخ راشد الكابو', email: 'rashid@rokabo.com', role: 'founder', title: 'رئيس مجلس الإدارة والمؤسس', phone: '+966 50 000 0001' },
  { id: 'f2', name: 'م. سلطان الكابو', email: 'sultan@rokabo.com', role: 'founder', title: 'المؤسس الشريك والمستشار الأعلى', phone: '+966 50 000 0002' },

  // Managers (3)
  { id: 'm1', name: 'م. خالد العنزي', email: 'khaled.m@rokabo.com', role: 'manager', title: 'مدير عمليات المحطة والإنتاج', phone: '+966 55 111 2222' },
  { id: 'm2', name: 'م. سارة القحطاني', email: 'sara.q@rokabo.com', role: 'manager', title: 'مدير الصيانة والجودة الفنية', phone: '+966 55 222 3333' },
  { id: 'm3', name: 'أ. فيصل الشمري', email: 'faisal.s@rokabo.com', role: 'manager', title: 'مدير الإدارة المالية والموارد البشرية', phone: '+966 55 333 4444' },

  // General Supervisors (3)
  { id: 'sup-gen1', name: 'م. تركي الدوسري', email: 'turki@rokabo.com', role: 'supervisor', title: 'رئيس مشرفي المناوبات (الفترة الصباحية)', phone: '+966 56 111 1111' },
  { id: 'sup-gen2', name: 'م. نايف العتيبي', email: 'nayef@rokabo.com', role: 'supervisor', title: 'رئيس مشرفي المناوبات (الفترة المسائية)', phone: '+966 56 222 2222' },
  { id: 'sup-gen3', name: 'م. جابر الحربي', email: 'jaber@rokabo.com', role: 'supervisor', title: 'رئيس مهندسي الصيانة والموثوقية', phone: '+966 56 333 3333' },

  // Departments Staff (Supervisor + 4 members for each of the 11 departments)
  // 1. Chemical & Samry
  { id: 'u-chem-sup', name: 'م. سعيد الغامدي', email: 'saeed.chem@rokabo.com', role: 'supervisor', departmentId: 'chem', title: 'مشرف قسم الكيمكال والسامري' },
  { id: 'u-chem-1', name: 'عمر باصبرين', email: 'omar.c1@rokabo.com', role: 'member', departmentId: 'chem', title: 'فني تحضير كيماويات' },
  { id: 'u-chem-2', name: 'سامي الشهري', email: 'sami.c2@rokabo.com', role: 'member', departmentId: 'chem', title: 'فني قياس جرعات (Dosing)' },
  { id: 'u-chem-3', name: 'حسن العمري', email: 'hassan.c3@rokabo.com', role: 'member', departmentId: 'chem', title: 'اختصاصي مختبر مياه' },
  { id: 'u-chem-4', name: 'بدر الزهراني', email: 'badr.c4@rokabo.com', role: 'member', departmentId: 'chem', title: 'فني معالجة سامري' },

  // 2. MMF (5 units)
  { id: 'u-mmf-sup', name: 'م. وليد البلوي', email: 'waleed.mmf@rokabo.com', role: 'supervisor', departmentId: 'mmf', title: 'مشرف قسم الفلاتر الرملية MMF' },
  { id: 'u-mmf-1', name: 'راشد الجهني', email: 'rashed.m1@rokabo.com', role: 'member', departmentId: 'mmf', title: 'فني تشغيل MMF وحدة 1-3' },
  { id: 'u-mmf-2', name: 'سلطان المرواني', email: 'sultan.m2@rokabo.com', role: 'member', departmentId: 'mmf', title: 'فني تشغيل MMF وحدة 4-5' },
  { id: 'u-mmf-3', name: 'فهد السبيعي', email: 'fahad.m3@rokabo.com', role: 'member', departmentId: 'mmf', title: 'مسؤول الغسيل العكسي (Backwash)' },
  { id: 'u-mmf-4', name: 'ماجد القحطاني', email: 'majed.m4@rokabo.com', role: 'member', departmentId: 'mmf', title: 'فني صيانة وسائط الترشيح' },

  // 3. SWRO (7 units)
  { id: 'u-swro-sup', name: 'م. زياد الصيعري', email: 'ziad.swro@rokabo.com', role: 'supervisor', departmentId: 'swro', title: 'مشرف قسم التناضح العكسي لمياه البحر SWRO' },
  { id: 'u-swro-1', name: 'حسام باوزير', email: 'hussam.s1@rokabo.com', role: 'member', departmentId: 'swro', title: 'مهندس مناوبة SWRO 1-3' },
  { id: 'u-swro-2', name: 'أيمن الكثيري', email: 'ayman.s2@rokabo.com', role: 'member', departmentId: 'swro', title: 'مهندس مناوبة SWRO 4-7' },
  { id: 'u-swro-3', name: 'عبدالله التميمي', email: 'abdullah.s3@rokabo.com', role: 'member', departmentId: 'swro', title: 'فني ضواغط الضغط العالي HPP' },
  { id: 'u-swro-4', name: 'مرعي القحطاني', email: 'marhi.s4@rokabo.com', role: 'member', departmentId: 'swro', title: 'فني استرجاع الطاقة ERD' },

  // 4. EDI & MB
  { id: 'u-edi-sup', name: 'م. طلال السلمي', email: 'talal.edi@rokabo.com', role: 'supervisor', departmentId: 'edi', title: 'مشرف قسم EDI والمخلوط MB' },
  { id: 'u-edi-1', name: 'فراس المالكي', email: 'firas.e1@rokabo.com', role: 'member', departmentId: 'edi', title: 'فني إزالة الأيونات الكهربائية' },
  { id: 'u-edi-2', name: 'زياد الثبيتي', email: 'ziad.e2@rokabo.com', role: 'member', departmentId: 'edi', title: 'فني الأسرّة المخلوطة Mixed Bed' },
  { id: 'u-edi-3', name: 'محمد السواط', email: 'mohammed.e3@rokabo.com', role: 'member', departmentId: 'edi', title: 'فني جودة المياه الفائقة الحساسية' },
  { id: 'u-edi-4', name: 'خالد الحارثي', email: 'khaled.e4@rokabo.com', role: 'member', departmentId: 'edi', title: 'فني تجديد الراتنجات' },

  // 5. BWRO
  { id: 'u-bwro-sup', name: 'م. ناصر القحطاني', email: 'nasser.bwro@rokabo.com', role: 'supervisor', departmentId: 'bwro', title: 'مشرف قسم المياه قليلة الملوحة BWRO' },
  { id: 'u-bwro-1', name: 'سالم البركاتي', email: 'salem.b1@rokabo.com', role: 'member', departmentId: 'bwro', title: 'فني تشغيل BWRO' },
  { id: 'u-bwro-2', name: 'صالح القرني', email: 'saleh.b2@rokabo.com', role: 'member', departmentId: 'bwro', title: 'مراقب ضواغط الآبار والمياه المالحة' },
  { id: 'u-bwro-3', name: 'راكان العتيبي', email: 'rakan.b3@rokabo.com', role: 'member', departmentId: 'bwro', title: 'فني قياس التوصيلية والمحتوى الملحي' },
  { id: 'u-bwro-4', name: 'تركي المالكي', email: 'turki.b4@rokabo.com', role: 'member', departmentId: 'bwro', title: 'فني غسيل membranes' },

  // 6. HR
  { id: 'u-hr-sup', name: 'أ. ماجد النفيعي', email: 'majed.hr@rokabo.com', role: 'supervisor', departmentId: 'hr', title: 'رئيس قسم الموارد البشرية وشؤون الموظفين' },
  { id: 'u-hr-1', name: 'ريان الزهراني', email: 'rayan.h1@rokabo.com', role: 'member', departmentId: 'hr', title: 'مسؤول الحضور والانصراف' },
  { id: 'u-hr-2', name: 'فهد العتيبي', email: 'fahad.h2@rokabo.com', role: 'member', departmentId: 'hr', title: 'مختص الرواتب والبدلات' },
  { id: 'u-hr-3', name: 'ثامر القحطاني', email: 'thamer.h3@rokabo.com', role: 'member', departmentId: 'hr', title: 'مسؤول التدريب والسلامة المهنية' },
  { id: 'u-hr-4', name: 'عاصم الشمراني', email: 'asim.h4@rokabo.com', role: 'member', departmentId: 'hr', title: 'خدمات الموظفين والإقامات' },

  // 7. Design
  { id: 'u-des-sup', name: 'م. ديمة الشريف', email: 'dima.des@rokabo.com', role: 'supervisor', departmentId: 'design', title: 'رئيس قسم التصميم والهندسة' },
  { id: 'u-des-1', name: 'روان بصراوي', email: 'rawan.d1@rokabo.com', role: 'member', departmentId: 'design', title: 'مهندسة تصميم ومخططات P&ID' },
  { id: 'u-des-2', name: 'أحمد الصبان', email: 'ahmed.d2@rokabo.com', role: 'member', departmentId: 'design', title: 'مهندس محاكاة هيدروليكية' },
  { id: 'u-des-3', name: 'لمى الغامدي', email: 'lama.d3@rokabo.com', role: 'member', departmentId: 'design', title: 'مصممة أنظمة تحكم AutoCad/Revit' },
  { id: 'u-des-4', name: 'بسام الحربي', email: 'bassam.d4@rokabo.com', role: 'member', departmentId: 'design', title: 'مهندس تطوير عمليات التحلية' },

  // 8. Finance
  { id: 'u-fin-sup', name: 'أ. عبدالمحسن العمري', email: 'mohsen.fin@rokabo.com', role: 'supervisor', departmentId: 'finance', title: 'المدير المالي والمحاسبي' },
  { id: 'u-fin-1', name: 'بندر المالكي', email: 'bandar.f1@rokabo.com', role: 'member', departmentId: 'finance', title: 'محاسب إيرادات ومشتريات' },
  { id: 'u-fin-2', name: 'سلطان القرني', email: 'sultan.f2@rokabo.com', role: 'member', departmentId: 'finance', title: 'مراقب التكاليف التشغيلية' },
  { id: 'u-fin-3', name: 'مهند الشهري', email: 'mohanad.f3@rokabo.com', role: 'member', departmentId: 'finance', title: 'مسؤول الفوترة والعقود' },
  { id: 'u-fin-4', name: 'نايف السلمي', email: 'nayef.f4@rokabo.com', role: 'member', departmentId: 'finance', title: 'محاسب عام الصندوق' },

  // 9. Warehouse
  { id: 'u-wh-sup', name: 'أ. حامد الجهني', email: 'hamed.wh@rokabo.com', role: 'supervisor', departmentId: 'warehouse', title: 'رئيس قسم المستودعات وقطع الغيار' },
  { id: 'u-wh-1', name: 'مصلح العتيبي', email: 'musleh.w1@rokabo.com', role: 'member', departmentId: 'warehouse', title: 'أمين مستودع المواد الكيميائية' },
  { id: 'u-wh-2', name: 'خلف الشمري', email: 'khalaf.w2@rokabo.com', role: 'member', departmentId: 'warehouse', title: 'مسؤول قطع الغيار والمضخات' },
  { id: 'u-wh-3', name: 'عيسى الدوسري', email: 'issa.w3@rokabo.com', role: 'member', departmentId: 'warehouse', title: 'مسؤول الجرد والمخزون الاستراتيجي' },
  { id: 'u-wh-4', name: 'يوسف الحربي', email: 'youssef.w4@rokabo.com', role: 'member', departmentId: 'warehouse', title: 'فني استلام وتوصيل الطلبات' },

  // 10. Maintenance
  { id: 'u-maint-sup', name: 'م. سامر البقمي', email: 'samer.maint@rokabo.com', role: 'supervisor', departmentId: 'maintenance', title: 'رئيس قسم الصيانة الميكانيكية' },
  { id: 'u-maint-1', name: 'زياد السبيعي', email: 'ziad.m1@rokabo.com', role: 'member', departmentId: 'maintenance', title: 'فني صيانة المضخات والعقيدات' },
  { id: 'u-maint-2', name: 'عادل القحطاني', email: 'adel.m2@rokabo.com', role: 'member', departmentId: 'maintenance', title: 'فني صيانة الصمامات والأنابيب' },
  { id: 'u-maint-3', name: 'سعد الدوسري', email: 'saad.m3@rokabo.com', role: 'member', departmentId: 'maintenance', title: 'فني ورشة الخراطيم واللحام' },
  { id: 'u-maint-4', name: 'محمود الصبحي', email: 'mahmoud.m4@rokabo.com', role: 'member', departmentId: 'maintenance', title: 'مسؤول الصيانة الوقائية المبرمجة' },

  // 11. Electrical
  { id: 'u-elec-sup', name: 'م. فواز العنزي', email: 'fawaz.elec@rokabo.com', role: 'supervisor', departmentId: 'electrical', title: 'رئيس قسم الكهرباء وأنظمة التحكم' },
  { id: 'u-elec-1', name: 'مازن الحربي', email: 'mazen.e1@rokabo.com', role: 'member', departmentId: 'electrical', title: 'فني محولات ولوحات الجهد العالي' },
  { id: 'u-elec-2', name: 'هاني المطيري', email: 'hani.e2@rokabo.com', role: 'member', departmentId: 'electrical', title: 'فني محركات VFD والإنفرترات' },
  { id: 'u-elec-3', name: 'باسم القحطاني', email: 'basem.e3@rokabo.com', role: 'member', departmentId: 'electrical', title: 'مهندس أنظمة PLC و SCADA' },
  { id: 'u-elec-4', name: 'نواف العتيبي', email: 'nawaf.e4@rokabo.com', role: 'member', departmentId: 'electrical', title: 'فني المولدات الاحتياطية والطاقة' },
];

export const INITIAL_DEPARTMENTS: Department[] = [
  {
    id: 'mmf',
    name: 'قسم الفلاتر الرملية MMF',
    code: 'MMF-05',
    icon: 'Filter',
    description: 'تصفية المياه الابتدائية وإزالة العوالق عبر 5 محطات ترشيح متعددة الوسائط',
    unitCount: 5,
    supervisorId: 'u-mmf-sup',
    memberIds: ['u-mmf-1', 'u-mmf-2', 'u-mmf-3', 'u-mmf-4']
  },
  {
    id: 'swro',
    name: 'قسم التناضح العكسي لمياه البحر SWRO',
    code: 'SWRO-07',
    icon: 'Waves',
    description: 'تحلية مياه البحر عبر 7 محطات ضغط عالي واسترجاع الطاقة ERD',
    unitCount: 7,
    supervisorId: 'u-swro-sup',
    memberIds: ['u-swro-1', 'u-swro-2', 'u-swro-3', 'u-swro-4']
  },
  {
    id: 'bwro',
    name: 'قسم المياه قليلة الملوحة BWRO',
    code: 'BWRO-01',
    icon: 'Droplets',
    description: 'معالجة وتحلية الآبار والمياه قليلة الملوحة',
    unitCount: 1,
    supervisorId: 'u-bwro-sup',
    memberIds: ['u-bwro-1', 'u-bwro-2', 'u-bwro-3', 'u-bwro-4']
  },
  {
    id: 'edi',
    name: 'قسم إزالة الأيونات والأسرة المخلوطة EDI & MB',
    code: 'EDI-01',
    icon: 'Cpu',
    description: 'إنتاج المياه فائقة النقاوة عبر تقنية EDI والأسرة المخلوطة',
    unitCount: 1,
    supervisorId: 'u-edi-sup',
    memberIds: ['u-edi-1', 'u-edi-2', 'u-edi-3', 'u-edi-4']
  },
  {
    id: 'chem',
    name: 'قسم الكيمكال والسامري',
    code: 'CHEM-01',
    icon: 'FlaskConical',
    description: 'إدارة الكيماويات، المضادات الحيوية، موانع الترسب، والتعقيم والسامري',
    unitCount: 1,
    supervisorId: 'u-chem-sup',
    memberIds: ['u-chem-1', 'u-chem-2', 'u-chem-3', 'u-chem-4']
  },
  {
    id: 'hr',
    name: 'قسم الموارد البشرية HR',
    code: 'HR-01',
    icon: 'Users',
    description: 'إدارة شؤون الموظفين، الحضور، الرواتب، وجداول المناوبات',
    unitCount: 1,
    supervisorId: 'u-hr-sup',
    memberIds: ['u-hr-1', 'u-hr-2', 'u-hr-3', 'u-hr-4']
  },
  {
    id: 'design',
    name: 'قسم التصميم والهندسة',
    code: 'DES-01',
    icon: 'PenTool',
    description: 'تصميم المخططات الهندسية P&ID، المحاكاة وتطوير العمليات',
    unitCount: 1,
    supervisorId: 'u-des-sup',
    memberIds: ['u-des-1', 'u-des-2', 'u-des-3', 'u-des-4']
  },
  {
    id: 'finance',
    name: 'قسم المالية والمحاسبة',
    code: 'FIN-01',
    icon: 'Receipt',
    description: 'إدارة التكاليف التشغيلية، الإيرادات والميزانيات',
    unitCount: 1,
    supervisorId: 'u-fin-sup',
    memberIds: ['u-fin-1', 'u-fin-2', 'u-fin-3', 'u-fin-4']
  },
  {
    id: 'warehouse',
    name: 'قسم المستودعات وقطع الغيار',
    code: 'WH-01',
    icon: 'Warehouse',
    description: 'إدارة المخزون الاستراتيجي، الكيماويات وقطع الغيار',
    unitCount: 1,
    supervisorId: 'u-wh-sup',
    memberIds: ['u-wh-1', 'u-wh-2', 'u-wh-3', 'u-wh-4']
  },
  {
    id: 'maintenance',
    name: 'قسم الصيانة الميكانيكية',
    code: 'MAINT-01',
    icon: 'Wrench',
    description: 'الصيانة الوقائية والعلاجية للمضخات، الصمامات وشبكة الأنابيب',
    unitCount: 1,
    supervisorId: 'u-maint-sup',
    memberIds: ['u-maint-1', 'u-maint-2', 'u-maint-3', 'u-maint-4']
  },
  {
    id: 'electrical',
    name: 'قسم الكهرباء وأنظمة التحكم',
    code: 'ELEC-01',
    icon: 'Zap',
    description: 'صيانة المحولات، لوحات VFD، محركات الضغط العالي وأنظمة SCADA',
    unitCount: 1,
    supervisorId: 'u-elec-sup',
    memberIds: ['u-elec-1', 'u-elec-2', 'u-elec-3', 'u-elec-4']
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
    id: 'tbl-pdf-1',
    title: 'Veolia Daily Log Sheet - The Summary (Chemicals & Feed/Product Water) - Full 26 Parameters',
    targetDepartmentId: 'chem',
    columns: [
      { id: 'param', name: 'DESCRIPTION / PARAMETER', type: 'text' },
      { id: 'unit', name: 'Unit', type: 'text' },
      { id: 't08', name: '8:00 AM', type: 'number' },
      { id: 't10', name: '10:00 AM', type: 'number' },
      { id: 't12', name: '12:00 PM', type: 'number' },
      { id: 't14', name: '2:00 PM', type: 'number' },
      { id: 't16', name: '4:00 PM', type: 'number' },
      { id: 't18', name: '6:00 PM', type: 'number' },
      { id: 't20', name: '8:00 PM', type: 'number' },
      { id: 't22', name: '10:00 PM', type: 'number' },
      { id: 't00', name: '12:00 AM', type: 'number' },
      { id: 't02', name: '2:00 AM', type: 'number' },
      { id: 't04', name: '4:00 AM', type: 'number' },
      { id: 't06', name: '6:00 AM', type: 'number' }
    ],
    rows: [
      { param: 'Ferric Chloride Dosing', unit: 'L/H', t08: 12.5, t10: 12.5, t12: 12.8, t14: 12.5, t16: 12.6, t18: 12.5, t20: 12.4, t22: 12.5, t00: 12.5, t02: 12.6, t04: 12.5, t06: 12.5 },
      { param: 'Ferric Chloride Level', unit: 'Liters', t08: 1450, t10: 1440, t12: 1425, t14: 1412, t16: 1398, t18: 1385, t20: 1370, t22: 1355, t00: 1340, t02: 1325, t04: 1310, t06: 1295 },
      { param: 'Hypo Dosing', unit: 'L/H', t08: 8.2, t10: 8.2, t12: 8.0, t14: 8.1, t16: 8.2, t18: 8.2, t20: 8.1, t22: 8.2, t00: 8.2, t02: 8.0, t04: 8.1, t06: 8.2 },
      { param: 'Hypo Tank Level', unit: 'Liters', t08: 1800, t10: 1790, t12: 1780, t14: 1770, t16: 1760, t18: 1750, t20: 1740, t22: 1730, t00: 1720, t02: 1710, t04: 1700, t06: 1690 },
      { param: 'Soda Dosing', unit: 'L/H', t08: 5.0, t10: 5.0, t12: 5.1, t14: 5.0, t16: 5.0, t18: 5.2, t20: 5.0, t22: 5.0, t00: 5.1, t02: 5.0, t04: 5.0, t06: 5.0 },
      { param: 'Soda Tank Level', unit: 'Liters', t08: 1600, t10: 1590, t12: 1580, t14: 1570, t16: 1560, t18: 1550, t20: 1540, t22: 1530, t00: 1520, t02: 1510, t04: 1500, t06: 1490 },
      { param: 'Antiscalant Dosing', unit: 'L/H', t08: 15.0, t10: 15.0, t12: 15.2, t14: 15.0, t16: 15.1, t18: 15.0, t20: 15.0, t22: 15.1, t00: 15.0, t02: 15.0, t04: 15.1, t06: 15.0 },
      { param: 'Antiscalant Tank Level', unit: 'Liters', t08: 1200, t10: 1185, t12: 1170, t14: 1155, t16: 1140, t18: 1125, t20: 1110, t22: 1095, t00: 1080, t02: 1065, t04: 1050, t06: 1035 },
      { param: 'Bio Side Dosing', unit: 'L/H', t08: 2.0, t10: 2.0, t12: 2.0, t14: 2.0, t16: 2.0, t18: 2.0, t20: 2.0, t22: 2.0, t00: 2.0, t02: 2.0, t04: 2.0, t06: 2.0 },
      { param: 'Bio Side Tank Level', unit: 'Liters', t08: 950, t10: 945, t12: 940, t14: 935, t16: 930, t18: 925, t20: 920, t22: 915, t00: 910, t02: 905, t04: 900, t06: 895 },
      { param: 'Feed Turbidity', unit: 'NTU', t08: 0.45, t10: 0.42, t12: 0.44, t14: 0.46, t16: 0.43, t18: 0.44, t20: 0.45, t22: 0.43, t00: 0.44, t02: 0.45, t04: 0.42, t06: 0.43 },
      { param: 'Feed TDS', unit: 'PPM', t08: 38500, t10: 38600, t12: 38450, t14: 38550, t16: 38500, t18: 38480, t20: 38520, t22: 38490, t00: 38500, t02: 38510, t04: 38470, t06: 38500 },
      { param: 'Feed PH', unit: '-', t08: 7.8, t10: 7.9, t12: 7.8, t14: 7.8, t16: 7.9, t18: 7.8, t20: 7.8, t22: 7.9, t00: 7.8, t02: 7.8, t04: 7.9, t06: 7.8 },
      { param: 'Feed ORP', unit: 'mv', t08: 245, t10: 248, t12: 242, t14: 246, t16: 245, t18: 244, t20: 246, t22: 245, t00: 243, t02: 245, t04: 247, t06: 245 },
      { param: 'Feed Water Flow', unit: 'm3/hr', t08: 2500, t10: 2510, t12: 2495, t14: 2505, t16: 2500, t18: 2502, t20: 2508, t22: 2500, t00: 2498, t02: 2502, t04: 2505, t06: 2500 },
      { param: 'Feed Water Totalizer', unit: 'm3', t08: 125000, t10: 127510, t12: 130005, t14: 132510, t16: 135010, t18: 137512, t20: 140020, t22: 142520, t00: 145018, t02: 147520, t04: 150025, t06: 152525 },
      { param: 'Intermediate Cond', unit: 'µs/cm', t08: 450, t10: 452, t12: 448, t14: 450, t16: 451, t18: 449, t20: 450, t22: 452, t00: 448, t02: 450, t04: 451, t06: 450 },
      { param: 'Filtrate NTU', unit: 'NTU', t08: 0.15, t10: 0.14, t12: 0.15, t14: 0.16, t16: 0.15, t18: 0.14, t20: 0.15, t22: 0.15, t00: 0.14, t02: 0.15, t04: 0.16, t06: 0.15 },
      { param: 'Filtrate ORP', unit: 'mv', t08: 310, t10: 312, t12: 308, t14: 311, t16: 310, t18: 309, t20: 311, t22: 310, t00: 309, t02: 310, t04: 312, t06: 310 },
      { param: 'SDI', unit: '-', t08: 2.1, t10: 2.0, t12: 2.2, t14: 2.1, t16: 2.1, t18: 2.0, t20: 2.1, t22: 2.2, t00: 2.1, t02: 2.0, t04: 2.1, t06: 2.1 },
      { param: 'Product PH', unit: '-', t08: 7.2, t10: 7.3, t12: 7.2, t14: 7.2, t16: 7.3, t18: 7.2, t20: 7.2, t22: 7.3, t00: 7.2, t02: 7.2, t04: 7.3, t06: 7.2 },
      { param: 'Product Conductivity', unit: 'µs/cm', t08: 320, t10: 322, t12: 318, t14: 320, t16: 321, t18: 319, t20: 320, t22: 322, t00: 318, t02: 320, t04: 321, t06: 320 },
      { param: 'Product Flow', unit: 'm3/hr', t08: 1250, t10: 1255, t12: 1248, t14: 1252, t16: 1250, t18: 1250, t20: 1254, t22: 1250, t00: 1248, t02: 1252, t04: 1255, t06: 1250 },
      { param: 'Total Production AM', unit: 'm3', t08: 10000, t10: 12510, t12: 15005, t14: 17510, t16: 20010, t18: 22512, t20: 0, t22: 0, t00: 0, t02: 0, t04: 0, t06: 0 },
      { param: 'Total Production PM', unit: 'm3', t08: 0, t10: 0, t12: 0, t14: 0, t16: 0, t18: 0, t20: 25020, t22: 27520, t00: 30018, t02: 32520, t04: 35025, t06: 37525 },
      { param: 'Production', unit: 'm3', t08: 1250, t10: 1255, t12: 1248, t14: 1252, t16: 1250, t18: 1250, t20: 1254, t22: 1250, t00: 1248, t02: 1252, t04: 1255, t06: 1250 }
    ],
    createdBy: 'م. ديمة الشريف (قسم التصميم - استناداً إلى ملف Veolia PDF الصفحة الأولى كاملة)',
    createdAt: new Date().toISOString()
  },
  {
    id: 'tbl-pdf-2',
    title: 'SWRO UNITS | SWRO UNIT #3 - Model SeaTech-35 C Log Sheet (Full Parameters & Hourly Rows)',
    targetDepartmentId: 'swro',
    columns: [
      { id: 'time', name: 'Time', type: 'text' },
      { id: 'cf_in', name: 'CF In (PSI)', type: 'number' },
      { id: 'cf_out', name: 'CF Out (PSI)', type: 'number' },
      { id: 'cf_dp', name: 'CF DP (PSI)', type: 'number', formula: 'cf_in - cf_out' },
      { id: 'hpp_suction', name: 'HPP Suction (PSI)', type: 'number' },
      { id: 'hpp_disch', name: 'HPP Discharge (PSI)', type: 'number' },
      { id: 'ro_feed', name: 'RO Feed (PSI)', type: 'number' },
      { id: 'ro_membrane_dp', name: 'RO Membrane DP (PSI)', type: 'number' },
      { id: 'hps_lp_outlet', name: 'HPS LP Outlet (PSI)', type: 'number' },
      { id: 'hpb_hp_in', name: 'HPB HP In (PSI)', type: 'number' },
      { id: 'hpb_hp_out', name: 'HPB HP Out (PSI)', type: 'number' },
      { id: 'concentrate_bypass', name: 'Concentrate/Bypass (PSI)', type: 'number' },
      { id: 'permeate', name: 'Permeate (PSI)', type: 'number' },
      { id: 'cond_feed', name: 'Feed Cond (uS/cm)', type: 'number' },
      { id: 'cond_perm', name: 'Permeate Cond (uS/cm)', type: 'number' },
      { id: 'temp_feed', name: 'Feed Temp (°C)', type: 'number' },
      { id: 'temp_perm', name: 'Permeate Temp (°C)', type: 'number' },
      { id: 'ph_feed', name: 'Feed pH', type: 'number' },
      { id: 'ph_perm', name: 'Permeate pH', type: 'number' },
      { id: 'flow_feed', name: 'Feed Flow (m3/h)', type: 'number' },
      { id: 'flow_perm', name: 'Permeate Flow (m3/h)', type: 'number' },
      { id: 'flow_reject', name: 'Reject (m3/h)', type: 'number' },
      { id: 'recovery', name: 'RO Recovery (%)', type: 'number' },
      { id: 'freq', name: 'Freq (Hz)', type: 'number' },
      { id: 'amps', name: 'Amps (A)', type: 'number' },
      { id: 'antiscalant', name: 'Antiscalant (L)', type: 'number' },
      { id: 'sbs', name: 'Sodium Bisulfite (L)', type: 'number' }
    ],
    rows: [
      { time: '08:00 AM', cf_in: 3.2, cf_out: 2.5, cf_dp: 0.7, hpp_suction: 2.1, hpp_disch: 68.5, ro_feed: 65.2, ro_membrane_dp: 1.8, hps_lp_outlet: 4.5, hpb_hp_in: 64.0, hpb_hp_out: 62.5, concentrate_bypass: 12.0, permeate: 1.2, cond_feed: 38500, cond_perm: 320, temp_feed: 28.5, temp_perm: 29.0, ph_feed: 7.8, ph_perm: 7.2, flow_feed: 250, flow_perm: 145, flow_reject: 105, recovery: 48.0, freq: 50, amps: 120, antiscalant: 1.5, sbs: 0.8 },
      { time: '10:00 AM', cf_in: 3.3, cf_out: 2.5, cf_dp: 0.8, hpp_suction: 2.2, hpp_disch: 69.0, ro_feed: 65.5, ro_membrane_dp: 1.9, hps_lp_outlet: 4.6, hpb_hp_in: 64.2, hpb_hp_out: 62.6, concentrate_bypass: 12.1, permeate: 1.2, cond_feed: 38600, cond_perm: 322, temp_feed: 28.6, temp_perm: 29.1, ph_feed: 7.9, ph_perm: 7.3, flow_feed: 251, flow_perm: 146, flow_reject: 105, recovery: 48.2, freq: 50, amps: 121, antiscalant: 1.5, sbs: 0.8 },
      { time: '12:00 PM', cf_in: 3.2, cf_out: 2.4, cf_dp: 0.8, hpp_suction: 2.1, hpp_disch: 68.8, ro_feed: 65.4, ro_membrane_dp: 1.8, hps_lp_outlet: 4.5, hpb_hp_in: 64.1, hpb_hp_out: 62.5, concentrate_bypass: 12.0, permeate: 1.2, cond_feed: 38450, cond_perm: 318, temp_feed: 28.8, temp_perm: 29.3, ph_feed: 7.8, ph_perm: 7.2, flow_feed: 249, flow_perm: 144, flow_reject: 105, recovery: 47.8, freq: 50, amps: 119, antiscalant: 1.5, sbs: 0.8 },
      { time: '02:00 PM', cf_in: 3.4, cf_out: 2.6, cf_dp: 0.8, hpp_suction: 2.2, hpp_disch: 69.2, ro_feed: 65.8, ro_membrane_dp: 2.0, hps_lp_outlet: 4.7, hpb_hp_in: 64.5, hpb_hp_out: 62.8, concentrate_bypass: 12.2, permeate: 1.3, cond_feed: 38550, cond_perm: 320, temp_feed: 29.0, temp_perm: 29.5, ph_feed: 7.8, ph_perm: 7.2, flow_feed: 252, flow_perm: 147, flow_reject: 105, recovery: 48.4, freq: 50, amps: 122, antiscalant: 1.5, sbs: 0.8 },
      { time: '04:00 PM', cf_in: 3.3, cf_out: 2.5, cf_dp: 0.8, hpp_suction: 2.1, hpp_disch: 68.9, ro_feed: 65.5, ro_membrane_dp: 1.9, hps_lp_outlet: 4.6, hpb_hp_in: 64.2, hpb_hp_out: 62.6, concentrate_bypass: 12.0, permeate: 1.2, cond_feed: 38500, cond_perm: 321, temp_feed: 28.9, temp_perm: 29.4, ph_feed: 7.9, ph_perm: 7.3, flow_feed: 250, flow_perm: 145, flow_reject: 105, recovery: 48.0, freq: 50, amps: 120, antiscalant: 1.5, sbs: 0.8 },
      { time: '06:00 PM', cf_in: 3.2, cf_out: 2.4, cf_dp: 0.8, hpp_suction: 2.1, hpp_disch: 68.5, ro_feed: 65.2, ro_membrane_dp: 1.8, hps_lp_outlet: 4.5, hpb_hp_in: 64.0, hpb_hp_out: 62.5, concentrate_bypass: 11.9, permeate: 1.2, cond_feed: 38480, cond_perm: 319, temp_feed: 28.7, temp_perm: 29.2, ph_feed: 7.8, ph_perm: 7.2, flow_feed: 250, flow_perm: 145, flow_reject: 105, recovery: 48.0, freq: 50, amps: 120, antiscalant: 1.5, sbs: 0.8 }
    ],
    createdBy: 'م. ديمة الشريف (قسم التصميم - استناداً إلى ملف SWRO Unit 3 PDF الصفحة الثانية كاملة)',
    createdAt: new Date().toISOString()
  }
];


