type LoaderProps = { src: string; width: number };

export default function mebelcalcImageLoader({ src, width }: LoaderProps): string {
  if (!src.startsWith("/media/")) return src;
  const variant = width <= 320 ? 320 : width <= 640 ? 640 : width <= 960 ? 960 : 1440;
  return `${src}?w=${variant}`;
}
