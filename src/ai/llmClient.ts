import { getTemplateSpec } from '../data/templates';
import { getPresetById } from '../data/themes';
import type { LandingPageSpec } from '../types/spec';
import { cloneSpec, generateId } from '../utils/storage';
import type {
  AiBrandMemory,
  AiCopyResult,
  AiCopyTask,
  AiFeedbackPayload,
  AiFullSiteResult,
  AiHolisticAuditResult,
  AiServerStatus,
  AiSettingsConfig,
  AiSiteBlueprint,
  AiSuggestion,
  AutoFillResult,
} from './aiTypes';
import { buildClientSpecContext } from './contextBuilder';
import { runLocalAudit } from './localAuditor';
import { extractAutoFillLocal } from './localAutoFill';

export async function fetchAiServerStatus(): Promise<AiServerStatus> {
  try {
    const res = await fetch('/api/ai/status', { credentials: 'same-origin' });
    if (!res.ok) {
      return { configured: false, provider: 'local', model: 'specpage-local-vi-v2' };
    }
    const data = (await res.json()) as Partial<AiServerStatus>;
    return {
      configured: Boolean(data.configured),
      provider: data.provider || 'local',
      model: data.model || 'specpage-local-vi-v2',
    };
  } catch {
    return { configured: false, provider: 'local', model: 'specpage-local-vi-v2' };
  }
}

export async function fetchAiMemory(projectId: string): Promise<AiBrandMemory | null> {
  try {
    const res = await fetch(`/api/ai/memory?projectId=${encodeURIComponent(projectId)}`, {
      credentials: 'same-origin',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; memory?: AiBrandMemory };
    return data.ok && data.memory ? data.memory : null;
  } catch {
    return null;
  }
}

export async function saveAiMemory(
  projectId: string,
  memory: Partial<AiBrandMemory>
): Promise<{ ok: boolean; memory?: AiBrandMemory; error?: string }> {
  try {
    const res = await fetch('/api/ai/memory', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId,
        brandProfile: memory.brandProfile,
        learnedRules: memory.learnedRules,
        optimizationLog: memory.optimizationLog,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; memory?: AiBrandMemory; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Không thể lưu Brand Memory.' };
    }
    return { ok: true, memory: data.memory };
  } catch {
    return { ok: false, error: 'Lỗi kết nối server.' };
  }
}

export async function submitAiFeedback(
  payload: AiFeedbackPayload
): Promise<{ ok: boolean; learnedRule?: string; memory?: AiBrandMemory }> {
  try {
    const res = await fetch('/api/ai/feedback', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      ok?: boolean;
      learnedRule?: string;
      memory?: AiBrandMemory;
    };
    return {
      ok: Boolean(data.ok),
      learnedRule: data.learnedRule,
      memory: data.memory,
    };
  } catch {
    return { ok: false };
  }
}

export async function runHolisticAiAudit(params: {
  projectId: string;
  slug: string;
  spec: LandingPageSpec;
}): Promise<AiHolisticAuditResult> {
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'holistic_audit',
        projectId: params.projectId,
        slug: params.slug,
        spec: buildClientSpecContext(params.spec),
        input: 'Phân tích tổng thể website, Digital Menu và đề xuất top 5 cải thiện.',
      }),
    });
    const data = (await res.json()) as Partial<AiHolisticAuditResult> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return {
      ok: true,
      providerUsed: data.providerUsed || 'local',
      modelUsed: data.modelUsed || 'specpage-local-vi-v2',
      summary: data.summary || 'Đã hoàn tất phân tích tổng thể trang.',
      recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
      warning: data.warning,
    };
  } catch (err) {
    return {
      ok: false,
      providerUsed: 'local',
      modelUsed: 'fallback',
      summary: 'Không thể kết nối server AI Audit.',
      recommendations: [],
      warning: err instanceof Error ? err.message : 'Lỗi kết nối.',
    };
  }
}

export async function generateAiCopy(params: {
  task: AiCopyTask;
  input: string;
  brandName?: string;
  targetLanguage?: string;
  projectId?: string;
  slug?: string;
  spec?: LandingPageSpec;
}): Promise<AiCopyResult> {
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: params.task,
        input: params.input,
        projectId: params.projectId,
        slug: params.slug,
        spec: params.spec ? buildClientSpecContext(params.spec) : undefined,
        context: {
          brandName: params.brandName,
          targetLanguage: params.targetLanguage,
        },
      }),
    });
    const data = (await res.json()) as Partial<AiCopyResult> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return {
      ok: true,
      providerUsed: data.providerUsed || 'local',
      modelUsed: data.modelUsed || 'specpage-local-vi-v2',
      text: data.text || params.input,
      alternatives: Array.isArray(data.alternatives) ? data.alternatives : [],
      notes: Array.isArray(data.notes) ? data.notes : [],
      warning: data.warning,
    };
  } catch (err) {
    return {
      ok: false,
      providerUsed: 'local',
      modelUsed: 'fallback',
      text: params.input,
      warning: `Không kết nối được server AI (${err instanceof Error ? err.message : 'Lỗi mạng'}).`,
    };
  }
}

export async function runAutoFill(
  rawText: string,
  currentSpec: LandingPageSpec,
  projectId?: string,
  slug?: string
): Promise<AutoFillResult> {
  const localResult = extractAutoFillLocal(rawText, currentSpec);
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'website_copy',
        input: rawText,
        projectId,
        slug,
        spec: buildClientSpecContext(currentSpec),
        context: { brandName: currentSpec.meta.title },
      }),
    });
    if (!res.ok) return localResult;
    const data = (await res.json()) as AiCopyResult;
    if (data.providerUsed !== 'local' && data.text) {
      return {
        ...localResult,
        sourceMode: data.providerUsed,
        summary: [`Đã phân tích qua Server AI (${data.providerUsed})`, ...localResult.summary],
        warning: data.warning,
      };
    }
    return { ...localResult, warning: data.warning };
  } catch {
    return localResult;
  }
}

export async function runAudit(
  spec: LandingPageSpec,
  projectId?: string,
  slug?: string
): Promise<{ suggestions: AiSuggestion[]; warning?: string }> {
  const localSuggestions = runLocalAudit(spec);
  const hero = spec.sections.find((s) => s.type === 'hero');
  if (!hero || hero.type !== 'hero') {
    return { suggestions: localSuggestions };
  }

  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'headlines',
        input: `${hero.headline} — ${hero.subheadline}`,
        projectId,
        slug,
        spec: buildClientSpecContext(spec),
        context: { brandName: spec.meta.title },
      }),
    });
    if (!res.ok) return { suggestions: localSuggestions };
    const data = (await res.json()) as AiCopyResult;
    const altHeadline = data.alternatives?.[0];
    if (data.providerUsed !== 'local' && altHeadline && altHeadline !== hero.headline) {
      const extra: AiSuggestion = {
        id: generateId('sug-llm-hero'),
        category: 'content',
        severity: 'tip',
        sectionId: hero.id,
        sectionLabel: 'Hero Mở đầu (Gemini AI)',
        title: 'AI gợi ý tiêu đề Hero tăng tỷ lệ chuyển đổi',
        description: 'Gợi ý theo ngữ cảnh & trí nhớ thương hiệu — xem thử trước khi áp dụng.',
        beforePreview: hero.headline,
        afterPreview: altHeadline,
        status: 'pending',
        applyPatch: (current) => {
          const next = cloneSpec(current);
          const target = next.sections.find((s) => s.id === hero.id);
          if (target && target.type === 'hero') {
            target.headline = altHeadline;
          }
          return next;
        },
      };
      return { suggestions: [extra, ...localSuggestions], warning: data.warning };
    }
    return { suggestions: localSuggestions, warning: data.warning };
  } catch {
    return { suggestions: localSuggestions };
  }
}

export async function fetchAiSettings(): Promise<AiSettingsConfig | null> {
  try {
    const res = await fetch('/api/ai/settings', { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; settings?: AiSettingsConfig };
    return data.ok && data.settings ? data.settings : null;
  } catch {
    return null;
  }
}

export async function saveAiSettingsOnServer(
  patch: Partial<AiSettingsConfig> & { apiKey?: string; clearApiKey?: boolean }
): Promise<{ ok: boolean; settings?: AiSettingsConfig; error?: string }> {
  try {
    const res = await fetch('/api/ai/settings', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as { ok?: boolean; settings?: AiSettingsConfig; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Không thể lưu cấu hình AI.' };
    }
    return { ok: true, settings: data.settings };
  } catch {
    return { ok: false, error: 'Lỗi kết nối server.' };
  }
}

export async function testAiSettingsOnServer(): Promise<{
  ok: boolean;
  provider?: string;
  modelUsed?: string;
  latencyMs?: number;
  reply?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/ai/test', {
      method: 'POST',
      credentials: 'same-origin',
    });
    return (await res.json()) as {
      ok: boolean;
      provider?: string;
      modelUsed?: string;
      latencyMs?: number;
      reply?: string;
      error?: string;
    };
  } catch {
    return { ok: false, error: 'Không kết nối được server.' };
  }
}

export async function generateFullSiteWithAi(params: {
  brief: string;
  websiteType?: string;
  brandName?: string;
  projectId?: string;
  slug?: string;
}): Promise<AiFullSiteResult> {
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'generate_full_site',
        input: params.brief,
        projectId: params.projectId,
        slug: params.slug,
        context: {
          websiteType: params.websiteType,
          brandName: params.brandName,
        },
      }),
    });
    const data = (await res.json()) as Partial<AiFullSiteResult> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return {
      ok: Boolean(data.ok),
      providerUsed: data.providerUsed || 'local',
      modelUsed: data.modelUsed || 'specpage-local-vi-v2',
      text: data.text || 'Đã tạo cấu trúc website mới.',
      blueprint: data.blueprint,
      warning: data.warning,
    };
  } catch (err) {
    return {
      ok: false,
      providerUsed: 'local',
      modelUsed: 'fallback',
      text: 'Không thể tạo website bằng AI.',
      warning: err instanceof Error ? err.message : 'Lỗi kết nối.',
    };
  }
}

export function applyBlueprintToTemplateSpec(
  blueprint: AiSiteBlueprint,
  currentSpec?: LandingPageSpec
): LandingPageSpec {
  const next = getTemplateSpec(blueprint.recommendedTemplateId || currentSpec?.templateId || 'business');

  if (blueprint.recommendedPresetId) {
    next.theme = cloneSpec(getPresetById(blueprint.recommendedPresetId).theme);
  }

  if (currentSpec?.digitalMenu && !next.digitalMenu) {
    next.digitalMenu = cloneSpec(currentSpec.digitalMenu);
  }

  if (blueprint.meta?.title) next.meta.title = blueprint.meta.title;
  if (blueprint.meta?.description) next.meta.description = blueprint.meta.description;

  const shortBrand = (blueprint.meta?.title || '').split('—')[0]?.trim();

  for (const sec of next.sections) {
    if (sec.type === 'navbar' && shortBrand) {
      sec.logoText = shortBrand;
    } else if (sec.type === 'footer' && shortBrand) {
      sec.brandName = shortBrand;
      if (blueprint.meta?.description) sec.brandDescription = blueprint.meta.description;
    } else if (sec.type === 'hero' && blueprint.hero) {
      if (blueprint.hero.badge) sec.badge = blueprint.hero.badge;
      if (blueprint.hero.headline) sec.headline = blueprint.hero.headline;
      if (blueprint.hero.highlightText) sec.highlightText = blueprint.hero.highlightText;
      if (blueprint.hero.subheadline) sec.subheadline = blueprint.hero.subheadline;
      if (blueprint.hero.primaryCtaLabel) sec.primaryCtaLabel = blueprint.hero.primaryCtaLabel;
      if (blueprint.hero.secondaryCtaLabel) sec.secondaryCtaLabel = blueprint.hero.secondaryCtaLabel;
      if (Array.isArray(blueprint.hero.trustChips) && blueprint.hero.trustChips.length > 0) {
        sec.trustChips = blueprint.hero.trustChips.slice(0, 4);
      }
    } else if (sec.type === 'stats' && Array.isArray(blueprint.stats) && blueprint.stats.length > 0) {
      sec.items = blueprint.stats.slice(0, 4).map((st) => ({
        id: generateId('st'),
        value: st.value,
        label: st.label,
        note: st.note,
      }));
    } else if (sec.type === 'features' && blueprint.features) {
      if (blueprint.features.title) sec.title = blueprint.features.title;
      if (blueprint.features.subtitle) sec.subtitle = blueprint.features.subtitle;
      if (Array.isArray(blueprint.features.items) && blueprint.features.items.length > 0) {
        sec.items = blueprint.features.items.slice(0, 6).map((f) => ({
          id: generateId('ft'),
          icon: f.icon || 'sparkles',
          title: f.title,
          description: f.description,
        }));
      }
    } else if (sec.type === 'process' && blueprint.process) {
      if (blueprint.process.title) sec.title = blueprint.process.title;
      if (blueprint.process.subtitle) sec.subtitle = blueprint.process.subtitle;
      if (Array.isArray(blueprint.process.items) && blueprint.process.items.length > 0) {
        sec.items = blueprint.process.items.slice(0, 6).map((p, idx) => ({
          id: generateId('pr'),
          stepNumber: p.stepNumber || String(idx + 1).padStart(2, '0'),
          title: p.title,
          description: p.description,
          duration: p.duration,
          icon: 'sparkles',
        }));
      }
    } else if (sec.type === 'products' && blueprint.products) {
      if (blueprint.products.title) sec.title = blueprint.products.title;
      if (blueprint.products.subtitle) sec.subtitle = blueprint.products.subtitle;
      if (Array.isArray(blueprint.products.items) && blueprint.products.items.length > 0) {
        sec.items = blueprint.products.items.slice(0, 6).map((item, idx) => {
          const existingImg = sec.items[idx]?.imageUrl || sec.items[0]?.imageUrl || '';
          return {
            id: generateId('prd'),
            name: item.name,
            badge: item.badge,
            price: item.price || 'Liên hệ',
            description: item.description || '',
            imageUrl: existingImg,
            features: ['Chất lượng cam kết', 'Tư vấn & hỗ trợ 1-1'],
            ctaLabel: 'Đặt mua / Tư vấn',
          };
        });
      }
    } else if (sec.type === 'pricing' && blueprint.pricing) {
      if (blueprint.pricing.title) sec.title = blueprint.pricing.title;
      if (blueprint.pricing.subtitle) sec.subtitle = blueprint.pricing.subtitle;
      if (Array.isArray(blueprint.pricing.tiers) && blueprint.pricing.tiers.length > 0) {
        sec.tiers = blueprint.pricing.tiers.slice(0, 4).map((t) => ({
          id: generateId('tier'),
          name: t.name,
          price: t.price,
          period: t.period || '/ gói',
          description: t.description || '',
          features: Array.isArray(t.features) && t.features.length > 0 ? t.features : ['Tư vấn trọn gói'],
          highlighted: Boolean(t.highlighted),
          ctaLabel: 'Chọn gói này',
        }));
      }
    } else if (sec.type === 'faq' && Array.isArray(blueprint.faq) && blueprint.faq.length > 0) {
      sec.items = blueprint.faq.slice(0, 6).map((q) => ({
        id: generateId('faq'),
        question: q.question,
        answer: q.answer,
      }));
    } else if (sec.type === 'contact' && blueprint.contact) {
      if (blueprint.contact.title) sec.title = blueprint.contact.title;
      if (blueprint.contact.subtitle) sec.subtitle = blueprint.contact.subtitle;
      if (blueprint.contact.phone) sec.phone = blueprint.contact.phone;
      if (blueprint.contact.email) sec.email = blueprint.contact.email;
      if (blueprint.contact.address) sec.address = blueprint.contact.address;
    }
  }

  return next;
}
