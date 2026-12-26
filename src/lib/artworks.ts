import metadata from '../data/artworks.json';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type Language = 'ro' | 'en';
export interface Translation { ro: string; en: string }
export type ArtworkDimensions = { height: number; width: number; unit: 'cm' } | { diameter: number; unit: 'cm' };
export interface ArtworkMetadata {
  file: string;
  slug?: string;
  description?: Translation;
  title?: Translation;
  technique?: Translation;
  collection?: Translation;
  dimensions?: ArtworkDimensions;
}
export interface Artwork {
  slug: string;
  url: string;
  description?: string;
  image: string;
  preview: { width: number; height: number; src: string; srcset: string };
  title: string;
  technique: string;
  collection: string;
  dimensions?: ArtworkDimensions;
}
const entries: ArtworkMetadata[] = metadata.map(item => {
  if (item.dimensions && item.dimensions.unit !== 'cm') throw new Error(`Unsupported dimensions unit: ${item.file}`);
  return { ...item, dimensions: item.dimensions ? { ...item.dimensions, unit: 'cm' as const } : undefined };
});
const imageStem = (file: string): string => file.replace(/\.(jpe?g|png|webp|avif)$/i, '');
const byFile = new Map<string, number>();
const byStem = new Map<string, number>();
entries.forEach(({ file }, index) => {
  const stem = imageStem(file);
  if (!byFile.has(file)) byFile.set(file, index);
  if (!byStem.has(stem)) byStem.set(stem, index);
});

export function paintingPreview(file: string) {
  const images: typeof __PAINTING_IMAGES__ = import.meta.env.DEV
    ? JSON.parse(readFileSync(resolve(process.cwd(), 'public/generated/paintings/manifest.json'), 'utf8'))
    : __PAINTING_IMAGES__;
  return images[file];
}

function paintingFiles(): string[] {
  return import.meta.env.DEV
    ? readdirSync(resolve(process.cwd(), 'public/paintings'))
    : __PAINTING_FILES__;
}

/** Resolve a painting by its filename, with or without an image extension. */
export function paintingImage(name: string): string | undefined {
  const files = paintingFiles();
  const file = files.find(file => file === name)
    || files.find(file => /\.(jpe?g|png|webp|avif)$/i.test(file) && imageStem(file) === imageStem(name));
  return file ? `/paintings/${encodeURIComponent(file)}` : undefined;
}

export function getArtworks(lang: Language): Artwork[] {
  return [...paintingFiles()]
    .filter(file => /\.(jpe?g|png|webp|avif)$/i.test(file))
    .filter(file => !/^animated-paint\./i.test(file))
    .map(file => ({ file, order: byFile.get(file) ?? byStem.get(imageStem(file)) ?? entries.length }))
    .sort((a, b) => a.order - b.order || a.file.localeCompare(b.file))
    .map(({ file, order }) => {
      const item = entries[order];
      const slug = item?.slug || file.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return {
        slug,
        url: artworkUrl(slug, lang),
        description: item?.description?.[lang]?.trim().replace(/^[.\s…]+$/, '') || undefined,
        image: `/paintings/${encodeURIComponent(file)}`,
        preview: paintingPreview(file),
        title: item?.title?.[lang] || file.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
        technique: item?.technique?.[lang] || (lang === 'ro' ? 'Tehnică nespecificată' : 'Unspecified technique'),
        collection: item?.collection?.[lang] || (lang === 'ro' ? 'Atelier' : 'Studio'),
        dimensions: item?.dimensions,
      };
    });
}

export function artworkUrl(slug: string, lang: Language): string {
  return lang === 'ro' ? `/lucrari/${slug}/` : `/en/artworks/${slug}/`;
}
