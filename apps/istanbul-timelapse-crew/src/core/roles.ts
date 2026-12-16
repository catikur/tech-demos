export type Role = "producer" | "storyboard" | "builder" | "render" | "qa";

export const ROLES: readonly Role[] = ["producer", "storyboard", "builder", "render", "qa"];

export type ModelId = "fable-5.2" | "opus-5.5" | "gemini-neon";

export type ModelPricing = {
  id: ModelId;
  label: string;
  inputPerMTok: number;
  outputPerMTok: number;
};

/** Mock list prices (USD per 1M tokens). Not real vendor pricing. */
export const MODELS: Record<ModelId, ModelPricing> = {
  "fable-5.2": { id: "fable-5.2", label: "Fable 5.2", inputPerMTok: 15, outputPerMTok: 75 },
  "opus-5.5": { id: "opus-5.5", label: "Opus 5.5", inputPerMTok: 5, outputPerMTok: 25 },
  "gemini-neon": { id: "gemini-neon", label: "Gemini Neon", inputPerMTok: 1.25, outputPerMTok: 10 },
};

/** Mock GPU price for render workers, USD per simulated render minute. */
export const GPU_PER_MINUTE = 0.035;

export type RoleInfo = {
  role: Role;
  model: ModelId;
  title: string;
  short: string;
  prefix: string;
  color: string;
};

export const ROLE_INFO: Record<Role, RoleInfo> = {
  producer: { role: "producer", model: "fable-5.2", title: "Yapımcı", short: "YAP", prefix: "yapimci", color: "#f5b942" },
  storyboard: { role: "storyboard", model: "fable-5.2", title: "Storyboard", short: "STB", prefix: "storyboard", color: "#e9795d" },
  builder: { role: "builder", model: "opus-5.5", title: "Şehir İnşacısı", short: "İNŞ", prefix: "insaci", color: "#5fb3a1" },
  render: { role: "render", model: "gemini-neon", title: "Render İşçisi", short: "RND", prefix: "render", color: "#6c8cff" },
  qa: { role: "qa", model: "opus-5.5", title: "QA Denetçisi", short: "QA", prefix: "qa", color: "#c77dff" },
};

export type CrewPresetId = "mini" | "standart" | "perplexity";

export type CrewPreset = {
  id: CrewPresetId;
  label: string;
  counts: Record<Role, number>;
};

export const CREW_PRESETS: Record<CrewPresetId, CrewPreset> = {
  mini: { id: "mini", label: "Mini ekip (1·1·2·4·3)", counts: { producer: 1, storyboard: 1, builder: 2, render: 4, qa: 3 } },
  standart: { id: "standart", label: "Standart (1·1·4·12·8)", counts: { producer: 1, storyboard: 1, builder: 4, render: 12, qa: 8 } },
  perplexity: {
    id: "perplexity",
    label: "Perplexity ölçeği (1·1·8·36·32)",
    counts: { producer: 1, storyboard: 1, builder: 8, render: 36, qa: 32 },
  },
};

export type Agent = {
  id: string;
  role: Role;
  model: ModelId;
  label: string;
  index: number;
};

export function hireCrew(preset: CrewPreset): Agent[] {
  const agents: Agent[] = [];
  for (const role of ROLES) {
    const info = ROLE_INFO[role];
    for (let i = 0; i < preset.counts[role]; i++) {
      const n = String(i + 1).padStart(2, "0");
      agents.push({ id: `${info.prefix}-${n}`, role, model: info.model, label: `${info.title} ${n}`, index: i });
    }
  }
  return agents;
}
