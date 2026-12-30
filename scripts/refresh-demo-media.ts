import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const mediaRoot = process.env.MEDIA_ROOT ?? "/data/media";
const fontfile = path.join(process.cwd(), "src/fonts/NotoSans-Bold.ttf");
const palette = [
  { color: "#9a805b", label: "Forma Mebel" },
  { color: "#7a6342", label: "Кухня" },
  { color: "#5c6b4a", label: "Гардероб" },
  { color: "#3f5c4d", label: "Astana Kitchen" },
  { color: "#8b6914", label: "Шкаф" },
  { color: "#c4a574", label: "Проект" },
];

async function renderLabel(label: string): Promise<Buffer> {
  return sharp({
    text: {
      text: `<span foreground="white">${label}</span>`,
      font: "Noto Sans",
      fontfile,
      rgba: true,
      dpi: 144,
    },
  })
    .png()
    .toBuffer();
}

const files = await readdir(mediaRoot);
const bases = [...new Set(files.map((file) => file.replace(/-(320|640|960|1440|og)\.webp$/, "")).filter((base) => /^[0-9a-f-]{36}$/.test(base)))];

for (const [index, base] of bases.entries()) {
  const item = palette[index % palette.length] ?? palette[0]!;
  const label = await renderLabel(item.label);
  const image = await sharp({
    create: { width: 1200, height: 900, channels: 3, background: item.color },
  })
    .composite([{ input: label, gravity: "centre" }])
    .webp({ quality: 78 })
    .toBuffer();
  for (const width of [320, 640, 960, 1440]) {
    const output = await sharp(image).resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    await writeFile(path.join(mediaRoot, `${base}-${width}.webp`), output);
  }
}

console.log(`Refreshed ${bases.length} demo images`);
