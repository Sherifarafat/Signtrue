export type Language = 'en' | 'ar';

export type AppView = 'landing' | 'studio' | 'dashboard' | 'auth';

export type AuthMode = 'login' | 'signup';

export type ThemeMode = 'dark' | 'light';

export type AccountType = 'solo' | 'company';

export type PlanName =
  | 'Solo Creator'
  | 'Company Starter'
  | 'Company Business'
  | 'Company Enterprise'
  | 'Free'
  | 'Pro Studio'
  | 'Team Business';

export interface UserSubscription {
  planName: PlanName;
  priceLabel: string;
  billingCycle: 'monthly' | 'yearly';
  expiresAt: string; // ISO date string
  autoRenew: boolean;
  status: 'active' | 'cancelled' | 'free';
  userSeatLimit: number; // 0 for Solo; plan-based limit for Company
}

export interface AuthUser {
  id?: string;
  firstName: string;
  lastName: string;
  username?: string;
  email: string;
  workspaceName?: string;
  role?: string;
  avatarUrl?: string;
  provider?: string;
  accountType?: AccountType;
  userSeatLimit?: number;
  subscription?: UserSubscription;
}

export type TemplateId =
  | 'showcase'
  | 'minimal-verified'
  | 'editorial-mono'
  | 'fintech-pill'
  | 'sovereign-ministry'
  | 'editorial-studio'
  | 'swiss-grotesk'
  | 'executive'
  | 'creative-card'
  | 'minimal-editorial'
  | 'split-brand'
  | 'founder-script'
  | 'agency-compact';

export type AvatarAnimation = 'none' | 'float' | 'pulse' | 'shimmer' | 'spin';

export type SocialAnimation = 'none' | 'wave' | 'pop' | 'glow' | 'slide';

export type IconColorMode = 'brand' | 'black' | 'custom';

export type CtaAnimation = 'none' | 'shimmer' | 'pulse';

export type FooterAnimation = 'none' | 'slide' | 'shimmer' | 'marquee' | 'pulse' | 'typewriter';

export type TemplateAnimation =
  | 'editorial'
  | 'cinematic'
  | 'slide-cascade'
  | 'elastic-pop'
  | 'minimal-fade'
  | 'none';

export type AvatarShape = 'circle' | 'rounded' | 'square';

export type SignatureFont = 'inter' | 'jakarta' | 'playfair' | 'cairo';

export type EmailClientMode = 'gmail' | 'apple' | 'outlook' | 'mobile';

export interface SocialLink {
  id: 'linkedin' | 'x' | 'instagram' | 'youtube' | 'github' | 'behance' | 'whatsapp';
  label: string;
  url: string;
  enabled: boolean;
}

export interface CustomLink {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  iconUrl?: string;
}

export interface SignatureConfig {
  id: string;
  name: string;
  template: TemplateId;
  // Personal & company details
  fullName: string;
  jobTitle: string;
  company: string;
  department: string;
  email: string;
  phone: string;
  website: string;
  location: string;
  showVerifiedBadge: boolean;
  // Handwritten animated sign-off
  showSignOff: boolean;
  signOffText: string;
  // Media & AI motion
  showAvatar: boolean;
  avatarUrl: string;
  avatarSize: number; // 56 to 104
  avatarShape: AvatarShape;
  avatarAnimation: AvatarAnimation;
  showLogo: boolean;
  logoText: string;
  logoUrl: string;
  logoAnimation: AvatarAnimation;
  // Social icons & custom quick links
  socialLinks: SocialLink[];
  socialIconStyle?: IconColorMode;
  socialIconColor?: string;
  customLinks: CustomLink[];
  customLinkIconStyle?: IconColorMode;
  customLinkIconColor?: string;
  socialAnimation: SocialAnimation;
  // CTA button & banner
  showCta: boolean;
  ctaText: string;
  ctaUrl: string;
  ctaAnimation: CtaAnimation;
  showBanner: boolean;
  bannerText: string;
  bannerSubtext: string;
  bannerUrl: string;
  // Styling
  accentColor: string;
  textColor: string;
  mutedColor: string;
  fontFamily: SignatureFont;
  fontSize: number; // 12 to 15
  showDivider: boolean;
  showDisclaimer: boolean;
  disclaimerText: string;
  // Customizable animated footer bar
  showFooter?: boolean;
  footerText?: string;
  footerUrl?: string;
  footerBgColor?: string;
  footerTextColor?: string;
  footerAnimation?: FooterAnimation;
  templateAnimation?: TemplateAnimation;
  animationHoldMs?: number;
  cardBgColor?: string;
  cardTextColor?: string;
  showPoweredBy?: boolean;
  // Metadata for dashboard
  status?: 'active' | 'draft';
  updatedAt?: string;
  views?: number;
  clicks?: number;
}

export type CompanyInviteStatus = 'pending' | 'invited' | 'active';

export interface CompanyUser {
  id: string;
  companyOwnerEmail: string;
  companyName: string;
  fullName: string;
  email: string;
  username: string;
  allowTemplateSelection: boolean;
  assignedTemplate: TemplateId;
  inviteToken: string;
  inviteStatus: CompanyInviteStatus;
  invitedAt?: string | null;
  joinedAt?: string | null;
  authUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyUserInput {
  fullName: string;
  email: string;
  username: string;
  allowTemplateSelection: boolean;
  assignedTemplate: TemplateId;
}

export interface MemberTemplatePolicy {
  memberId: string;
  companyOwnerEmail: string;
  companyName: string;
  fullName: string;
  email: string;
  username: string;
  allowTemplateSelection: boolean;
  assignedTemplate: TemplateId;
  isInvitedEmployee: boolean;
}
