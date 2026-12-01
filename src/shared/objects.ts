// Rules for objects shared by the preview and the export.

/**
 * How big a pixelated blur box's squares are, in pixels of a frame `width` wide: grows with the box's strength
 * (2–40) and with the frame, so a 1080p and a 4K export look the same. Never smaller than 4 pixels.
 */
export const pixelSize = (strength: number, width: number): number => Math.max(4, Math.round((strength * width) / 960));
