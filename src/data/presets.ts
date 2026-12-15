import type { SignatureConfig, TemplateId } from '../types/signature';

// Inline crisp SVG portrait avatars (zero external dependency broken-link risk!)
export const CURATED_AVATARS = [
  {
    id: 'avatar-1',
    label: 'Elena (Executive)',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0000FF"/><stop offset="100%" stop-color="#4D4DFF"/></linearGradient></defs><rect width="160" height="160" fill="url(#g1)"/><circle cx="80" cy="60" r="28" fill="#FDE6D2"/><path d="M52 58c0-22 14-34 28-34s28 12 28 34c-6-10-16-14-28-14s-22 4-28 14z" fill="#00004D"/><path d="M34 160c4-32 22-48 46-48s42 16 46 48z" fill="#111827"/><path d="M68 112l12 18 12-18" fill="#FFFFFF" opacity="0.9"/></svg>`
    )}`,
  },
  {
    id: 'avatar-2',
    label: 'Karim (Founder)',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#2563EB"/></linearGradient></defs><rect width="160" height="160" fill="url(#g2)"/><circle cx="80" cy="62" r="27" fill="#F1C7A5"/><path d="M53 56c2-20 15-30 27-30 14 0 25 10 27 30-8-8-18-11-27-11s-19 3-27 11z" fill="#0F172A"/><path d="M32 160c5-34 22-50 48-50s43 16 48 50z" fill="#1E293B"/><rect x="74" y="114" width="12" height="32" rx="6" fill="#38BDF8"/></svg>`
    )}`,
  },
  {
    id: 'avatar-3',
    label: 'Maya (Creative)',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EC4899"/><stop offset="100%" stop-color="#F97316"/></linearGradient></defs><rect width="160" height="160" fill="url(#g3)"/><circle cx="80" cy="62" r="27" fill="#F9D7BE"/><path d="M48 64c2-26 16-38 32-38s30 12 32 38c-7-12-18-16-32-16s-25 4-32 16z" fill="#3B0764"/><path d="M34 160c4-32 21-48 46-48s42 16 46 48z" fill="#18181B"/></svg>`
    )}`,
  },
  {
    id: 'avatar-4',
    label: 'Omar (Sales)',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#059669"/><stop offset="100%" stop-color="#0D9488"/></linearGradient></defs><rect width="160" height="160" fill="url(#g4)"/><circle cx="80" cy="62" r="27" fill="#E8BA98"/><path d="M54 55c3-18 14-27 26-27s23 9 26 27c-9-7-17-9-26-9s-17 2-26 9z" fill="#1C1917"/><path d="M32 160c6-33 23-49 48-49s42 16 48 49z" fill="#0F172A"/></svg>`
    )}`,
  },
];

export const ACCENT_SWATCHES = [
  '#0000FF', // Electric Blue
  '#2563EB', // Royal Blue
  '#0000D6', // Deep Cobalt
  '#0F172A', // Obsidian
  '#059669', // Emerald
  '#E11D48', // Crimson Rose
  '#EA580C', // Warm Amber
  '#0891B2', // Cyan Teal
];

export const TEMPLATE_CATALOG: {
  id: TemplateId;
  nameEn: string;
  nameAr: string;
  tagEn: string;
  tagAr: string;
  descEn: string;
  descAr: string;
  accent: string;
}[] = [
  {
    id: 'showcase',
    nameEn: 'Signature Showcase',
    nameAr: 'بطاقة العرض المميزة',
    tagEn: 'Featured',
    tagAr: 'مميز',
    descEn: 'Vertical social icon rail, portrait profile & animated showcase card.',
    descAr: 'عمود أيقونات رأسي، صورة شخصية، وبطاقة عرض للبراند.',
    accent: '#0000FF',
  },
  {
    id: 'minimal-verified',
    nameEn: 'Minimal Verified',
    nameAr: 'الكارت البسيط الموثّق',
    tagEn: 'New',
    tagAr: 'جديد',
    descEn: 'Rounded portrait, verified blue check, gold accent bar, circular emblem & action icons.',
    descAr: 'صورة مربعة بحواف ناعمة، شارة توثيق، شريط ذهبي، شعار دائري وأيقونات تواصل.',
    accent: '#F5A623',
  },
  {
    id: 'executive',
    nameEn: 'Executive Motion',
    nameAr: 'التنفيذي المتحرك',
    tagEn: 'Most Popular',
    tagAr: 'الأكثر طلباً',
    descEn: 'Balanced horizontal card with animated portrait, accent divider & kinetic icon row.',
    descAr: 'تصميم أفقي متوازن مع صورة متحركة وفاصل أنيق وصف أيقونات متتابع.',
    accent: '#0000FF',
  },
  {
    id: 'creative-card',
    nameEn: 'Creative Studio',
    nameAr: 'الاستوديو الإبداعي',
    tagEn: 'Designers & Agencies',
    tagAr: 'للمصممين والوكالات',
    descEn: 'Elevated tinted card surface with prominent animated logo badge and shimmer CTA.',
    descAr: 'بطاقة عصرية بخلفية ناعمة مع شعار متحرك وزر تفاعلي بلمعة ضوئية.',
    accent: '#0000FF',
  },
  {
    id: 'minimal-editorial',
    nameEn: 'Minimal Editorial',
    nameAr: 'التحريري البسيط',
    tagEn: 'Ultra Clean',
    tagAr: 'بسيط وراقي',
    descEn: 'Swiss-inspired typographic layout with crisp spacing and subtle icon glow.',
    descAr: 'تصميم طباعي مستوحى من الأسلوب السويسري بمساحات مريحة وتوهج ناعم.',
    accent: '#0F172A',
  },
  {
    id: 'split-brand',
    nameEn: 'Split Brand Hub',
    nameAr: 'الهوية المقسّمة',
    tagEn: 'Sales & Growth',
    tagAr: 'للمبيعات والنمو',
    descEn: 'Dual-column layout pairing contact info with a bold brand block and campaign banner.',
    descAr: 'تخطيط بعمودين يجمع بيانات التواصل مع كتلة العلامة التجارية وبانر دعائي.',
    accent: '#2563EB',
  },
  {
    id: 'founder-script',
    nameEn: 'Founder Handwritten',
    nameAr: 'توقيع المؤسس',
    tagEn: 'Personal Touch',
    tagAr: 'لمسة شخصية',
    descEn: 'Leads with an animated pen-drawn script sign-off followed by crisp founder credentials.',
    descAr: 'يبدأ بتوقيع يدوي متحرك بالخط الحر يليه بيانات المؤسس بأناقة فائقة.',
    accent: '#059669',
  },
  {
    id: 'agency-compact',
    nameEn: 'Compact Pro Pill',
    nameAr: 'المدمج السريع',
    tagEn: 'Mobile First',
    tagAr: 'مثالي للموبايل',
    descEn: 'Sleek compact footprint engineered for fast mobile replies with animated social pills.',
    descAr: 'تصميم مضغوط وذكي للردود السريعة على الموبايل مع أيقونات متحركة.',
    accent: '#E11D48',
  },
];

export const DEFAULT_SIGNATURE: SignatureConfig = {
  id: 'sig-elena-default',
  name: 'Sherif Arafat — Main Showcase',
  template: 'showcase',
  fullName: 'Sherif Arafat',
  jobTitle: 'VP / Director',
  company: 'Ashtar',
  department: 'Digital Product & Motion',
  email: 'sherifarafat85@gmail.com',
  phone: '+20 100 890 4421',
  website: 'ashtar.studio',
  location: 'Cairo, Egypt',
  showVerifiedBadge: true,
  showSignOff: false,
  signOffText: 'Warm regards, Sherif',
  showAvatar: true,
  avatarUrl:
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=320&h=320&q=85',
  avatarSize: 96,
  avatarShape: 'square',
  avatarAnimation: 'none',
  showLogo: true,
  logoText: 'ASHTAR',
  logoUrl: '',
  logoAnimation: 'shimmer',
  socialLinks: [
    { id: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com', enabled: true },
    { id: 'x', label: 'X', url: 'https://x.com', enabled: true },
    { id: 'instagram', label: 'Instagram', url: 'https://instagram.com', enabled: true },
    { id: 'youtube', label: 'YouTube', url: 'https://youtube.com', enabled: true },
    { id: 'github', label: 'GitHub', url: 'https://github.com', enabled: false },
    { id: 'behance', label: 'Behance', url: 'https://behance.net', enabled: false },
    { id: 'whatsapp', label: 'WhatsApp', url: 'https://wa.me/14158904421', enabled: false },
  ],
  socialIconStyle: 'brand',
  socialIconColor: '#0000FF',
  customLinks: [
    { id: 'custom-portfolio', label: 'Portfolio', url: 'https://ashtar.studio', enabled: true },
    { id: 'custom-meeting', label: 'Book a Meeting', url: 'https://cal.com', enabled: false },
  ],
  customLinkIconStyle: 'brand',
  customLinkIconColor: '#0000FF',
  socialAnimation: 'wave',
  showCta: true,
  ctaText: 'Book a 15-min Intro Call →',
  ctaUrl: 'https://cal.com',
  ctaAnimation: 'shimmer',
  showBanner: false,
  bannerText: 'Launch Your 2026 Interactive Brand Kit',
  bannerSubtext: 'Download our free motion playbook — 4 min read',
  bannerUrl: 'https://luminastudio.io/playbook',
  accentColor: '#0000FF',
  textColor: '#0F172A',
  mutedColor: '#64748B',
  fontFamily: 'jakarta',
  fontSize: 13,
  showDivider: true,
  showDisclaimer: false,
  disclaimerText:
    'Please consider the environment before printing this email. Confidentiality notice applies.',
  status: 'active',
  updatedAt: '2 hours ago',
  views: 4280,
  clicks: 312,
};

export const INITIAL_SAVED_SIGNATURES: SignatureConfig[] = [
  DEFAULT_SIGNATURE,
  {
    ...DEFAULT_SIGNATURE,
    id: 'sig-karim-founder',
    name: 'Karim Mansour — Founder',
    template: 'founder-script',
    fullName: 'Karim Mansour',
    jobTitle: 'Founder & CEO',
    company: 'NileFlow AI',
    department: 'Executive Office',
    email: 'karim@nileflow.ai',
    phone: '+20 100 442 8891',
    website: 'nileflow.ai',
    location: 'Cairo & Dubai',
    signOffText: 'Best always, Karim',
    avatarUrl: CURATED_AVATARS[1].url,
    avatarShape: 'rounded',
    avatarAnimation: 'float',
    logoText: 'NILEFLOW',
    accentColor: '#059669',
    ctaText: 'Watch 2-min Product Demo',
    showBanner: true,
    bannerText: 'NileFlow v3.0 is live on Product Hunt',
    bannerSubtext: 'See how teams automate outreach with interactive email cards',
    status: 'active',
    updatedAt: 'Yesterday',
    views: 6840,
    clicks: 548,
  },
  {
    ...DEFAULT_SIGNATURE,
    id: 'sig-maya-creative',
    name: 'Maya Lin — Design Lead',
    template: 'creative-card',
    fullName: 'Maya Lin',
    jobTitle: 'Creative Director',
    company: 'Prism Atelier',
    department: 'Brand Systems',
    email: 'maya@prismatelier.co',
    phone: '+44 20 7946 0821',
    website: 'prismatelier.co',
    location: 'London, UK',
    showSignOff: false,
    avatarUrl: CURATED_AVATARS[2].url,
    avatarShape: 'rounded',
    avatarAnimation: 'shimmer',
    logoText: 'PRISM',
    accentColor: '#0000FF',
    socialAnimation: 'pop',
    ctaText: 'View 2026 Showreel',
    status: 'active',
    updatedAt: '3 days ago',
    views: 3120,
    clicks: 264,
  },
  {
    ...DEFAULT_SIGNATURE,
    id: 'sig-omar-sales',
    name: 'Omar Hassan — Enterprise Sales',
    template: 'split-brand',
    fullName: 'Omar Hassan',
    jobTitle: 'Head of Partnerships',
    company: 'CloudScale',
    department: 'EMEA Revenue',
    email: 'omar@cloudscale.dev',
    phone: '+971 50 381 9920',
    website: 'cloudscale.dev',
    location: 'Dubai, UAE',
    showSignOff: false,
    avatarUrl: CURATED_AVATARS[3].url,
    avatarShape: 'circle',
    avatarAnimation: 'spin',
    logoText: 'CLOUDSCALE',
    accentColor: '#2563EB',
    socialAnimation: 'glow',
    ctaText: 'Schedule Enterprise Demo',
    status: 'draft',
    updatedAt: '5 days ago',
    views: 1940,
    clicks: 118,
  },
];

export const TESTIMONIALS = [
  {
    name: 'Sarah Jenkins',
    role: 'Head of Marketing, Vercelian',
    quoteEn:
      'Within 2 weeks of rolling out animated signatures to our 24-person sales team, our "Book a Demo" click-throughs jumped 3.2x. Prospects literally reply asking how we made our signature.',
    quoteAr:
      'خلال أسبوعين من تفعيل التوقيعات المتحركة لفريق المبيعات، زادت النقرات على زر حجز الديمو أكثر من 3 أضعاف. العملاء يردون خصيصاً ليسألوا كيف صممنا التوقيع!',
    rating: 5,
    metric: '+320% CTR',
  },
  {
    name: 'Tariq Al-Mansoor',
    role: 'Founder, Crescent Digital',
    quoteEn:
      'The AI logo shimmer and handwritten animated sign-off make every cold outreach feel warm, bespoke, and impossible to ignore. Setup took under 2 minutes.',
    quoteAr:
      'تأثير البريق على الشعار والتوقيع اليدوي المتحرك جعل كل إيميل يبدو احترافياً ولافتاً للنظر بشكل لا يُصدّق. الإعداد أخذ أقل من دقيقتين.',
    rating: 5,
    metric: '2 min setup',
  },
  {
    name: 'Daniela Ortiz',
    role: 'Operations Director, Studio K',
    quoteEn:
      'Finally a centralized dashboard where I can update our promotional banner across the whole agency in one click. Cleanest HTML rendering in Gmail and Apple Mail.',
    quoteAr:
      'أخيراً لوحة تحكم مركزية أقدر من خلالها أحدث البانر الإعلاني للوكالة كلها بضغطة واحدة، وبأعلى توافق مع Gmail و Apple Mail.',
    rating: 5,
    metric: '45 team seats',
  },
];
