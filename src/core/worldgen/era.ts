export const ERAS = ['prehistoric', 'ancient', 'medieval', 'earlymodern', 'industrial', 'modern'] as const;
export type Era = (typeof ERAS)[number];

export const ERA_INFO: Record<Era, { name: string; badge: string; desc: string; ready: boolean }> = {
  prehistoric: { name: 'Prehistoric', badge: 'Hearth and thatch', desc: 'Roundhouses of wattle, daub and thatch inside a palisade.', ready: false },
  ancient: { name: 'Ancient', badge: 'Sandstone and column', desc: 'Courtyard houses, a columned temple and paved roads.', ready: false },
  medieval: { name: 'Medieval', badge: 'Timber and stone', desc: 'Timber cottages, a smithy, a library and farms along gravel lanes. The villages Strata has always had.', ready: true },
  earlymodern: { name: 'Early modern', badge: 'Brick and plaster', desc: 'Half-timbered townhouses, a windmill and cobbled streets.', ready: false },
  industrial: { name: 'Industrial', badge: 'Iron and smoke', desc: 'Red-brick terraces, a factory and a station.', ready: false },
  modern: { name: 'Modern', badge: 'Asphalt and glass', desc: 'Concrete houses with garages, apartment blocks, a shop strip and a school on graded asphalt roads with street lights and crossings.', ready: true },
};

export function validEra(v: unknown): Era {
  return typeof v === 'string' && (ERAS as readonly string[]).includes(v) && ERA_INFO[v as Era].ready ? (v as Era) : 'medieval';
}
