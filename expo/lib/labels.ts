import type { PlannedShift, ShiftTemplate } from "./plan";

/** A shift's label: the name the person gave it, or the language pack's name for its kind. */
export function templateLabel(template: Pick<ShiftTemplate, "name" | "kind">, kinds: Record<string, string>): string {
  return template.name ?? kinds[template.kind] ?? "";
}

/** The label of the saved shift a planned shift came from. */
export function shiftLabel(shift: Pick<PlannedShift, "templateId" | "kind">, templates: readonly ShiftTemplate[], kinds: Record<string, string>): string {
  const template = templates.find((x) => x.id === shift.templateId);
  return template ? templateLabel(template, kinds) : (kinds[shift.kind] ?? "");
}
