export type Sex = "E" | "K";

export type Confidence = "belgeli" | "olasi" | "aile" | "tahmin";

export interface LifeEvent {
  year: number;
  place: string;
}

export interface Person {
  id: string;
  given: string;
  surname: string;
  sex: Sex;
  birth: LifeEvent;
  death?: { year: number } | null;
  father?: string | null;
  mother?: string | null;
}

/** Something the family tells; becomes an "aile anlatısı" finding. */
export interface FamilyStory {
  id: string;
  personIds: string[];
  text: string;
  year?: number;
  from?: string;
  to?: string;
}

export interface FamilyTree {
  title: string;
  subject: string;
  people: Person[];
  stories: FamilyStory[];
  fictional: boolean;
}

export interface Place {
  id: string;
  name: string;
  aliases: string[];
  c: [number, number];
  then: string;
  now: string;
  summary?: string;
}

export type SourceKind = "salname" | "wikidata" | "dergipark" | "internet-archive" | "nufus" | "gazete" | "aile" | "ansiklopedi";

export interface Source {
  id: string;
  kind: SourceKind;
  title: string;
  note: string;
  mock: true;
}

export type Topic = "nufus" | "ekonomi" | "savas" | "sinir" | "goc" | "kanun" | "afet" | "ayna" | "gundelik";

export interface KnowledgeItem {
  id: string;
  place: string;
  year: number;
  date?: string;
  topic: Topic;
  text: string;
  /** Short line for a scene's fact chip. */
  chip?: string;
  confidence: Confidence;
  sources: string[];
}

export interface Finding extends KnowledgeItem {
  people: string[];
  origin: "arsiv" | "aile" | "cikarim";
}

export interface WorldEvent {
  id: string;
  date: string;
  year: number;
  text: string;
  scope: "dunya" | "turkiye";
}

export interface Move {
  id: string;
  from: string;
  to: string;
  year: number;
  people: string[];
  confidence: Confidence;
  sea: boolean;
  via: string[];
  /** Why we think the move happened, e.g. "Kerem'in çocuğu Ankara'da doğdu". */
  reason: string;
  storyId?: string;
}

export interface PresenceWindow {
  place: string;
  from: number;
  to: number;
  people: string[];
}

export interface ResearchLogEntry {
  place: string;
  query: string;
  archive: SourceKind;
  hits: number;
}

export interface Dossier {
  places: PresenceWindow[];
  moves: Move[];
  findings: Finding[];
  sources: Source[];
  log: ResearchLogEntry[];
  questions: string[];
  skipped: number;
}

export interface Branch {
  id: string;
  label: string;
  color: string;
  rootPlace: string;
}

export interface SceneRoute {
  move: string;
  from: string;
  to: string;
  sea: boolean;
  dotted: boolean;
}

export interface Scene {
  id: string;
  branch: string;
  years: string;
  title: string;
  card?: { kick: string; title: string; sub: string };
  transition?: string;
  focus: string[];
  routes: SceneRoute[];
  facts: { text: string; world?: boolean; confidence?: Confidence }[];
  say: string[];
  all?: boolean;
}

export interface VaultFile {
  path: string;
  content: string;
}
