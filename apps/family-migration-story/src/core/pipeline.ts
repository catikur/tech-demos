import { buildDossier } from "./research.ts";
import { buildStory } from "./story.ts";
import { buildTimeline } from "./timeline.ts";
import { validateTree } from "./tree.ts";
import { buildVault } from "./vault.ts";
import type { FamilyTree } from "./types.ts";

/** Kayıt → Araştırma → Rapor → Hikâye → Vault, all deterministic and offline. */
export function runPipeline(tree: FamilyTree) {
  const issues = validateTree(tree);
  const dossier = buildDossier(tree);
  const timeline = buildTimeline(tree, dossier);
  const story = buildStory(tree, dossier);
  const vault = buildVault({ tree, dossier, timeline, scenes: story.scenes });
  return { issues, dossier, timeline, story, vault };
}

export type PipelineResult = ReturnType<typeof runPipeline>;
