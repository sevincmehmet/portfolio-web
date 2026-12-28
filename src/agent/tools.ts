import type { ViewMode } from "../context/viewContextBase.ts";
import { projectsData } from "../data/projectsData.ts";
import { sectionIds } from "./sections.ts";

// Asistanın yapabileceği her şey bu dosyada. Sunucu modele gönderdiği şemayı,
// iki taraf da doğrulamayı buradan alır; listede olmayan bir şey çalışamaz.

export const MAX_TOUR_STOPS = 4;

export const viewModes = [
  "vizyon",
  "bento",
  "zen",
] as const satisfies readonly ViewMode[];

export const projectSlugs: readonly string[] = projectsData.mas.map(
  (project) => project.slug,
);

interface OneOf<V extends string> {
  kind: "oneOf";
  values: readonly V[];
  description: string;
}

interface ListOf<V extends string> {
  kind: "listOf";
  values: readonly V[];
  min: number;
  max: number;
  description: string;
}

type Param = OneOf<string> | ListOf<string>;

interface ToolSpec {
  description: string;
  params: Record<string, Param>;
  /** Ziyaretçiyi başka yere götürür; bir cevapta yalnız bir tanesi çalışır */
  moves: boolean;
}

const oneOf = <const V extends string>(
  values: readonly V[],
  description: string,
): OneOf<V> => ({ kind: "oneOf", values, description });

const listOf = <const V extends string>(
  values: readonly V[],
  min: number,
  max: number,
  description: string,
): ListOf<V> => ({ kind: "listOf", values, min, max, description });

export const toolSpecs = {
  go_to_section: {
    description:
      "Ziyaretçiyi ana sayfadaki bir bölüme götürür. Soru o bölümün konusuysa kullan.",
    params: { section: oneOf(sectionIds, "Gidilecek bölüm") },
    moves: true,
  },
  open_project: {
    description:
      "Bir projenin detay sayfasını açar. Soru tek bir projeyle ilgiliyse kullan.",
    params: { slug: oneOf(projectSlugs, "Projenin slug'ı") },
    moves: true,
  },
  change_view: {
    description:
      "Sitenin görünümünü değiştirir. Yalnız ziyaretçi görünümü değiştirmek isterse kullan.",
    params: { view: oneOf(viewModes, "Görünüm modu") },
    moves: false,
  },
  start_tour: {
    description:
      "Bölümler arasında kısa tur başlatır. Ziyaretçi gezdirilmek ya da genel bakış isterse kullan.",
    params: {
      stops: listOf(sectionIds, 2, MAX_TOUR_STOPS, "Sırayla duraklar, tekrarsız"),
    },
    moves: true,
  },
  show_contact: {
    description:
      "E-posta, CV ve LinkedIn bağlantılarını gösterir. İletişim sorulursa ya da cevap bilgide yoksa kullan.",
    params: {},
    moves: false,
  },
} satisfies Record<string, ToolSpec>;

export type ToolName = keyof typeof toolSpecs;

type ParamValue<P> =
  P extends OneOf<infer V> ? V : P extends ListOf<infer V> ? V[] : never;

type ArgsOf<N extends ToolName> = {
  [K in keyof (typeof toolSpecs)[N]["params"]]: ParamValue<
    (typeof toolSpecs)[N]["params"][K]
  >;
};

/** Doğrulanmış eylem: istemcinin uygulamayı kabul ettiği tek biçim */
export type AgentAction = {
  [N in ToolName]: { tool: N; args: ArgsOf<N> };
}[ToolName];

export type ParsedAction =
  | { ok: true; action: AgentAction }
  | { ok: false; reason: string };

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isToolName = (value: unknown): value is ToolName =>
  typeof value === "string" && Object.hasOwn(toolSpecs, value);

const isValid = (param: Param, value: unknown): boolean => {
  const known = (item: unknown) =>
    typeof item === "string" && param.values.includes(item);
  if (param.kind === "oneOf") return known(value);
  return (
    Array.isArray(value) &&
    value.length >= param.min &&
    value.length <= param.max &&
    new Set(value).size === value.length &&
    value.every(known)
  );
};

export const parseAction = (tool: unknown, args: unknown): ParsedAction => {
  if (!isToolName(tool)) return { ok: false, reason: "Böyle bir araç yok." };

  const params: Record<string, Param> = toolSpecs[tool].params;
  const given = isRecord(args) ? args : {};
  const clean: Record<string, unknown> = {};
  for (const [name, param] of Object.entries(params)) {
    if (!isValid(param, given[name]))
      return { ok: false, reason: `"${name}" geçersiz.` };
    clean[name] = given[name];
  }
  // Her alan yukarıda kendi tanımına göre doğrulandı; TypeScript bu bağı
  // döngü üzerinden kuramadığı için dönüşüm burada, tek yerde.
  return { ok: true, action: { tool, args: clean } as AgentAction };
};

export const movesVisitor = (action: AgentAction): boolean =>
  toolSpecs[action.tool].moves;

const paramSchema = (param: Param) =>
  param.kind === "oneOf"
    ? {
        type: "string",
        enum: [...param.values],
        description: param.description,
      }
    : {
        type: "array",
        items: { type: "string", enum: [...param.values] },
        minItems: param.min,
        maxItems: param.max,
        description: param.description,
      };

/**
 * Model cevabını araç çağrısının içinde yazar; böylece cevap için ikinci bir
 * model turu gerekmez. Eylemin parçası değildir, doğrulamada düşer.
 */
export const REPLY_PARAM = "reply";
const replySchema = {
  type: "string",
  description:
    "Ziyaretçiye gösterilecek cevabın tamamı, sorunun dilinde, 1-3 kısa cümle. Soruyu cevaplar; eylemi anlatmaz.",
} as const;

export interface ToolDeclaration {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<
      string,
      ReturnType<typeof paramSchema> | typeof replySchema
    >;
    required: string[];
  };
}

/** Modele gönderilen araç listesi (JSON Schema) */
export const toolDeclarations = (): ToolDeclaration[] =>
  Object.entries<ToolSpec>(toolSpecs).map(([name, spec]) => ({
    name,
    description: spec.description,
    parameters: {
      type: "object",
      properties: {
        ...Object.fromEntries(
          Object.entries(spec.params).map(([key, param]) => [
            key,
            paramSchema(param),
          ]),
        ),
        [REPLY_PARAM]: replySchema,
      },
      required: [...Object.keys(spec.params), REPLY_PARAM],
    },
  }));
