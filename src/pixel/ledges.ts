/** Where falling things land in a scene, one entry per column of art. */
export type Surface = { top: number[]; /** how far past the edge something may settle: deep on open snow, none on a roof */ give: number[] };
export type Ledge = { canvas: HTMLCanvasElement; scale: number; surface: Surface };

/** Scenes on the page that ice can land on. Worked out once per size, then only looked up. */
export const ledges = new Set<Ledge>();
