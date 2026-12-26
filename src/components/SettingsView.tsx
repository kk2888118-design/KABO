import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Settings, Layout, Check, Moon, Sun, Sparkles, Eye, Lock, LayoutGrid, Users, Database, Activity, Download, Upload, CheckCircle2, Share2, MessageCircle, Mail, Link2, Copy, QrCode, ExternalLink, RotateCcw } from 'lucide-react';
import { BrandingConfig, User, Department, RoleDefinition, AuditLogEntry, MeterReading } from '../types';
import {
  Lang,
  getPresetDisplayInfo,
  getStyleDisplayInfo,
  getThemeDisplayName,
} from '../utils/i18n';
import { BrandingSettingsCard } from './BrandingSettingsCard';
import { LauncherSettingsCard } from './Launcher50System';
import { LauncherEncyclopediaPanel, LauncherLayoutId } from './LauncherEncyclopedia';
import { UserManagement } from './UserManagement';
import { BackupManager } from './BackupManager';

export type ThemeMode = 'dark' | 'light';

export interface ThemeOption {
  id: string;
  name: string;
  mode: ThemeMode;
  bg: string;
  card: string;
  cardAlt: string;
  border: string;
  text: string;
  muted: string;
  inputBg: string;
  accent: string;
  accentText: string;
}

export const DARK_THEMES: ThemeOption[] = [
  {
    id: 'sea',
    name: 'أزرق البحر الهادئ',
    mode: 'dark',
    bg: '#0b131d',
    card: '#131c29',
    cardAlt: '#0e1724',
    border: '#1f3347',
    text: '#f1f5f9',
    muted: '#94a3b8',
    inputBg: '#0c1521',
    accent: '#00b4d8',
    accentText: '#ffffff',
  },
  {
    id: 'rose',
    name: 'وردي ليلي دافئ',
    mode: 'dark',
    bg: '#120b0f',
    card: '#1c1218',
    cardAlt: '#160d12',
    border: '#3b202f',
    text: '#fdf2f8',
    muted: '#c4a4b4',
    inputBg: '#150c11',
    accent: '#e11d48',
    accentText: '#ffffff',
  },
  {
    id: 'emerald',
    name: 'زمردي ليلي هادئ',
    mode: 'dark',
    bg: '#08140d',
    card: '#102217',
    cardAlt: '#0c1b12',
    border: '#1e3f2b',
    text: '#ecfdf5',
    muted: '#8eb89f',
    inputBg: '#0b1911',
    accent: '#10b981',
    accentText: '#ffffff',
  },
  {
    id: 'gold',
    name: 'الذهبي الملكي الداكن',
    mode: 'dark',
    bg: '#141109',
    card: '#211c10',
    cardAlt: '#19150b',
    border: '#3d331d',
    text: '#fefce8',
    muted: '#b8aa8a',
    inputBg: '#17130a',
    accent: '#f59e0b',
    accentText: '#111827',
  },
  {
    id: 'navy',
    name: 'كحلي صناعي هندسي',
    mode: 'dark',
    bg: '#0f172a',
    card: '#1e293b',
    cardAlt: '#162033',
    border: '#334155',
    text: '#f8fafc',
    muted: '#94a3b8',
    inputBg: '#111a2e',
    accent: '#3b82f6',
    accentText: '#ffffff',
  },
  {
    id: 'purple',
    name: 'بنفسجي ملكي ليلي',
    mode: 'dark',
    bg: '#120d1d',
    card: '#1e162f',
    cardAlt: '#171025',
    border: '#352654',
    text: '#f5f3ff',
    muted: '#a89bc4',
    inputBg: '#150f22',
    accent: '#8b5cf6',
    accentText: '#ffffff',
  },
  {
    id: 'sunset',
    name: 'غروب برتقالي دافئ',
    mode: 'dark',
    bg: '#170f0c',
    card: '#251914',
    cardAlt: '#1d130f',
    border: '#442c22',
    text: '#fff7ed',
    muted: '#c2a395',
    inputBg: '#1a110e',
    accent: '#f97316',
    accentText: '#ffffff',
  },
  {
    id: 'silver',
    name: 'رمادي معدني أنيق',
    mode: 'dark',
    bg: '#111315',
    card: '#1b1f23',
    cardAlt: '#15181c',
    border: '#2f363d',
    text: '#f3f4f6',
    muted: '#9ca3af',
    inputBg: '#131619',
    accent: '#64748b',
    accentText: '#ffffff',
  },
  {
    id: 'coffee',
    name: 'قهوة اسبريسو داكنة',
    mode: 'dark',
    bg: '#140f0c',
    card: '#221a15',
    cardAlt: '#1b1410',
    border: '#3f3026',
    text: '#fef3c7',
    muted: '#b59f8f',
    inputBg: '#18120e',
    accent: '#d97706',
    accentText: '#ffffff',
  },
  {
    id: 'teal-deep',
    name: 'فيروزي الأعماق',
    mode: 'dark',
    bg: '#071415',
    card: '#0f2325',
    cardAlt: '#0b1b1d',
    border: '#1c3e42',
    text: '#f0fdfa',
    muted: '#89b3b8',
    inputBg: '#09181a',
    accent: '#14b8a6',
    accentText: '#ffffff',
  },
];
export const LIGHT_THEMES: ThemeOption[] = [
  {
    id: 'light-sea',
    name: 'نسيم البحر النهاري',
    mode: 'light',
    bg: '#eef6fa',
    card: '#ffffff',
    cardAlt: '#f5fafd',
    border: '#cfe3ee',
    text: '#0f293a',
    muted: '#4b6b7f',
    inputBg: '#f4f9fc',
    accent: '#0284c7',
    accentText: '#ffffff',
  },
  {
    id: 'light-mint',
    name: 'أخضر نعناعي منعش',
    mode: 'light',
    bg: '#eef8f4',
    card: '#ffffff',
    cardAlt: '#f4fbf8',
    border: '#cde6db',
    text: '#0d2e22',
    muted: '#496e60',
    inputBg: '#f2faf6',
    accent: '#059669',
    accentText: '#ffffff',
  },
  {
    id: 'light-sky',
    name: 'سماء صافية هادئة',
    mode: 'light',
    bg: '#f0f5ff',
    card: '#ffffff',
    cardAlt: '#f6f9ff',
    border: '#d1def6',
    text: '#102447',
    muted: '#4e6487',
    inputBg: '#f3f7ff',
    accent: '#2563eb',
    accentText: '#ffffff',
  },
  {
    id: 'light-sand',
    name: 'رملي صحراوي دافئ',
    mode: 'light',
    bg: '#f8f4ec',
    card: '#ffffff',
    cardAlt: '#fcfaf5',
    border: '#e5dac6',
    text: '#362b1b',
    muted: '#73644d',
    inputBg: '#faf7f1',
    accent: '#b45309',
    accentText: '#ffffff',
  },
  {
    id: 'light-rose',
    name: 'وردي باستيل ناعم',
    mode: 'light',
    bg: '#fdf2f6',
    card: '#ffffff',
    cardAlt: '#fef7fa',
    border: '#f3d1de',
    text: '#3b1526',
    muted: '#7c4d62',
    inputBg: '#fcf5f8',
    accent: '#db2777',
    accentText: '#ffffff',
  },
  {
    id: 'light-lavender',
    name: 'لافندر نهاري راقي',
    mode: 'light',
    bg: '#f5f2fc',
    card: '#ffffff',
    cardAlt: '#faf8fe',
    border: '#ded4f2',
    text: '#261742',
    muted: '#645485',
    inputBg: '#f7f4fc',
    accent: '#7c3aed',
    accentText: '#ffffff',
  },
  {
    id: 'light-peach',
    name: 'خوخي مشرق هادئ',
    mode: 'light',
    bg: '#fcf4ee',
    card: '#ffffff',
    cardAlt: '#fef9f5',
    border: '#f0d8c6',
    text: '#3d2213',
    muted: '#7e5c48',
    inputBg: '#fbf6f2',
    accent: '#ea580c',
    accentText: '#ffffff',
  },
  {
    id: 'light-slate',
    name: 'رمادي كلاسيكي نظيف',
    mode: 'light',
    bg: '#f1f5f9',
    card: '#ffffff',
    cardAlt: '#f8fafc',
    border: '#cbd5e1',
    text: '#0f172a',
    muted: '#475569',
    inputBg: '#f8fafc',
    accent: '#334155',
    accentText: '#ffffff',
  },
  {
    id: 'light-teal',
    name: 'أكوا فيروزي صافي',
    mode: 'light',
    bg: '#ecfaf9',
    card: '#ffffff',
    cardAlt: '#f3fcfb',
    border: '#c5e8e5',
    text: '#0e3330',
    muted: '#456f6c',
    inputBg: '#f1fbfa',
    accent: '#0d9488',
    accentText: '#ffffff',
  },
  {
    id: 'light-ivory',
    name: 'عاجي ذهبي فاخر',
    mode: 'light',
    bg: '#f7f5ee',
    card: '#ffffff',
    cardAlt: '#fbfaf5',
    border: '#e2dcc7',
    text: '#2e2a1b',
    muted: '#6d6751',
    inputBg: '#faf8f2',
    accent: '#ca8a04',
    accentText: '#ffffff',
  },
];

export const THEMES: ThemeOption[] = [...DARK_THEMES, ...LIGHT_THEMES];

export interface UiStyleOption {
  id: string;
  name: string;
  shortName: string;
  desc: string;
  previewRadius: string;
  previewBorder: string;
  previewShadow: string;
  previewBg?: string;
}

export const STYLES: UiStyleOption[] = [
  {
    id: 'compact',
    name: 'كلاسيكي مدمج',
    shortName: 'مدمج',
    desc: 'توازن مثالي وحواف ناعمة وكثافة مريحة',
    previewRadius: '10px',
    previewBorder: '1px solid var(--app-border)',
    previewShadow: '0 2px 6px rgba(0,0,0,0.18)',
  },
  {
    id: 'modern',
    name: 'عصري متطور',
    shortName: 'عصري',
    desc: 'زوايا واسعة وظلال ناعمة متدرجة',
    previewRadius: '18px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 28%, var(--app-border))',
    previewShadow: '0 10px 24px rgba(0,0,0,0.22)',
  },
  {
    id: 'industrial',
    name: 'صناعي هندسي',
    shortName: 'صناعي',
    desc: 'حواف حادة وحدود سميكة وشريط علوي هندسي',
    previewRadius: '2px',
    previewBorder: '2px solid var(--app-border)',
    previewShadow: 'inset 0 3px 0 var(--app-accent)',
  },
  {
    id: 'cards',
    name: 'بطاقات بارزة 3D',
    shortName: 'بارز 3D',
    desc: 'ارتفاع ثلاثي الأبعاد مع قاعدة سميكة للبطاقات',
    previewRadius: '14px',
    previewBorder: '1px solid var(--app-border)',
    previewShadow: '0 5px 0 color-mix(in srgb, var(--app-accent) 35%, var(--app-border)), 0 12px 20px rgba(0,0,0,0.24)',
  },
  {
    id: 'minimal',
    name: 'بسيط ومسطح',
    shortName: 'بسيط',
    desc: 'بدون ظلال وخطوط رفيعة نظيفة ومساحات هادئة',
    previewRadius: '6px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-border) 75%, transparent)',
    previewShadow: 'none',
  },
  {
    id: 'glass',
    name: 'زجاجي شفاف',
    shortName: 'زجاجي',
    desc: 'شفافية ضبابية مع لمعان حواف وإضاءة خلفية',
    previewRadius: '18px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 45%, rgba(255,255,255,0.25))',
    previewShadow: '0 8px 28px rgba(0,0,0,0.2)',
    previewBg: 'color-mix(in srgb, var(--app-card) 62%, transparent)',
  },
  {
    id: 'grid',
    name: 'شبكي عالي الكثافة',
    shortName: 'شبكي',
    desc: 'أقصى كثافة معلوماتية مع خلفية نقطية دقيقة',
    previewRadius: '4px',
    previewBorder: '1px solid var(--app-border)',
    previewShadow: '0 1px 2px rgba(0,0,0,0.12)',
  },
  {
    id: 'soft',
    name: 'ناعم ومستدير',
    shortName: 'ناعم',
    desc: 'بطاقات دائرية جداً وأزرار كبسولية مريحة',
    previewRadius: '26px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-border) 60%, transparent)',
    previewShadow: '0 10px 22px -6px rgba(0,0,0,0.2)',
  },
  {
    id: 'neon',
    name: 'نيون تشغيلي',
    shortName: 'نيون',
    desc: 'توهج ضوئي بلون الثيم حول البطاقات والأزرار',
    previewRadius: '10px',
    previewBorder: '1px solid var(--app-accent)',
    previewShadow: '0 0 14px color-mix(in srgb, var(--app-accent) 55%, transparent)',
  },
  {
    id: 'executive',
    name: 'تنفيذي فاخر',
    shortName: 'تنفيذي',
    desc: 'إطار مزدوج أنيق مع خط ذهبي/مميز في الأعلى',
    previewRadius: '10px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 38%, var(--app-border))',
    previewShadow: 'inset 0 2px 0 var(--app-accent), 0 14px 30px -10px rgba(0,0,0,0.32)',
  },
  {
    id: 'brutalist',
    name: 'بروتاليست جريء',
    shortName: 'بروتاليست',
    desc: 'حدود سميكة صلبة وظل إزاحة حاد وعصري',
    previewRadius: '2px',
    previewBorder: '2px solid var(--app-text)',
    previewShadow: '4px 4px 0 var(--app-accent)',
  },
  {
    id: 'neumorphic',
    name: 'نيمورفيك منحوت',
    shortName: 'نيمورفيك',
    desc: 'ظلال داخلية وخارجية مزدوجة كأنها منحوتة',
    previewRadius: '18px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-border) 45%, transparent)',
    previewShadow: '5px 5px 12px rgba(0,0,0,0.28), -3px -3px 8px color-mix(in srgb, var(--app-text) 8%, transparent)',
  },
  {
    id: 'blueprint',
    name: 'مخطط هندسي CAD',
    shortName: 'مخطط',
    desc: 'خلفية مربعات هندسية وحدود متقطعة دقيقة',
    previewRadius: '3px',
    previewBorder: '1px dashed var(--app-accent)',
    previewShadow: 'none',
  },
  {
    id: 'cyber',
    name: 'سايبر مستقبلي',
    shortName: 'سايبر',
    desc: 'خط جانبي متوهج وزوايا تقنية حادة',
    previewRadius: '4px 16px 4px 16px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 55%, var(--app-border))',
    previewShadow: 'inset -3px 0 0 var(--app-accent), 0 0 12px color-mix(in srgb, var(--app-accent) 25%, transparent)',
  },
  {
    id: 'terminal',
    name: 'شاشة أوامر تقنية',
    shortName: 'أوامر',
    desc: 'مظهر كونسول دقيق بخطوط أفقية وحواف مربعة',
    previewRadius: '0px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 50%, var(--app-border))',
    previewShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--app-accent) 20%, transparent)',
  },
  {
    id: 'aurora',
    name: 'أورورا متوهجة',
    shortName: 'أورورا',
    desc: 'تدرجات لونية محيطية هادئة خلف بطاقات شفافة',
    previewRadius: '20px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 35%, rgba(255,255,255,0.16))',
    previewShadow: '0 10px 26px color-mix(in srgb, var(--app-accent) 22%, transparent)',
    previewBg: 'linear-gradient(135deg, color-mix(in srgb, var(--app-accent) 16%, var(--app-card)), var(--app-card))',
  },
  {
    id: 'magazine',
    name: 'تحريري واسع',
    shortName: 'تحريري',
    desc: 'خطوط سفلية أنيقة وتباعد مريح للقراءة',
    previewRadius: '0px',
    previewBorder: '1px solid transparent',
    previewShadow: 'inset 0 -2px 0 var(--app-accent)',
  },
  {
    id: 'carbon',
    name: 'ألياف الكربون',
    shortName: 'كربون',
    desc: 'نسيج قطري صناعي مع إطار معدني بارز',
    previewRadius: '8px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-border) 95%, var(--app-text))',
    previewShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 6px 16px rgba(0,0,0,0.32)',
  },
  {
    id: 'clay',
    name: 'طيني ناعم',
    shortName: 'طيني',
    desc: 'بطاقات منتفخة ناعمة بلمعة علوية وظل لطيف',
    previewRadius: '24px',
    previewBorder: '2px solid color-mix(in srgb, var(--app-border) 50%, transparent)',
    previewShadow: 'inset 0 2px 4px rgba(255,255,255,0.16), 0 8px 18px rgba(0,0,0,0.22)',
  },
  {
    id: 'contrast',
    name: 'تباين عالي واضح',
    shortName: 'تباين عالي',
    desc: 'أعلى وضوح للرؤية مع إطارات سميكة وحدّة عالية',
    previewRadius: '8px',
    previewBorder: '2px solid color-mix(in srgb, var(--app-text) 70%, var(--app-accent))',
    previewShadow: '0 0 0 1px color-mix(in srgb, var(--app-accent) 40%, transparent)',
  },
  {
    id: 'ribbon',
    name: 'شريط جانبي بارز',
    shortName: 'شريط',
    desc: 'شريط ملون واضح على جانب كل بطاقة لتسهيل المسح البصري',
    previewRadius: '10px',
    previewBorder: '1px solid var(--app-border)',
    previewShadow: 'inset -5px 0 0 var(--app-accent), 0 4px 12px rgba(0,0,0,0.16)',
  },
  {
    id: 'island',
    name: 'جزر عائمة',
    shortName: 'جزر',
    desc: 'بطاقات مرتفعة بظلال هوائية ناعمة وحركة طفو خفيفة',
    previewRadius: '22px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-border) 55%, transparent)',
    previewShadow: '0 14px 28px -8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.1)',
  },
  {
    id: 'chamfer',
    name: 'حواف تقنية مشطوفة',
    shortName: 'مشطوف',
    desc: 'تباين هندسي بين زوايا حادة وزوايا دائرية مائلة',
    previewRadius: '2px 20px 2px 20px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 55%, var(--app-border))',
    previewShadow: '0 6px 16px -6px rgba(0,0,0,0.26)',
  },
  {
    id: 'paper',
    name: 'ورقي كلاسيكي',
    shortName: 'ورقي',
    desc: 'إحساس الأوراق المرتبة مع ظل طبقي مزدوج وحدود رفيعة',
    previewRadius: '6px',
    previewBorder: '1px solid var(--app-border)',
    previewShadow: '0 3px 0 color-mix(in srgb, var(--app-border) 85%, transparent), 0 6px 14px rgba(0,0,0,0.12)',
  },
  {
    id: 'dotmatrix',
    name: 'مصفوفة نقاط تقنية',
    shortName: 'نقطي',
    desc: 'خلفية نقطية رقمية مع بطاقات مربعة محددة بدقة',
    previewRadius: '4px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 42%, var(--app-border))',
    previewShadow: '0 2px 6px rgba(0,0,0,0.14)',
  },
  {
    id: 'frame',
    name: 'إطار مزدوج أنيق',
    shortName: 'إطارين',
    desc: 'إطاران متوازيان يبرزان البطاقات كمحتوى مؤطّر فاخر',
    previewRadius: '8px',
    previewBorder: '3px double color-mix(in srgb, var(--app-accent) 65%, var(--app-border))',
    previewShadow: '0 4px 12px rgba(0,0,0,0.15)',
  },
  {
    id: 'capsule',
    name: 'كبسولي انسيابي',
    shortName: 'كبسولي',
    desc: 'انحناءات كبسولية فائقة للأزرار والحقول والبطاقات',
    previewRadius: '999px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 30%, var(--app-border))',
    previewShadow: '0 8px 18px -6px rgba(0,0,0,0.2)',
  },
  {
    id: 'wireframe',
    name: 'هيكلي خطي خفيف',
    shortName: 'هيكلي',
    desc: 'حدود رفيعة شفافة وطابع هندسي خالي من الثقل',
    previewRadius: '8px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 60%, transparent)',
    previewShadow: 'none',
    previewBg: 'transparent',
  },
  {
    id: 'split',
    name: 'ثنائي الزوايا',
    shortName: 'ثنائي',
    desc: 'زوايا متقابلة مختلفة مع شريط سفلي سميك بلون الثيم',
    previewRadius: '18px 4px 18px 4px',
    previewBorder: '1px solid var(--app-border)',
    previewShadow: 'inset 0 -4px 0 var(--app-accent)',
  },
  {
    id: 'horizon',
    name: 'خط الأفق المتدرج',
    shortName: 'أفق',
    desc: 'شعاع أفقي هادئ أعلى الواجهة وتدرج لوني خفيف بالخلفية',
    previewRadius: '14px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-accent) 28%, var(--app-border))',
    previewShadow: 'inset 0 2px 0 color-mix(in srgb, var(--app-accent) 70%, transparent), 0 10px 22px -10px rgba(0,0,0,0.24)',
    previewBg: 'linear-gradient(180deg, color-mix(in srgb, var(--app-accent) 12%, var(--app-card)), var(--app-card))',
  },
  {
    id: 'obsidian',
    name: 'لوحي مصقول',
    shortName: 'مصقول',
    desc: 'مظهر ألواح مصقولة بلمعة علوية وظل عميق هادئ',
    previewRadius: '12px',
    previewBorder: '1px solid color-mix(in srgb, var(--app-text) 16%, var(--app-border))',
    previewShadow: 'inset 0 1px 0 rgba(255,255,255,0.2), 0 12px 24px -8px rgba(0,0,0,0.34)',
  },
  {
    id: 'mosaic',
    name: 'فسيفساء هندسية',
    shortName: 'فسيفساء',
    desc: 'خلفية شطرنجية قطرية ناعمة وإطارات حادة منظمة',
    previewRadius: '6px',
    previewBorder: '2px solid color-mix(in srgb, var(--app-accent) 32%, var(--app-border))',
    previewShadow: '3px 3px 0 color-mix(in srgb, var(--app-accent) 28%, var(--app-border))',
  },
];

export interface ThemeStylePreset {
  id: string;
  name: string;
  subtitle: string;
  mode: ThemeMode;
  themeId: string;
  styleId: string;
}

export const THEME_STYLES: ThemeStylePreset[] = [
  // 10 Dark App Theme Styles
  { id: 'ts-marine-command', name: 'غرفة التحكم البحرية', subtitle: 'أزرق البحر × نيون تشغيلي', mode: 'dark', themeId: 'sea', styleId: 'neon' },
  { id: 'ts-emerald-glass', name: 'الزمرد الزجاجي', subtitle: 'زمردي ليلي × زجاجي شفاف', mode: 'dark', themeId: 'emerald', styleId: 'glass' },
  { id: 'ts-royal-gold', name: 'الفخامة الذهبية', subtitle: 'ذهبي ملكي × تنفيذي فاخر', mode: 'dark', themeId: 'gold', styleId: 'executive' },
  { id: 'ts-cyber-navy', name: 'سايبر المحطة', subtitle: 'كحلي هندسي × سايبر مستقبلي', mode: 'dark', themeId: 'navy', styleId: 'cyber' },
  { id: 'ts-aurora-violet', name: 'أورورا بنفسجية', subtitle: 'بنفسجي ملكي × أورورا متوهجة', mode: 'dark', themeId: 'purple', styleId: 'aurora' },
  { id: 'ts-steel-carbon', name: 'كربون صناعي', subtitle: 'رمادي معدني × ألياف الكربون', mode: 'dark', themeId: 'silver', styleId: 'carbon' },
  { id: 'ts-sunset-3d', name: 'غروب بارز 3D', subtitle: 'غروب برتقالي × بطاقات بارزة 3D', mode: 'dark', themeId: 'sunset', styleId: 'cards' },
  { id: 'ts-deep-terminal', name: 'كونسول الأعماق', subtitle: 'فيروزي الأعماق × شاشة أوامر', mode: 'dark', themeId: 'teal-deep', styleId: 'terminal' },
  { id: 'ts-espresso-clay', name: 'اسبريسو دافئ', subtitle: 'قهوة اسبريسو × طيني ناعم', mode: 'dark', themeId: 'coffee', styleId: 'clay' },
  { id: 'ts-rose-brutal', name: 'وردي بروتاليست', subtitle: 'وردي ليلي × بروتاليست جريء', mode: 'dark', themeId: 'rose', styleId: 'brutalist' },

  // 10 Light App Theme Styles
  { id: 'ts-day-blueprint', name: 'مخطط البحر النهاري', subtitle: 'نسيم البحر × مخطط هندسي CAD', mode: 'light', themeId: 'light-sea', styleId: 'blueprint' },
  { id: 'ts-mint-modern', name: 'نعناع عصري مشرق', subtitle: 'أخضر نعناعي × عصري متطور', mode: 'light', themeId: 'light-mint', styleId: 'modern' },
  { id: 'ts-sky-glass', name: 'سماء زجاجية صافية', subtitle: 'سماء صافية × زجاجي شفاف', mode: 'light', themeId: 'light-sky', styleId: 'glass' },
  { id: 'ts-sand-editorial', name: 'رملي تحريري هادئ', subtitle: 'رملي صحراوي × تحريري واسع', mode: 'light', themeId: 'light-sand', styleId: 'magazine' },
  { id: 'ts-rose-soft', name: 'باستيل مستدير ناعم', subtitle: 'وردي باستيل × ناعم ومستدير', mode: 'light', themeId: 'light-rose', styleId: 'soft' },
  { id: 'ts-lavender-neu', name: 'لافندر منحوت', subtitle: 'لافندر نهاري × نيمورفيك منحوت', mode: 'light', themeId: 'light-lavender', styleId: 'neumorphic' },
  { id: 'ts-peach-clay', name: 'خوخي طيني لطيف', subtitle: 'خوخي مشرق × طيني ناعم', mode: 'light', themeId: 'light-peach', styleId: 'clay' },
  { id: 'ts-slate-contrast', name: 'رمادي عالي التباين', subtitle: 'رمادي كلاسيكي × تباين عالي واضح', mode: 'light', themeId: 'light-slate', styleId: 'contrast' },
  { id: 'ts-aqua-grid', name: 'أكوا شبكي دقيق', subtitle: 'أكوا فيروزي × شبكي عالي الكثافة', mode: 'light', themeId: 'light-teal', styleId: 'grid' },
  { id: 'ts-ivory-exec', name: 'عاجي تنفيذي راقي', subtitle: 'عاجي ذهبي × تنفيذي فاخر', mode: 'light', themeId: 'light-ivory', styleId: 'executive' },
];

interface SettingsViewProps {
  currentMode: ThemeMode;
  onSelectMode: (mode: ThemeMode) => void;
  currentTheme: string;
  onSelectTheme: (themeId: string) => void;
  currentStyle: string;
  onSelectStyle: (styleId: string) => void;
  onApplyThemeStyle?: (preset: ThemeStylePreset) => void;
  activeTheme: ThemeOption;
  branding?: BrandingConfig;
  onUpdateBranding?: (next: BrandingConfig) => void;
  onPreviewWelcome?: () => void;
  isFounder?: boolean;
  canManageSettings?: boolean;
  savedLauncherId?: number;
  onSaveLauncherId?: (id: number) => void;
  launcherLayout?: LauncherLayoutId;
  onSaveLauncherLayout?: (layoutId: LauncherLayoutId) => void;
  cloudSyncSlot?: React.ReactNode;
  lang?: Lang;
  users?: User[];
  departments?: Department[];
  roles?: RoleDefinition[];
  auditLogs?: AuditLogEntry[];
  currentUser?: User;
  onAddUser?: (user: User) => void | Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  onUpdateUser?: (user: User) => void | Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  onToggleUserStatus?: (userId: string) => void;
  onDeleteUser?: (userId: string) => void;
  onAssignRole?: (userId: string, roleId: string) => void;
  onResetPassword?: (userId: string, newPassword?: string) => void | Promise<{ ok: boolean; syncedCloud?: boolean; error?: string }>;
  onSaveRole?: (role: RoleDefinition) => void;
  onDeleteRole?: (roleId: string) => void;
  onSwitchUser?: (user: User) => void;
  missingDefaultUsersCount?: number;
  onRestoreDefaultUsers?: () => number;
  onUpdateDepartment?: (deptId: string, updates: { name: string; code?: string; description?: string }) => void;
  onMergeDepartments?: (sourceIds: string[], targetId: string, newName?: string, newDesc?: string) => void;
  onRestoreDefaultDepartments?: () => void;
  readings?: MeterReading[];
  initialTab?: 'appearance' | 'themes' | 'launcher' | 'users' | 'backup';
  pendingApprovalCount?: number;
  aiEnabled?: boolean;
  onToggleAi?: (next: boolean) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentMode,
  onSelectMode,
  currentTheme,
  onSelectTheme,
  currentStyle,
  onSelectStyle,
  onApplyThemeStyle,
  activeTheme,
  branding,
  onUpdateBranding,
  onPreviewWelcome,
  isFounder = false,
  canManageSettings = true,
  savedLauncherId = 1,
  onSaveLauncherId,
  launcherLayout = 'preset',
  onSaveLauncherLayout,
  cloudSyncSlot,
  lang = 'ar',
  users,
  departments,
  roles,
  auditLogs,
  currentUser,
  onAddUser,
  onUpdateUser,
  onToggleUserStatus,
  onDeleteUser,
  onAssignRole,
  onResetPassword,
  onSaveRole,
  onDeleteRole,
  onSwitchUser,
  missingDefaultUsersCount = 0,
  onRestoreDefaultUsers,
  onUpdateDepartment,
  onMergeDepartments,
  onRestoreDefaultDepartments,
  readings,
  initialTab = 'appearance',
  pendingApprovalCount = 0,
  aiEnabled = true,
  onToggleAi,
}) => {
  const isEn = lang === 'en';
  const canEdit = isFounder || canManageSettings;
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'themes' | 'launcher' | 'users' | 'backup'>(initialTab);
  useEffect(() => {
    setSettingsTab(initialTab);
  }, [initialTab]);
  const activeStyleObj = STYLES.find((s) => s.id === currentStyle) || STYLES[0];
  const activeStyleInfo = getStyleDisplayInfo(activeStyleObj.id, activeStyleObj.name, activeStyleObj.desc, lang);
  const activeThemeName = getThemeDisplayName(activeTheme.id, activeTheme.name, lang);
  const [presetFilter, setPresetFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [diagNotice, setDiagNotice] = useState<string | null>(null);
  const defaultAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://ro-kabo.app';
  const [shareUrl, setShareUrl] = useState<string>(defaultAppUrl);
  const [shareQrDataUrl, setShareQrDataUrl] = useState<string>('');
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  const cleanShareUrl = shareUrl.trim() || defaultAppUrl;
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(cleanShareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setShareQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cleanShareUrl]);

  const shareTitle = 'RO. KABO — نظام إدارة وتشغيل محطة تحلية المياه';
  const shareMessage = isEn
    ? `Open RO. KABO Water Desalination Plant Management System via this link:\n${cleanShareUrl}`
    : `افتح تطبيق RO. KABO لإدارة وتشغيل محطة تحلية المياه عبر الرابط التالي:\n${cleanShareUrl}`;

  const copyTextSafely = async (text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyShareLink = async () => {
    const ok = await copyTextSafely(cleanShareUrl);
    if (ok) {
      setCopiedShareLink(true);
      setShareNotice(isEn ? 'App link copied to clipboard.' : 'تم نسخ رابط التطبيق بنجاح.');
      setTimeout(() => setCopiedShareLink(false), 2500);
      setTimeout(() => setShareNotice(null), 3500);
    }
  };

  const handleQuickShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'RO. KABO',
          text: isEn
            ? 'RO. KABO Water Desalination Plant Management System'
            : 'نظام إدارة وتشغيل محطة تحلية المياه RO. KABO',
          url: cleanShareUrl,
        });
        setShareNotice(isEn ? 'Share dialog opened.' : 'تم فتح نافذة المشاركة السريعة.');
        setTimeout(() => setShareNotice(null), 3500);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    await handleCopyShareLink();
  };

  const handleDownloadShareQr = () => {
    if (!shareQrDataUrl) return;
    const a = document.createElement('a');
    a.href = shareQrDataUrl;
    a.download = 'ro-kabo-app-qr.png';
    a.click();
    setShareNotice(isEn ? 'QR Code image downloaded.' : 'تم تحميل صورة رمز QR بنجاح.');
    setTimeout(() => setShareNotice(null), 3500);
  };

  const filteredThemeStyles =
    presetFilter === 'all'
      ? THEME_STYLES
      : THEME_STYLES.filter((p) => p.mode === presetFilter);

  const handleApplyPreset = (preset: ThemeStylePreset) => {
    if (!canEdit) return;
    if (onApplyThemeStyle) {
      onApplyThemeStyle(preset);
    } else {
      onSelectMode(preset.mode);
      onSelectTheme(preset.themeId);
      onSelectStyle(preset.styleId);
    }
  };

  const renderThemeGrid = (list: ThemeOption[], modeLabel: string, mode: ThemeMode) => {
    const isActiveMode = currentMode === mode;
    return (
      <div
        className="space-y-4 p-4 sm:p-5 rounded-2xl border shadow-lg transition-all duration-300"
        style={{
          backgroundColor: activeTheme.card,
          borderColor: isActiveMode ? activeTheme.accent : activeTheme.border,
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: activeTheme.border }}
        >
          <div className="flex items-center gap-2">
            {mode === 'dark' ? (
              <Moon className="w-5 h-5" style={{ color: activeTheme.accent }} />
            ) : (
              <Sun className="w-5 h-5 text-amber-500" />
            )}
            <h3 className="font-bold text-sm sm:text-base" style={{ color: activeTheme.text }}>
              {isEn ? `${modeLabel} (${list.length} colors)` : `${modeLabel} (${list.length} لوناً اختيارياً)`}
            </h3>
          </div>
          {isActiveMode && (
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
              style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
              data-keep-white="true"
            >
              {isEn ? 'Active Mode' : 'الوضع النشط حالياً'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {list.map((th) => {
            const isSelected = currentTheme === th.id;
            const thName = getThemeDisplayName(th.id, th.name, lang);
            return (
              <button
                key={th.id}
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) return;
                  onSelectMode(th.mode);
                  onSelectTheme(th.id);
                }}
                className={`p-3 rounded-xl border ${isEn ? 'text-left' : 'text-right'} transition flex flex-col justify-between gap-2.5 ${
                  canEdit ? 'hover:scale-[1.02] active:scale-[0.98]' : 'opacity-75 cursor-not-allowed'
                }`}
                style={{
                  backgroundColor: th.card,
                  borderColor: isSelected ? th.accent : th.border,
                  boxShadow: isSelected ? `0 0 0 2px ${th.accent}55` : undefined,
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-5 h-5 rounded-full border shadow-sm"
                      style={{ backgroundColor: th.accent, borderColor: th.border }}
                    />
                    <span
                      className="w-4 h-4 rounded-full border"
                      style={{ backgroundColor: th.bg, borderColor: th.border }}
                    />
                  </div>
                  {isSelected && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: th.accent, color: th.accentText }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="font-bold text-xs leading-snug" style={{ color: th.text }}>
                    {thName}
                  </div>
                  <div className="flex gap-1">
                    <span className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: th.accent }} />
                    <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: th.border }} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-6 space-y-5 text-xs sm:text-sm">
      {!canEdit && (
        <div
          className="flex items-center gap-2.5 p-3.5 rounded-2xl border text-xs font-semibold"
          style={{
            backgroundColor: activeTheme.cardAlt,
            borderColor: `${activeTheme.accent}55`,
            color: activeTheme.text,
          }}
        >
          <Lock className="w-4 h-4 shrink-0" style={{ color: activeTheme.accent }} />
          <span>
            {isEn
              ? 'View-only mode: you have permission to view Settings, but editing requires the "Manage System Settings & Launcher" permission.'
              : 'وضع العرض فقط: لديك صلاحية عرض صفحة الإعدادات، بينما يتطلب التعديل صلاحية "تعديل إعدادات النظام واللانشر".'}
          </span>
        </div>
      )}

      {/* Organized Master Settings Hub Tabs */}
      <div
        className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl border shadow-md"
        style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
      >
        <button
          type="button"
          onClick={() => setSettingsTab('appearance')}
          className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition"
          style={
            settingsTab === 'appearance'
              ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
              : { color: activeTheme.muted }
          }
          data-keep-white={settingsTab === 'appearance' ? 'true' : undefined}
        >
          <Settings className="w-4 h-4" />
          <span>{isEn ? 'General & Welcome' : 'الإعدادات والترحيب'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsTab('themes')}
          className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition"
          style={
            settingsTab === 'themes'
              ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
              : { color: activeTheme.muted }
          }
          data-keep-white={settingsTab === 'themes' ? 'true' : undefined}
        >
          <Sparkles className="w-4 h-4" />
          <span>{isEn ? 'Themes (10+10)' : 'الثيمات (10 نهاري + 10 ليلي)'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsTab('launcher')}
          className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition"
          style={
            settingsTab === 'launcher'
              ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
              : { color: activeTheme.muted }
          }
          data-keep-white={settingsTab === 'launcher' ? 'true' : undefined}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>{isEn ? 'Launcher' : 'الانشر الرئيسي'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsTab('users')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
            pendingApprovalCount > 0 ? 'shadow-md shadow-orange-500/30 border border-orange-400' : ''
          }`}
          style={
            pendingApprovalCount > 0
              ? { backgroundColor: '#f97316', color: '#ffffff' }
              : settingsTab === 'users'
              ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
              : { color: activeTheme.muted }
          }
          data-keep-white={settingsTab === 'users' || pendingApprovalCount > 0 ? 'true' : undefined}
        >
          <Users className="w-4 h-4" />
          <span>{isEn ? 'Users & Permissions' : 'المستخدمون والصلاحيات'}</span>
          {pendingApprovalCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-white text-[10px] font-black leading-none">
              {pendingApprovalCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSettingsTab('backup')}
          className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition"
          style={
            settingsTab === 'backup'
              ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
              : { color: activeTheme.muted }
          }
          data-keep-white={settingsTab === 'backup' ? 'true' : undefined}
        >
          <Database className="w-4 h-4" />
          <span>{isEn ? 'Hourly Backup & Cloud' : 'النسخ الاحتياطي والسحابي'}</span>
        </button>
      </div>

      {settingsTab === 'users' && users && departments && roles && auditLogs && currentUser && onAddUser && onUpdateUser && onToggleUserStatus && onDeleteUser && onAssignRole && onResetPassword && onSaveRole && onDeleteRole && onSwitchUser && (
        <UserManagement
          users={users}
          departments={departments}
          roles={roles}
          auditLogs={auditLogs}
          currentUser={currentUser}
          onAddUser={onAddUser}
          onUpdateUser={onUpdateUser}
          onToggleUserStatus={onToggleUserStatus}
          onDeleteUser={onDeleteUser}
          onAssignRole={onAssignRole}
          onResetPassword={onResetPassword}
          onSaveRole={onSaveRole}
          onDeleteRole={onDeleteRole}
          onSwitchUser={onSwitchUser}
          missingDefaultUsersCount={missingDefaultUsersCount}
          onRestoreDefaultUsers={onRestoreDefaultUsers}
          onUpdateDepartment={onUpdateDepartment}
          onMergeDepartments={onMergeDepartments}
          onRestoreDefaultDepartments={onRestoreDefaultDepartments}
          activeTheme={activeTheme}
          lang={lang}
        />
      )}

      {/* Unified Backup & Cloud Sync Tab */}
      {settingsTab === 'backup' && (
        <div className="space-y-5">
          {cloudSyncSlot}

          {readings && departments && users && (
            <BackupManager
              readings={readings}
              departments={departments}
              users={users}
              lang={lang}
              activeTheme={activeTheme}
            />
          )}

          {/* System Diagnostics & Export/Import Settings Card */}
          {(() => {
            const storageStats = (() => {
              try {
                let keysCount = 0;
                let totalBytes = 0;
                for (let i = 0; i < localStorage.length; i++) {
                  const k = localStorage.key(i);
                  if (k && k.startsWith('ro_kabo_')) {
                    keysCount++;
                    const v = localStorage.getItem(k) || '';
                    totalBytes += k.length + v.length;
                  }
                }
                return { keysCount, sizeKb: Math.round((totalBytes * 2) / 1024) };
              } catch {
                return { keysCount: 0, sizeKb: 0 };
              }
            })();

            const handleExportPrefs = () => {
              const payload = {
                app: 'RO. KABO',
                type: 'ui_preferences',
                exportedAt: new Date().toISOString(),
                mode: currentMode,
                theme: currentTheme,
                style: currentStyle,
                launcherId: savedLauncherId,
                launcherLayout,
                aiEnabled,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `ro-kabo-settings-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
              setDiagNotice(isEn ? 'Settings exported to JSON successfully.' : 'تم تصدير إعدادات الواجهة بنجاح.');
              setTimeout(() => setDiagNotice(null), 4000);
            };

            const handleImportPrefs = (e: React.ChangeEvent<HTMLInputElement>) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => {
                try {
                  const parsed = JSON.parse(String(ev.target?.result || '{}'));
                  if (parsed.mode === 'dark' || parsed.mode === 'light') onSelectMode(parsed.mode);
                  if (typeof parsed.theme === 'string') onSelectTheme(parsed.theme);
                  if (typeof parsed.style === 'string') onSelectStyle(parsed.style);
                  if (typeof parsed.launcherId === 'number' && onSaveLauncherId) onSaveLauncherId(parsed.launcherId);
                  if (typeof parsed.launcherLayout === 'string' && onSaveLauncherLayout) {
                    onSaveLauncherLayout(parsed.launcherLayout as LauncherLayoutId);
                  }
                  if (typeof parsed.aiEnabled === 'boolean' && onToggleAi) onToggleAi(parsed.aiEnabled);
                  setDiagNotice(isEn ? 'Settings imported & applied immediately.' : 'تم استيراد الإعدادات وتطبيقها فوراً.');
                } catch {
                  setDiagNotice(isEn ? 'Invalid JSON settings file.' : 'ملف الإعدادات غير صالح.');
                }
                setTimeout(() => setDiagNotice(null), 4000);
              };
              reader.readAsText(file);
              e.target.value = '';
            };

            return (
              <div
                className="p-4 sm:p-5 rounded-2xl border shadow-md space-y-3"
                style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${activeTheme.accent}22`, color: activeTheme.accent }}
                    >
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm" style={{ color: activeTheme.text }}>
                        {isEn ? 'System Diagnostics & Preferences Backup' : 'تشخيص النظام وتصدير / استيراد التفضيلات'}
                      </h3>
                      <p className="text-xs mt-0.5" style={{ color: activeTheme.muted }}>
                        {isEn
                          ? 'Inspect local cache health and export/restore your visual settings JSON across devices.'
                          : 'فحص حالة الذاكرة المحلية مع إمكانية تصدير واستيراد إعدادات المظهر كملف JSON.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleExportPrefs}
                      className="px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition hover:opacity-90"
                      style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.text }}
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isEn ? 'Export JSON' : 'تصدير الإعدادات'}</span>
                    </button>
                    {canEdit && (
                      <label
                        className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition hover:opacity-90"
                        style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                        data-keep-white="true"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Import JSON' : 'استيراد إعدادات'}</span>
                        <input type="file" accept=".json" onChange={handleImportPrefs} className="hidden" />
                      </label>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t" style={{ borderColor: activeTheme.border }}>
                  <div className="p-2.5 rounded-xl border" style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}>
                    <div className="text-[10px]" style={{ color: activeTheme.muted }}>{isEn ? 'Local Cache Keys' : 'مفاتيح الذاكرة المحلية'}</div>
                    <div className="text-xs font-black mt-0.5 tabular-nums" style={{ color: activeTheme.text }}>
                      {storageStats.keysCount} ({storageStats.sizeKb} KB)
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border" style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}>
                    <div className="text-[10px]" style={{ color: activeTheme.muted }}>{isEn ? 'Registered Staff' : 'الطاقم المسجل'}</div>
                    <div className="text-xs font-black mt-0.5 tabular-nums" style={{ color: activeTheme.accent }}>
                      {users ? users.length : '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border" style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}>
                    <div className="text-[10px]" style={{ color: activeTheme.muted }}>{isEn ? 'Active Departments' : 'الأقسام المفعّلة'}</div>
                    <div className="text-xs font-black mt-0.5 tabular-nums" style={{ color: activeTheme.accent }}>
                      {departments ? departments.length : '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border" style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}>
                    <div className="text-[10px]" style={{ color: activeTheme.muted }}>{isEn ? 'AI Engine' : 'حالة الذكاء الاصطناعي'}</div>
                    <div className={`text-xs font-black mt-0.5 ${aiEnabled ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {aiEnabled ? (isEn ? 'Active (Optional)' : 'مفعّل (اختياري)') : (isEn ? 'Standby (Off)' : 'موقف مؤقتاً')}
                    </div>
                  </div>
                </div>

                {diagNotice && (
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 pt-1">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{diagNotice}</span>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {settingsTab === 'launcher' && (
        <div className="space-y-5">
          {/* Dedicated Encyclopedia of Launcher Layouts */}
          <LauncherEncyclopediaPanel
            savedLayoutId={launcherLayout}
            onSaveLayoutId={onSaveLauncherLayout}
            canManage={canEdit}
            activeTheme={activeTheme}
            lang={lang}
          />

          {/* 50 Launcher Theme Presets */}
          <LauncherSettingsCard
            savedLauncherId={savedLauncherId}
            onSaveLauncherId={onSaveLauncherId}
            canManage={canEdit}
            activeTheme={activeTheme}
            lang={lang}
          />
        </div>
      )}

      {/* General & Welcome Tab */}
      {settingsTab === 'appearance' && (
        <div className="space-y-5">
          {/* Collapsible Founder Welcome Message & Logos */}
          {branding && onUpdateBranding && onPreviewWelcome && (
            <BrandingSettingsCard
              branding={branding}
              onUpdateBranding={onUpdateBranding}
              onPreviewWelcome={onPreviewWelcome}
              isFounder={isFounder}
              activeTheme={activeTheme}
              lang={lang}
            />
          )}

          {/* Quick Settings Summary & Direct Navigation Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setSettingsTab('themes')}
              className={`p-4 rounded-2xl border ${isEn ? 'text-left' : 'text-right'} transition hover:scale-[1.01] flex flex-col gap-2`}
              style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
            >
              <Sparkles className="w-5 h-5" style={{ color: activeTheme.accent }} />
              <div className="font-bold text-sm" style={{ color: activeTheme.text }}>
                {isEn ? 'Themes (10 Dark / 10 Light)' : 'الثيمات (10 ليلي + 10 نهاري)'}
              </div>
              <div className="text-[11px]" style={{ color: activeTheme.muted }}>
                {isEn ? `Active: ${activeThemeName}` : `الحالي: ${activeThemeName}`}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSettingsTab('launcher')}
              className={`p-4 rounded-2xl border ${isEn ? 'text-left' : 'text-right'} transition hover:scale-[1.01] flex flex-col gap-2`}
              style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
            >
              <LayoutGrid className="w-5 h-5" style={{ color: activeTheme.accent }} />
              <div className="font-bold text-sm" style={{ color: activeTheme.text }}>
                {isEn ? 'Main Launcher' : 'الانشر الرئيسي'}
              </div>
              <div className="text-[11px]" style={{ color: activeTheme.muted }}>
                {isEn ? `Preset #${savedLauncherId}` : `تصميم رقم #${savedLauncherId}`}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSettingsTab('users')}
              className={`p-4 rounded-2xl border ${isEn ? 'text-left' : 'text-right'} transition hover:scale-[1.01] flex flex-col gap-2 ${
                pendingApprovalCount > 0 ? 'shadow-md shadow-orange-500/20' : ''
              }`}
              style={
                pendingApprovalCount > 0
                  ? { backgroundColor: '#f9731618', borderColor: '#f97316' }
                  : { backgroundColor: activeTheme.card, borderColor: activeTheme.border }
              }
            >
              <div className="flex items-center justify-between w-full gap-2">
                <Users
                  className="w-5 h-5"
                  style={{ color: pendingApprovalCount > 0 ? '#f97316' : activeTheme.accent }}
                />
                {pendingApprovalCount > 0 && (
                  <span
                    data-keep-white="true"
                    className="px-1.5 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-black leading-none"
                  >
                    {pendingApprovalCount}
                  </span>
                )}
              </div>
              <div
                className="font-bold text-sm"
                style={{ color: pendingApprovalCount > 0 ? '#f97316' : activeTheme.text }}
              >
                {isEn ? 'Users & Permissions' : 'المستخدمون والصلاحيات'}
              </div>
              <div
                className="text-[11px] font-semibold"
                style={{ color: pendingApprovalCount > 0 ? '#ea580c' : activeTheme.muted }}
              >
                {pendingApprovalCount > 0
                  ? isEn
                    ? `${pendingApprovalCount} awaiting approval`
                    : `${pendingApprovalCount} بانتظار موافقة المسؤول`
                  : users
                  ? isEn
                    ? `${users.length} accounts`
                    : `${users.length} حساب مسجل`
                  : '—'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSettingsTab('backup')}
              className={`p-4 rounded-2xl border ${isEn ? 'text-left' : 'text-right'} transition hover:scale-[1.01] flex flex-col gap-2`}
              style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
            >
              <Database className="w-5 h-5" style={{ color: activeTheme.accent }} />
              <div className="font-bold text-sm" style={{ color: activeTheme.text }}>
                {isEn ? 'Hourly Backup & Cloud' : 'النسخ الاحتياطي والسحابي'}
              </div>
              <div className="text-[11px]" style={{ color: activeTheme.muted }}>
                {isEn ? 'Firebase Sync + JSON Backup' : 'السحابة + النسخ الساعي + JSON'}
              </div>
            </button>
          </div>

          {/* Quick Day/Night Mode Switcher Card */}
          <div
            className="p-4 sm:p-5 rounded-2xl border shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
          >
            <div>
              <h3 className="font-bold text-sm" style={{ color: activeTheme.text }}>
                {isEn ? 'Quick Display Mode' : 'تبديل سريع للوضع الليلي / النهاري'}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: activeTheme.muted }}>
                {isEn
                  ? 'Switch instantly between Dark and Light mode, or open the Themes tab for all 10+10 palettes.'
                  : 'بدّل فوراً بين الوضع الليلي والنهاري، أو افتح تبويب الثيمات لاختيار من 10 ليلي و10 نهاري.'}
              </p>
            </div>
            <div
              className="flex items-center gap-1.5 p-1 rounded-xl border shrink-0"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
            >
              <button
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) return;
                  onSelectMode('dark');
                  if (!DARK_THEMES.some((t) => t.id === currentTheme)) {
                    onSelectTheme(DARK_THEMES[0].id);
                  }
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${!canEdit ? 'opacity-65 cursor-not-allowed' : ''}`}
                style={
                  currentMode === 'dark'
                    ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                    : { color: activeTheme.muted }
                }
              >
                <Moon className="w-4 h-4" />
                <span>{isEn ? 'Dark' : 'ليلي'}</span>
              </button>
              <button
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) return;
                  onSelectMode('light');
                  if (!LIGHT_THEMES.some((t) => t.id === currentTheme)) {
                    onSelectTheme(LIGHT_THEMES[0].id);
                  }
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${!canEdit ? 'opacity-65 cursor-not-allowed' : ''}`}
                style={
                  currentMode === 'light'
                    ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                    : { color: activeTheme.muted }
                }
              >
                <Sun className="w-4 h-4" />
                <span>{isEn ? 'Light' : 'نهاري'}</span>
              </button>
            </div>
          </div>

          {/* Share App Card (WhatsApp, Email, Quick Share, Copy Link, QR Code) */}
          <div
            className="p-4 sm:p-5 rounded-2xl border shadow-md space-y-4"
            style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3" style={{ borderColor: activeTheme.border }}>
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${activeTheme.accent}22`, color: activeTheme.accent }}
                >
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base" style={{ color: activeTheme.text }}>
                    {isEn ? 'Share App' : 'مشاركة التطبيق'}
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: activeTheme.muted }}>
                    {isEn
                      ? 'Send the app directly via WhatsApp, Email, Quick Share, Copy Link, or scannable QR code.'
                      : 'شارك التطبيق مع فريق المحطة عبر واتساب أو الإيميل أو الرابط السريع أو نسخ الرابط أو رمز QR.'}
                  </p>
                </div>
              </div>
              {shareNotice && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{shareNotice}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
              {/* Left/Main: Quick Link + Share Actions */}
              <div className="lg:col-span-2 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1" style={{ color: activeTheme.muted }}>
                    {isEn ? 'App Quick Link' : 'الرابط السريع للتطبيق'}
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Link2
                        className={`w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 ${isEn ? 'left-3' : 'right-3'}`}
                        style={{ color: activeTheme.accent }}
                      />
                      <input
                        type="url"
                        dir="ltr"
                        value={shareUrl}
                        onChange={(e) => setShareUrl(e.target.value)}
                        placeholder={defaultAppUrl}
                        className={`w-full py-2 rounded-xl border text-xs font-mono focus:outline-none ${isEn ? 'pl-8 pr-3' : 'pr-8 pl-3'}`}
                        style={{
                          backgroundColor: activeTheme.inputBg,
                          borderColor: activeTheme.border,
                          color: activeTheme.text,
                        }}
                      />
                    </div>
                    {shareUrl !== defaultAppUrl && (
                      <button
                        type="button"
                        onClick={() => setShareUrl(defaultAppUrl)}
                        title={isEn ? 'Reset to current app URL' : 'استعادة الرابط الحالي'}
                        className="px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition hover:opacity-85 shrink-0"
                        style={{
                          backgroundColor: activeTheme.cardAlt,
                          borderColor: activeTheme.border,
                          color: activeTheme.muted,
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <a
                      href={cleanShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition hover:opacity-90 shrink-0"
                      style={{
                        backgroundColor: activeTheme.cardAlt,
                        borderColor: activeTheme.border,
                        color: activeTheme.text,
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" style={{ color: activeTheme.accent }} />
                      <span>{isEn ? 'Open Link' : 'فتح الرابط'}</span>
                    </a>
                  </div>
                </div>

                {/* 4 Action Buttons: WhatsApp, Email, Quick Share, Copy Link */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                    data-keep-white="true"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'WhatsApp' : 'واتساب'}</span>
                  </a>

                  <a
                    href={`mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(shareMessage)}`}
                    className="px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                    data-keep-white="true"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Email' : 'إيميل'}</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleQuickShare}
                    className="px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition hover:opacity-90"
                    style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                    data-keep-white="true"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Quick Link' : 'رابط سريع'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition hover:opacity-90"
                    style={{
                      backgroundColor: copiedShareLink ? 'rgba(16, 185, 129, 0.16)' : activeTheme.cardAlt,
                      borderColor: copiedShareLink ? '#10b981' : activeTheme.border,
                      color: copiedShareLink ? '#10b981' : activeTheme.text,
                    }}
                  >
                    {copiedShareLink ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                    <span>{copiedShareLink ? (isEn ? 'Copied!' : 'تم النسخ!') : isEn ? 'Copy Link' : 'نسخ الرابط'}</span>
                  </button>
                </div>
              </div>

              {/* Right: Scannable QR Code Card */}
              <div
                className="p-3.5 rounded-2xl border flex flex-col items-center justify-center text-center gap-2"
                style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: activeTheme.text }}>
                  <QrCode className="w-4 h-4" style={{ color: activeTheme.accent }} />
                  <span>{isEn ? 'App QR Code' : 'رمز QR للتطبيق'}</span>
                </div>
                <div className="p-2 rounded-xl bg-white shadow-sm border border-slate-200" data-keep-white="true">
                  {shareQrDataUrl ? (
                    <img src={shareQrDataUrl} alt="RO. KABO App QR" className="w-32 h-32 rounded" />
                  ) : (
                    <div className="w-32 h-32 flex items-center justify-center text-slate-400 text-[10px]">
                      QR...
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadShareQr}
                  disabled={!shareQrDataUrl}
                  className="w-full px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition hover:opacity-90 disabled:opacity-50"
                  style={{
                    backgroundColor: activeTheme.card,
                    borderColor: `${activeTheme.accent}55`,
                    color: activeTheme.accent,
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Download QR' : 'تحميل رمز QR'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Themes Tab (10 Dark + 10 Light ONLY) */}
      {settingsTab === 'themes' && (
        <div className="space-y-5">
      {/* Header */}
      <div
        className="p-4 sm:p-6 rounded-2xl border shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all duration-300"
        style={{ backgroundColor: activeTheme.card, borderColor: `${activeTheme.accent}55` }}
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor: `${activeTheme.accent}20`,
                color: activeTheme.accent,
                borderColor: `${activeTheme.accent}55`,
              }}
            >
              {isEn ? 'Themes & Styles' : 'الثيمات والمظهر'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold" style={{ color: activeTheme.text }}>
            {isEn
              ? `Themes (${DARK_THEMES.length} Dark + ${LIGHT_THEMES.length} Light)`
              : `الثيمات (${DARK_THEMES.length} ليلي + ${LIGHT_THEMES.length} نهاري)`}
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'Choose from 10 Dark and 10 Light curated palettes or apply a matching ready-made theme style in one click.'
              : 'اختر من 10 ثيمات ليلية و10 ثيمات نهارية فقط — يُطبّق ويُحفظ تلقائياً على التطبيق بالكامل.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          className="flex items-center gap-1.5 p-1 rounded-xl border shrink-0"
          style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
        >
          <button
            disabled={!canEdit}
            onClick={() => {
              if (!canEdit) return;
              onSelectMode('dark');
              if (!DARK_THEMES.some((t) => t.id === currentTheme)) {
                onSelectTheme(DARK_THEMES[0].id);
              }
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${!canEdit ? 'opacity-65 cursor-not-allowed' : ''}`}
            style={
              currentMode === 'dark'
                ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                : { color: activeTheme.muted }
            }
          >
            <Moon className="w-4 h-4" />
            <span>{isEn ? 'Dark Mode' : 'الوضع الليلي'}</span>
          </button>
          <button
            disabled={!canEdit}
            onClick={() => {
              if (!canEdit) return;
              onSelectMode('light');
              if (!LIGHT_THEMES.some((t) => t.id === currentTheme)) {
                onSelectTheme(LIGHT_THEMES[0].id);
              }
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${!canEdit ? 'opacity-65 cursor-not-allowed' : ''}`}
            style={
              currentMode === 'light'
                ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                : { color: activeTheme.muted }
            }
          >
            <Sun className="w-4 h-4" />
            <span>{isEn ? 'Light Mode' : 'الوضع النهاري'}</span>
          </button>
        </div>
      </div>

      {/* Live Preview Strip */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border text-xs transition-all duration-300"
        style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border, color: activeTheme.muted }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Eye className="w-4 h-4 shrink-0" style={{ color: activeTheme.accent }} />
          <span>{isEn ? 'Active look:' : 'المظهر النشط الآن:'}</span>
          <strong style={{ color: activeTheme.text }}>
            {isEn
              ? `${currentMode === 'dark' ? 'Dark' : 'Light'} • ${activeThemeName}`
              : `${currentMode === 'dark' ? 'ليلي' : 'نهاري'} • ${activeThemeName}`}
          </strong>
          <span>•</span>
          <strong style={{ color: activeTheme.accent }}>
            {isEn ? `Style: ${activeStyleInfo.name}` : `استايل: ${activeStyleInfo.name}`}
          </strong>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            readOnly
            value={isEn ? 'Input preview' : 'معاينة حقل إدخال'}
            className="px-2.5 py-1 rounded-lg border text-[11px] w-32 focus:outline-none"
            style={{ backgroundColor: activeTheme.inputBg, borderColor: activeTheme.border, color: activeTheme.text }}
          />
          <button
            type="button"
            className="btn-accent px-3 py-1 rounded-lg text-[11px] font-bold"
            style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
            data-keep-white="true"
          >
            {isEn ? 'Test Button' : 'زر تجريبي'}
          </button>
        </div>
      </div>

      {/* Curated App Theme Styles */}
      <div
        className="space-y-4 border p-4 sm:p-5 rounded-2xl shadow-lg transition-all duration-300"
        style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: activeTheme.border }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" style={{ color: activeTheme.accent }} />
            <h3 className="font-bold text-sm sm:text-base" style={{ color: activeTheme.text }}>
              {isEn
                ? `Complete App Theme Styles (${THEME_STYLES.length} Presets)`
                : `ثيم استايل متكامل للتطبيق (${THEME_STYLES.length} ثيم جاهز)`}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="flex items-center gap-1 p-0.5 rounded-lg border"
              style={{ backgroundColor: activeTheme.cardAlt, borderColor: activeTheme.border }}
            >
              {(
                [
                  { id: 'all', label: isEn ? `All (${THEME_STYLES.length})` : `الكل (${THEME_STYLES.length})` },
                  { id: 'dark', label: isEn ? `Dark (${DARK_THEMES.length})` : `ليلي (${DARK_THEMES.length})` },
                  { id: 'light', label: isEn ? `Light (${LIGHT_THEMES.length})` : `نهاري (${LIGHT_THEMES.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPresetFilter(tab.id)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-bold transition"
                  style={
                    presetFilter === tab.id
                      ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                      : { color: activeTheme.muted }
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filteredThemeStyles.map((preset) => {
            const th = THEMES.find((t) => t.id === preset.themeId) || DARK_THEMES[0];
            const st = STYLES.find((s) => s.id === preset.styleId) || STYLES[0];
            const presetInfo = getPresetDisplayInfo(preset.id, preset.name, preset.subtitle, lang);
            const isSelected = currentTheme === preset.themeId && currentStyle === preset.styleId;

            return (
              <button
                key={preset.id}
                disabled={!canEdit}
                onClick={() => handleApplyPreset(preset)}
                className={`p-3 rounded-xl border ${isEn ? 'text-left' : 'text-right'} transition-all flex flex-col gap-2.5 ${
                  canEdit ? 'hover:scale-[1.02] active:scale-[0.98]' : 'opacity-75 cursor-not-allowed'
                }`}
                style={{
                  backgroundColor: th.bg,
                  borderColor: isSelected ? th.accent : th.border,
                  boxShadow: isSelected ? `0 0 0 2px ${th.accent}66` : undefined,
                }}
              >
                {/* Mini App Mockup */}
                <div
                  className="p-2.5 flex flex-col gap-1.5"
                  style={{
                    backgroundColor: st.id === 'glass' ? `${th.card}b8` : th.card,
                    borderRadius: st.previewRadius,
                    border: st.previewBorder
                      .replace(/var\(--app-border\)/g, th.border)
                      .replace(/var\(--app-accent\)/g, th.accent)
                      .replace(/var\(--app-text\)/g, th.text),
                    boxShadow: st.previewShadow
                      .replace(/var\(--app-border\)/g, th.border)
                      .replace(/var\(--app-accent\)/g, th.accent)
                      .replace(/var\(--app-text\)/g, th.text),
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: th.accent }} />
                      <span className="h-1.5 w-10 rounded-full opacity-80" style={{ backgroundColor: th.text }} />
                    </div>
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5"
                      style={{
                        backgroundColor: `${th.accent}26`,
                        color: th.accent,
                        borderRadius: st.id === 'terminal' || st.id === 'industrial' ? '2px' : '999px',
                      }}
                    >
                      {isEn
                        ? preset.mode === 'dark' ? 'Dark' : 'Light'
                        : preset.mode === 'dark' ? 'ليلي' : 'نهاري'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 flex-1 rounded-sm" style={{ backgroundColor: th.cardAlt, border: `1px solid ${th.border}` }} />
                    <span
                      className="h-2 w-8"
                      style={{
                        backgroundColor: th.accent,
                        borderRadius: st.previewRadius === '0px' ? '0px' : '6px',
                      }}
                    />
                  </div>
                </div>

                {/* Preset Label */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate" style={{ color: th.text }}>
                      {presetInfo.name}
                    </div>
                    <div className="text-[10px] truncate" style={{ color: th.muted }}>
                      {presetInfo.subtitle}
                    </div>
                  </div>
                  {isSelected && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: th.accent, color: th.accentText }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* UI Display Styles & Patterns Section */}
      <div
        className="space-y-4 border p-4 sm:p-5 rounded-2xl shadow-lg transition-all duration-300"
        style={{ backgroundColor: activeTheme.card, borderColor: activeTheme.border }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: activeTheme.border }}
        >
          <div className="flex items-center gap-2">
            <Layout className="w-5 h-5" style={{ color: activeTheme.accent }} />
            <h3 className="font-bold text-sm sm:text-base" style={{ color: activeTheme.text }}>
              {isEn
                ? `Display Styles & Shapes (${STYLES.length} Active Styles)`
                : `استايلات وأنماط العرض (${STYLES.length} استايل فعّال)`}
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: activeTheme.muted }}>
            {isEn
              ? 'Applies instantly to cards, buttons, inputs, and backdrops'
              : 'يُطبّق على البطاقات والأزرار والحقول والخلفيات فوراً'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {STYLES.map((st) => {
            const isSelected = currentStyle === st.id;
            const stInfo = getStyleDisplayInfo(st.id, st.name, st.desc, lang);
            return (
              <button
                key={st.id}
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) return;
                  onSelectStyle(st.id);
                }}
                className={`p-3 rounded-xl border ${isEn ? 'text-left' : 'text-right'} transition-all flex flex-col justify-between gap-2 ${
                  canEdit ? 'hover:scale-[1.015] active:scale-[0.99]' : 'opacity-75 cursor-not-allowed'
                }`}
                style={{
                  backgroundColor: isSelected ? `${activeTheme.accent}18` : activeTheme.cardAlt,
                  borderColor: isSelected ? activeTheme.accent : activeTheme.border,
                }}
              >
                {/* Live Shape Preview Box */}
                <div
                  className="w-full h-11 flex items-center justify-between px-3 transition-all"
                  style={{
                    background: st.previewBg || activeTheme.card,
                    borderRadius: st.previewRadius,
                    border: st.previewBorder,
                    boxShadow: st.previewShadow,
                  }}
                >
                  <span
                    className="h-2 w-12 rounded-full"
                    style={{ backgroundColor: activeTheme.text, opacity: 0.7 }}
                  />
                  <span
                    className="h-4 w-9"
                    style={{
                      backgroundColor: activeTheme.accent,
                      borderRadius:
                        st.id === 'soft' || st.id === 'clay' || st.id === 'capsule'
                          ? '999px'
                          : st.id === 'terminal' || st.id === 'industrial' || st.id === 'brutalist'
                          ? '2px'
                          : '6px',
                    }}
                  />
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: activeTheme.text }}
                    >
                      {stInfo.name}
                    </div>
                    <div className="text-[10px] mt-0.5 leading-snug" style={{ color: activeTheme.muted }}>
                      {stInfo.desc}
                    </div>
                  </div>
                  {isSelected && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: activeTheme.accent, color: activeTheme.accentText }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dark Mode Color Palettes */}
      {renderThemeGrid(
        DARK_THEMES,
        isEn ? 'Dark Mode Color Palettes' : 'ألوان الوضع الليلي الأساسية',
        'dark'
      )}

      {/* Light Mode Color Palettes */}
      {renderThemeGrid(
        LIGHT_THEMES,
        isEn ? 'Light Mode Color Palettes' : 'ألوان الوضع النهاري الأساسية',
        'light'
      )}

      {/* Tiny Footer Indicator */}
      <div className="flex items-center justify-center gap-2 text-[11px]" style={{ color: activeTheme.muted }}>
        <Settings className="w-3.5 h-3.5" style={{ color: activeTheme.accent }} />
        <span>
          {isEn
            ? 'Your mode, theme, style, and preset choices are saved automatically on this device.'
            : 'يتم حفظ اختيارك للوضع واللون والاستايل والثيم المتكامل تلقائياً في ذاكرة الجهاز.'}
        </span>
      </div>
      </div>
      )}
    </div>
  );
};
