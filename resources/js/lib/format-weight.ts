/** 640 -> "640 kg", 1240 -> "1.24 t": the unit a person would say out loud. */
export function formatWeight(kg: number): string {
    return kg >= 1000 ? `${Number((kg / 1000).toFixed(2))} t` : `${kg} kg`;
}
