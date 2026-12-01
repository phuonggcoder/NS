import type {
  AboutSection,
  ContactSection,
  FaqSection,
  HeroSection,
  LandingPageSpec,
  ProductsSection,
  SiteMeta,
  StatsSection,
} from '../types/spec';

export type AiProviderMode = 'local' | 'gemini' | 'openai' | 'ollama';

export type AiCopyTask =
  | 'holistic_audit'
  | 'generate_full_site'
  | 'website_copy'
  | 'product_desc'
  | 'menu_item_desc'
  | 'headlines'
  | 'ad_copy'
  | 'normalize'
  | 'translate'
  | 'spellcheck'
  | 'seo_suggestions';

export interface AiServerStatus {
  configured: boolean;
  provider: AiProviderMode;
  model: string;
}

export interface AiSettingsConfig {
  enabled: boolean;
  provider: 'gemini' | 'openai' | 'ollama' | 'env';
  model: string;
  baseUrl: string;
  apiKeyMasked?: string;
  hasApiKey?: boolean;
  envConfigured?: boolean;
  envProvider?: string;
  envModel?: string;
}

export interface AiSiteBlueprint {
  recommendedTemplateId: string;
  recommendedPresetId?: string;
  brandProfile?: Partial<BrandProfile>;
  meta?: {
    title?: string;
    description?: string;
  };
  hero?: {
    badge?: string;
    headline?: string;
    highlightText?: string;
    subheadline?: string;
    primaryCtaLabel?: string;
    secondaryCtaLabel?: string;
    trustChips?: string[];
  };
  stats?: Array<{ value: string; label: string; note?: string }>;
  features?: {
    title?: string;
    subtitle?: string;
    items?: Array<{ icon?: string; title: string; description: string }>;
  };
  process?: {
    title?: string;
    subtitle?: string;
    items?: Array<{ stepNumber?: string; title: string; description: string; duration?: string }>;
  };
  products?: {
    title?: string;
    subtitle?: string;
    items?: Array<{ name: string; price?: string; badge?: string; description?: string }>;
  };
  pricing?: {
    title?: string;
    subtitle?: string;
    tiers?: Array<{
      name: string;
      price: string;
      period?: string;
      description?: string;
      features?: string[];
      highlighted?: boolean;
    }>;
  };
  faq?: Array<{ question: string; answer: string }>;
  contact?: {
    title?: string;
    subtitle?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
}

export interface AiFullSiteResult {
  ok: boolean;
  providerUsed: AiProviderMode;
  modelUsed: string;
  text: string;
  blueprint?: AiSiteBlueprint;
  warning?: string;
}

export interface BrandProfile {
  industry: string;
  tone: string;
  audience: string;
  usp: string;
  forbiddenWords: string[];
}

export interface OptimizationLogEntry {
  date: string;
  topic: string;
  status: 'accepted' | 'edited' | 'rejected';
  note: string;
}

export interface AiBrandMemory {
  brandProfile: BrandProfile;
  learnedRules: string[];
  optimizationLog: OptimizationLogEntry[];
  updatedAt: string;
}

export interface AiHolisticRecommendation {
  id: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  title: string;
  reason: string;
  targetSectionType: string;
  targetField: string;
  currentValue: string;
  suggestedValue: string;
}

export interface AiHolisticAuditResult {
  ok: boolean;
  providerUsed: AiProviderMode;
  modelUsed: string;
  summary: string;
  recommendations: AiHolisticRecommendation[];
  warning?: string;
}

export interface AiFeedbackPayload {
  projectId: string;
  taskType: string;
  topic?: string;
  aiOutput: string;
  userFinalOutput?: string;
  action: 'accepted' | 'edited' | 'rejected';
  note?: string;
}

export interface AiCopyResult {
  ok: boolean;
  providerUsed: AiProviderMode;
  modelUsed: string;
  text: string;
  alternatives?: string[];
  notes?: string[];
  warning?: string;
}

export type AutoFillBlockKey =
  | 'meta'
  | 'theme'
  | 'hero'
  | 'stats'
  | 'about'
  | 'products'
  | 'faq'
  | 'contact';

export interface AutoFillResult {
  sourceMode: AiProviderMode;
  summary: string[];
  recommendedPresetId?: string;
  meta?: Partial<SiteMeta>;
  brandName?: string;
  hero?: Partial<HeroSection>;
  stats?: StatsSection['items'];
  about?: Partial<AboutSection>;
  products?: ProductsSection['items'];
  faq?: FaqSection['items'];
  contact?: Partial<ContactSection>;
  warning?: string;
}

export type SuggestionCategory = 'spelling' | 'contrast' | 'layout' | 'content' | 'seo';
export type SuggestionSeverity = 'error' | 'warning' | 'tip';
export type SuggestionStatus = 'pending' | 'accepted' | 'rejected';

export interface AiSuggestion {
  id: string;
  category: SuggestionCategory;
  severity: SuggestionSeverity;
  sectionId?: string;
  sectionLabel: string;
  title: string;
  description: string;
  beforePreview?: string;
  afterPreview?: string;
  status: SuggestionStatus;
  applyPatch: (spec: LandingPageSpec) => LandingPageSpec;
}
