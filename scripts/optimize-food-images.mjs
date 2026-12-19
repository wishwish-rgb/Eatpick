import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const menuFiles = [
  "data/menus.json",
  "data/menus.extra.json",
  "data/menus.extra2.json",
];
const menuData = await Promise.all(
  menuFiles.map(async (file) => ({
    file,
    items: JSON.parse(await readFile(file, "utf8")),
  })),
);
const imagePaths = [
  ...new Set(
    menuData.flatMap(({ items }) => items.map((menu) => menu.image)),
  ),
].filter((image) => image?.endsWith(".webp"));

let before = 0;
let after = 0;
const outputRoot = "public-light";
for (let offset = 0; offset < imagePaths.length; offset += 4) {
  await Promise.all(
    imagePaths.slice(offset, offset + 4).map(async (image) => {
      const source = path.join("public", image.slice(1));
      const target = path.join(outputRoot, image.slice(1));
      const original = await stat(source);
      before += original.size;
      await mkdir(path.dirname(target), { recursive: true });
      const output = await sharp(source)
        .rotate()
        .resize({
          width: 900,
          height: 900,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 80, effort: 5, smartSubsample: true })
        .toBuffer();
      await writeFile(target, output);
      after += output.length;
    }),
  );
}

await mkdir(outputRoot, { recursive: true });
for (const file of ["favicon.svg", "terms.html", "privacy.html"]) {
  await copyFile(path.join("public", file), path.join(outputRoot, file));
}

console.log(
  `음식 이미지 ${imagePaths.length}개 경량본 준비: ${(before / 1_048_576).toFixed(1)}MB → ${(after / 1_048_576).toFixed(1)}MB`,
);
