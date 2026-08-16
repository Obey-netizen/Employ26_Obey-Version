import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createResearch, normalizeResearch, Research, ResearchInput } from "@/lib/research";
import { removeAnalysisBlock, reviseAnalysisBlock, type AnalysisBlock, type AnalysisBlockPatch, type AnalysisBlockRevisionOutcome } from "@/lib/analysis-block";

const STORE_DIR = path.join(process.cwd(), ".test-space");
const STORE_FILE = path.join(STORE_DIR, "research.json");

async function readStore(): Promise<Research[]> {
  try {
    const value = await readFile(STORE_FILE, "utf8");
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? (parsed as Array<Omit<Research, "analysisBlocks"> | Research>).map((item) => normalizeResearch(item))
      : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeStore(research: Research[]): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(STORE_FILE, `${JSON.stringify(research, null, 2)}\n`, "utf8");
}

export async function listResearch(): Promise<Research[]> {
  return (await readStore()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getResearch(id: string): Promise<Research | null> {
  return (await readStore()).find((item) => item.id === id) ?? null;
}

export async function insertResearch(input: ResearchInput): Promise<Research> {
  const research = await readStore();
  const item = createResearch(input);
  research.push(item);
  await writeStore(research);
  return item;
}

export async function updateResearch(id: string, patch: Partial<Research>): Promise<Research | null> {
  const research = await readStore();
  const index = research.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const current = research[index];
  const updated: Research = {
    ...current,
    ...patch,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
    definition: patch.definition ? { ...current.definition, ...patch.definition } : current.definition,
    versions: patch.versions ? { ...current.versions, ...patch.versions } : current.versions,
    snapshots: patch.snapshots ?? current.snapshots,
  };
  research[index] = updated;
  await writeStore(research);
  return updated;
}

export async function addSnapshot(id: string, name: string): Promise<Research | null> {
  const current = await getResearch(id);
  if (!current) return null;
  const { snapshots: _snapshots, ...frozen } = current;
  void _snapshots;
  const snapshot = {
    id: crypto.randomUUID(),
    name: name.trim() || `快照 ${current.snapshots.length + 1}`,
    createdAt: new Date().toISOString(),
    research: structuredClone(frozen),
  };
  return updateResearch(id, { snapshots: [...current.snapshots, snapshot] });
}

export async function appendAnalysisBlock(id: string, block: AnalysisBlock): Promise<Research | null> {
  const current = await getResearch(id);
  if (!current) return null;
  if (current.analysisBlocks.some((item) => item.id === block.id)) return current;
  return updateResearch(id, { analysisBlocks: [...current.analysisBlocks, structuredClone(block)] });
}

export async function reviseStoredAnalysisBlock(
  researchId: string,
  blockId: string,
  patch: AnalysisBlockPatch,
  expectedRevision: number,
): Promise<AnalysisBlockRevisionOutcome | null> {
  const research = await getResearch(researchId);
  const block = research?.analysisBlocks.find((item) => item.id === blockId);
  if (!research || !block) return null;
  const outcome = reviseAnalysisBlock(block, patch, expectedRevision);
  if (outcome.code === "revision_conflict") return outcome;
  await updateResearch(researchId, {
    analysisBlocks: research.analysisBlocks.map((item) => item.id === blockId ? outcome.block : item),
  });
  return outcome;
}

export async function removeStoredAnalysisBlock(researchId: string, blockId: string): Promise<Research | null> {
  const research = await getResearch(researchId);
  if (!research || !research.analysisBlocks.some((item) => item.id === blockId)) return null;
  return updateResearch(researchId, { analysisBlocks: removeAnalysisBlock(research.analysisBlocks, blockId) });
}
