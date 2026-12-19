import { existsSync } from "node:fs";
import { readFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const menus = [
  ...JSON.parse(await readFile(resolve(root, "data/menus.json"), "utf8")),
  ...JSON.parse(await readFile(resolve(root, "data/menus.extra.json"), "utf8")),
  ...JSON.parse(
    await readFile(resolve(root, "data/menus.extra2.json"), "utf8"),
  ),
];

const palettes = {
  한식: ["#d5523e", "#f2a65a", "#527c58", "#ffe1a0"],
  중식: ["#dd5c35", "#f0ad48", "#637d45", "#ffe2a0"],
  일식: ["#d9684b", "#f2be67", "#568879", "#f9e8c8"],
  양식: ["#c95346", "#e4a653", "#5b8856", "#f4d7a4"],
  분식: ["#d94c32", "#f1ac49", "#4d8455", "#ffe09a"],
  패스트푸드: ["#c94336", "#e6a344", "#5d8d53", "#ffe1a5"],
  디저트: ["#cf6684", "#f4b4a5", "#8b6386", "#fff0d8"],
  편의점: ["#d66a47", "#eab85e", "#5b9070", "#fae8c8"],
  동남아: ["#d45a36", "#ebb34f", "#4e8c5f", "#f7e5a7"],
  "인도·커리": ["#c95634", "#e89c36", "#638453", "#ffe0a0"],
  멕시칸: ["#cf5639", "#edb540", "#4c8955", "#f8df97"],
  해산물: ["#cf6549", "#efb45e", "#4f8790", "#f8e5bf"],
  "샐러드·건강식": ["#c66b47", "#e9bd64", "#4b8a62", "#f6eac7"],
  브런치: ["#cf704d", "#eab65b", "#5c8c57", "#f7e2be"],
  "중동·아랍": ["#c65f3c", "#e4b657", "#64865d", "#f7e8c9"],
  "유럽·지중해": ["#c95642", "#e6b45f", "#588267", "#f4e4c7"],
  "베이커리·빵": ["#c78653", "#edc878", "#758761", "#fae9cb"],
};

function hash(value) {
  let result = 0;
  for (const character of value)
    result = (result * 31 + character.charCodeAt(0)) >>> 0;
  return result;
}

function scene(menu, seed, colors) {
  const [red, gold, green, cream] = colors;
  const rotate = (seed % 28) - 14;
  const dots = Array.from({ length: 9 }, (_, index) => {
    const x = 208 + (((seed >> (index % 12)) + index * 47) % 150);
    const y = 158 + (((seed >> ((index + 4) % 12)) + index * 31) % 104);
    const fill = [red, gold, green, cream][(seed + index) % 4];
    const radius = 5 + ((seed + index * 7) % 9);
    return `<ellipse cx="${x}" cy="${y}" rx="${radius + 2}" ry="${Math.max(4, radius * 0.68)}" fill="${fill}" opacity=".9" transform="rotate(${((index * 17 + rotate) % 35) - 17} ${x} ${y})"/>`;
  }).join("");
  const leaf = (x, y, angle, scale = 1) =>
    `<path d="M ${x} ${y} C ${x + 24 * scale} ${y - 34 * scale} ${x + 59 * scale} ${y - 25 * scale} ${x + 52 * scale} ${y + 2 * scale} C ${x + 45 * scale} ${y + 27 * scale} ${x + 14 * scale} ${y + 23 * scale} ${x} ${y}Z" fill="${green}" transform="rotate(${angle} ${x + 25 * scale} ${y})"/><path d="M ${x + 4 * scale} ${y} Q ${x + 26 * scale} ${y - 3 * scale} ${x + 48 * scale} ${y - 10 * scale}" fill="none" stroke="#f6efcf" stroke-width="2" opacity=".72"/>`;

  if (
    menu.visual === "soup" ||
    menu.visual === "bowl" ||
    menu.visual === "bento"
  ) {
    if (menu.visual === "bento") {
      return `<g transform="rotate(${rotate / 2} 280 210)"><rect x="146" y="120" width="268" height="190" rx="35" fill="#e9d9bd"/><rect x="159" y="133" width="242" height="164" rx="26" fill="#fff8eb"/><path d="M280 136v158M161 217h116" stroke="#e2d2b6" stroke-width="8"/>${dots}${leaf(181, 173, -25, 0.65)}${leaf(320, 256, 14, 0.7)}</g>`;
    }
    const liquid = menu.visual === "soup";
    return `<ellipse cx="280" cy="214" rx="151" ry="111" fill="#e8dfd0"/><ellipse cx="280" cy="202" rx="146" ry="104" fill="#fffaf1"/><path d="M136 201 Q146 294 280 305 Q414 294 424 201 Q408 268 280 274 Q152 268 136 201Z" fill="#dfd3c1"/><ellipse cx="280" cy="199" rx="124" ry="78" fill="${liquid ? red : cream}" opacity="${liquid ? ".86" : ".95"}"/>${dots}${leaf(205, 201, -21, 0.62)}${leaf(340, 221, 26, 0.55)}<circle cx="270" cy="180" r="12" fill="#fff4dc" opacity=".75"/>`;
  }

  if (menu.visual === "noodles" || menu.visual === "pasta") {
    const paths = Array.from({ length: 7 }, (_, index) => {
      const offset = index * 11;
      const stroke = menu.visual === "pasta" ? gold : cream;
      return `<path d="M ${197 + offset} ${170 + index * 4} C ${172 + offset} ${214 - index * 5} ${242 + offset} ${258 + index * 3} ${220 + offset} ${232 - index * 2} S ${311 + offset} ${175 + index * 2} ${288 + offset} ${218 + index * 2} S ${352 + offset} ${245 - index * 3} ${334 + offset} ${195 + index * 5}" fill="none" stroke="${stroke}" stroke-width="${6 + (index % 3)}" stroke-linecap="round" opacity=".92"/>`;
    }).join("");
    return `<ellipse cx="280" cy="218" rx="158" ry="103" fill="#e8dfd0"/><ellipse cx="280" cy="207" rx="150" ry="96" fill="#fffaf1"/><ellipse cx="280" cy="201" rx="119" ry="69" fill="${menu.visual === "pasta" ? "#e8ddb9" : red}" opacity=".74"/>${paths}${dots}${leaf(218, 203, -15, 0.55)}${leaf(339, 214, 20, 0.5)}`;
  }

  if (menu.visual === "grill") {
    const pieces = Array.from({ length: 5 }, (_, index) => {
      const x = 196 + (index % 3) * 57;
      const y = 172 + Math.floor(index / 3) * 48;
      return `<g transform="rotate(${index * 13 - 20} ${x + 24} ${y + 18})"><rect x="${x}" y="${y}" width="52" height="37" rx="15" fill="${index % 2 ? red : "#ad6546"}"/><path d="M${x + 10} ${y + 5}l26 26M${x + 25} ${y + 3}l21 21" stroke="#f3c187" stroke-width="4" opacity=".72"/></g>`;
    }).join("");
    return `<ellipse cx="280" cy="220" rx="155" ry="101" fill="#e8dfd0"/><ellipse cx="280" cy="210" rx="146" ry="93" fill="#fffaf1"/>${pieces}${dots}${leaf(185, 244, -34, 0.65)}${leaf(360, 174, 20, 0.55)}`;
  }

  if (menu.visual === "roll") {
    const rolls = Array.from({ length: 5 }, (_, index) => {
      const x = 188 + index * 39;
      const y = 181 + (index % 2) * 31;
      return `<g transform="rotate(-26 ${x + 18} ${y + 18})"><rect x="${x}" y="${y}" width="38" height="72" rx="13" fill="#335d48"/><ellipse cx="${x + 19}" cy="${y + 11}" rx="16" ry="10" fill="#f1dfb2"/><circle cx="${x + 19}" cy="${y + 12}" r="6" fill="${index % 2 ? red : gold}"/></g>`;
    }).join("");
    return `<ellipse cx="280" cy="216" rx="158" ry="99" fill="#e8dfd0"/><ellipse cx="280" cy="207" rx="150" ry="90" fill="#fffaf1"/>${rolls}${leaf(190, 253, -28, 0.54)}${leaf(365, 164, 25, 0.5)}`;
  }

  if (menu.visual === "dessert") {
    return `<ellipse cx="280" cy="258" rx="143" ry="63" fill="#e8dfd0"/><ellipse cx="280" cy="248" rx="138" ry="58" fill="#fffaf1"/><path d="M203 226 L218 151 Q280 130 342 151 L357 226Z" fill="${cream}"/><path d="M212 214h137l5 20H208Z" fill="${red}"/><path d="M218 163q62 19 124 0" fill="none" stroke="#fff8e7" stroke-width="16" stroke-linecap="round"/>${dots}<circle cx="250" cy="146" r="12" fill="${red}"/><circle cx="288" cy="139" r="12" fill="${red}"/><circle cx="321" cy="149" r="10" fill="${red}"/>`;
  }

  if (menu.visual === "sandwich") {
    return `<ellipse cx="280" cy="248" rx="154" ry="66" fill="#e8dfd0"/><ellipse cx="280" cy="239" rx="148" ry="59" fill="#fffaf1"/><path d="M176 220 L275 135 L374 220Z" fill="#efc978"/><path d="M191 216 L276 150 L359 216Z" fill="${cream}"/><path d="M196 212 Q275 189 356 212 L348 227 Q276 208 203 229Z" fill="${green}"/><path d="M204 228 Q280 206 350 229 L339 246 Q276 228 214 247Z" fill="${red}"/><path d="M214 246 Q282 229 340 248 L330 266 Q275 248 223 268Z" fill="#e3a74b"/><path d="M219 265 L275 217 L333 265Z" fill="#f2d799"/>${dots}`;
  }

  if (menu.visual === "burger") {
    return `<ellipse cx="280" cy="256" rx="151" ry="63" fill="#e8dfd0"/><ellipse cx="280" cy="247" rx="145" ry="57" fill="#fffaf1"/><path d="M178 207 C183 151 223 129 280 129 C337 129 377 151 382 207Z" fill="#d99a4e"/><path d="M180 207 Q280 222 380 207 L369 226 Q280 241 191 226Z" fill="${green}"/><path d="M190 226 Q280 210 370 226 L359 244 Q280 232 201 244Z" fill="${red}"/><path d="M199 244 Q280 257 361 244 L349 263 Q280 277 211 263Z" fill="#8c4c37"/><path d="M211 263 Q280 279 349 263 Q343 297 280 299 Q217 297 211 263Z" fill="#eab65c"/>${dots}<circle cx="230" cy="162" r="4" fill="#fff1cb"/><circle cx="276" cy="150" r="4" fill="#fff1cb"/><circle cx="324" cy="164" r="4" fill="#fff1cb"/>`;
  }

  if (menu.visual === "pizza") {
    const toppings = Array.from({ length: 7 }, (_, index) => {
      const angle = ((index * 51 + (seed % 32)) * Math.PI) / 180;
      const x = 280 + Math.cos(angle) * (28 + (index % 3) * 26);
      const y = 206 + Math.sin(angle) * (19 + (index % 3) * 17);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${7 + (index % 3)}" fill="${index % 2 ? red : gold}"/><circle cx="${(x + 10).toFixed(1)}" cy="${(y - 7).toFixed(1)}" r="4" fill="${green}"/>`;
    }).join("");
    return `<ellipse cx="280" cy="228" rx="155" ry="103" fill="#e8dfd0"/><ellipse cx="280" cy="217" rx="147" ry="95" fill="#fffaf1"/><circle cx="280" cy="207" r="79" fill="#dfa457"/><circle cx="280" cy="207" r="67" fill="#f4dc9a"/><circle cx="280" cy="207" r="53" fill="${red}" opacity=".74"/>${toppings}<path d="M280 128v158M212 166l136 82M348 166l-136 82" stroke="#fff2cd" stroke-width="3" opacity=".8"/>`;
  }

  if (menu.visual === "greens") {
    const leaves = Array.from({ length: 8 }, (_, index) => {
      const x = 205 + (((seed >> (index % 10)) + index * 19) % 140);
      const y = 165 + (((seed >> ((index + 3) % 10)) + index * 23) % 82);
      return leaf(
        x,
        y,
        ((index * 37 + rotate) % 65) - 32,
        0.55 + (index % 3) * 0.1,
      );
    }).join("");
    return `<ellipse cx="280" cy="220" rx="159" ry="104" fill="#e8dfd0"/><ellipse cx="280" cy="210" rx="151" ry="95" fill="#fffaf1"/>${leaves}${dots}<circle cx="267" cy="205" r="12" fill="${red}"/><circle cx="320" cy="232" r="11" fill="${gold}"/>`;
  }

  if (menu.visual === "tteokbokki") {
    const cakes = Array.from({ length: 8 }, (_, index) => {
      const x = 198 + (index % 4) * 41;
      const y = 174 + Math.floor(index / 4) * 39;
      return `<g transform="rotate(${((index * 13 + rotate) % 24) - 12} ${x + 19} ${y + 12})"><rect x="${x}" y="${y}" width="39" height="24" rx="12" fill="${index % 3 ? cream : "#f6d897"}"/><path d="M${x + 8} ${y + 5}q13 8 23 0" stroke="#fff" stroke-width="3" opacity=".55"/></g>`;
    }).join("");
    return `<ellipse cx="280" cy="220" rx="155" ry="105" fill="#e8dfd0"/><ellipse cx="280" cy="207" rx="150" ry="96" fill="#fffaf1"/><path d="M142 202 Q280 275 418 202 Q404 287 280 299 Q156 287 142 202Z" fill="#d9b994"/><ellipse cx="280" cy="201" rx="129" ry="73" fill="${red}"/>${cakes}<path d="M227 177h29m63 45h25M247 238h31" stroke="#f3d88c" stroke-width="5" stroke-linecap="round"/>`;
  }

  if (menu.visual === "sushi") {
    const nigiri = Array.from({ length: 4 }, (_, index) => {
      const x = 192 + index * 49;
      const y = 179 + (index % 2) * 34;
      return `<g transform="rotate(${index * 17 - 22} ${x + 22} ${y + 15})"><ellipse cx="${x + 21}" cy="${y + 21}" rx="24" ry="16" fill="#fff9e8"/><path d="M${x - 2} ${y + 17} Q${x + 18} ${y - 4} ${x + 45} ${y + 11} Q${x + 43} ${y + 28} ${x + 5} ${y + 31}Z" fill="${index % 2 ? red : "#e28d6b"}"/><path d="M${x + 8} ${y + 13}q13 5 25 0" stroke="#f8c5a4" stroke-width="3" fill="none"/></g>`;
    }).join("");
    return `<ellipse cx="280" cy="220" rx="158" ry="101" fill="#e8dfd0"/><ellipse cx="280" cy="210" rx="150" ry="92" fill="#fffaf1"/>${nigiri}${leaf(187, 250, -25, 0.55)}<circle cx="355" cy="172" r="17" fill="#547d50"/><circle cx="355" cy="172" r="9" fill="#f4d994"/>`;
  }

  if (menu.visual === "seafood") {
    const shrimp = Array.from({ length: 3 }, (_, index) => {
      const x = 222 + index * 48;
      const y = 183 + (index % 2) * 29;
      return `<g transform="rotate(${index * 31 - 28} ${x} ${y})"><path d="M${x - 20} ${y + 2} Q${x - 3} ${y - 24} ${x + 22} ${y - 7} Q${x + 35} ${y + 4} ${x + 13} ${y + 19} Q${x - 5} ${y + 26} ${x - 20} ${y + 2}Z" fill="${red}" stroke="#f6be88" stroke-width="5"/><path d="M${x - 9} ${y - 11}q13 10 4 25M${x + 3} ${y - 14}q13 10 4 25" stroke="#ffd7a8" stroke-width="3" fill="none"/></g>`;
    }).join("");
    return `<ellipse cx="280" cy="218" rx="158" ry="102" fill="#e8dfd0"/><ellipse cx="280" cy="208" rx="150" ry="93" fill="#fffaf1"/>${shrimp}${dots}${leaf(190, 238, -22, 0.56)}${leaf(354, 177, 23, 0.5)}`;
  }

  // Flatbreads and fritters use a crisp golden base with varied toppings.
  return `<ellipse cx="280" cy="220" rx="157" ry="103" fill="#e8dfd0"/><ellipse cx="280" cy="210" rx="149" ry="94" fill="#fffaf1"/><ellipse cx="280" cy="205" rx="113" ry="72" fill="#e8b45c"/><ellipse cx="280" cy="199" rx="103" ry="62" fill="#f3d489"/>${dots}${leaf(217, 198, -15, 0.53)}${leaf(343, 212, 21, 0.5)}<circle cx="274" cy="191" r="9" fill="${red}"/><circle cx="309" cy="222" r="8" fill="${green}"/>`;
}

for (const menu of menus) {
  const outputPath = resolve(root, "public", menu.image.replace(/^\//, ""));
  if (existsSync(outputPath)) continue;
  const colors = palettes[menu.category] ?? palettes.한식;
  const illustration = scene(menu, hash(menu.id), colors);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 420" role="img" aria-labelledby="title"><title id="title">${menu.name} 음식 일러스트</title><defs><radialGradient id="back" cx="25%" cy="12%"><stop stop-color="#fff" stop-opacity=".92"/><stop offset="1" stop-color="${colors[3]}" stop-opacity=".25"/></radialGradient><linearGradient id="plate" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#f4eee3"/></linearGradient><filter id="shadow" x="-.3" y="-.3" width="1.6" height="1.8"><feDropShadow dx="0" dy="17" stdDeviation="17" flood-color="#574431" flood-opacity=".16"/></filter></defs><rect width="560" height="420" rx="34" fill="${colors[3]}"/><rect width="560" height="420" rx="34" fill="url(#back)"/><circle cx="465" cy="83" r="82" fill="${colors[1]}" opacity=".11"/><circle cx="73" cy="335" r="110" fill="${colors[2]}" opacity=".08"/><g filter="url(#shadow)">${illustration}</g><path d="M54 42h56" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".65"/><circle cx="122" cy="42" r="3" fill="#fff" opacity=".82"/></svg>`;
  await mkdir(dirname(outputPath), { recursive: true });
  await sharp(Buffer.from(svg))
    .resize(1200, 900, { fit: "contain" })
    .jpeg({ quality: 91, mozjpeg: true })
    .toFile(outputPath);
}
console.log(
  `메뉴 이미지가 없는 항목을 JPEG로 생성했습니다 (${menus.length}개 목록 확인)`,
);
