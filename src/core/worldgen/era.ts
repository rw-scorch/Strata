export const ERAS = ['prehistoric', 'ancient', 'medieval', 'earlymodern', 'industrial', 'modern'] as const;
export type Era = (typeof ERAS)[number];

export const ERA_INFO: Record<Era, { name: string; badge: string; desc: string; ready: boolean }> = {
  prehistoric: { name: 'Prehistoric', badge: 'Hearth and thatch', desc: 'Thatched roundhouses and a longhouse around a hearth, inside a log palisade, with a stone circle and small fields outside.', ready: true },
  ancient: { name: 'Ancient', badge: 'Sandstone and column', desc: 'Courtyard houses with pools, tall insulae, a columned temple, a forum and an aqueduct, on stone-paved streets.', ready: true },
  medieval: { name: 'Medieval', badge: 'Timber and stone', desc: 'Timber cottages, a smithy, a library and farms along gravel lanes. The villages Strata has always had.', ready: true },
  earlymodern: { name: 'Early modern', badge: 'Brick and plaster', desc: 'Jettied half-timbered and brick townhouses, a market hall, a church and windmills, on cobbled streets with lantern posts.', ready: true },
  industrial: { name: 'Industrial', badge: 'Iron and smoke', desc: 'Red-brick terraces with smoking chimneys, sawtooth factories, warehouses, a school and a railway station, lit by gas lamps.', ready: true },
  modern: { name: 'Modern', badge: 'Asphalt and glass', desc: 'Concrete houses with garages, apartment blocks, a shop strip and a school on graded asphalt roads with street lights and crossings.', ready: true },
};

export function validEra(v: unknown): Era {
  return typeof v === 'string' && (ERAS as readonly string[]).includes(v) && ERA_INFO[v as Era].ready ? (v as Era) : 'medieval';
}
