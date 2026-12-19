import { useId } from "react";

const palette: Record<
  string,
  { background: string; accent: string; herb: string }
> = {
  한식: { background: "#edc4a7", accent: "#c56948", herb: "#5e825d" },
  중식: { background: "#e9b8a0", accent: "#b7503e", herb: "#5e7d53" },
  일식: { background: "#e4c9bd", accent: "#d37965", herb: "#55796c" },
  양식: { background: "#efd0a9", accent: "#c76e50", herb: "#648560" },
  분식: { background: "#efb99e", accent: "#c95c42", herb: "#708750" },
  패스트푸드: { background: "#efc99d", accent: "#c2713b", herb: "#668455" },
  디저트: { background: "#eac9c3", accent: "#bd7587", herb: "#758e6e" },
  편의점: { background: "#d5ded0", accent: "#c17d5b", herb: "#71866b" },
  동남아: { background: "#d8cda9", accent: "#c46d45", herb: "#527b57" },
  "인도·커리": { background: "#e8c28c", accent: "#b96b33", herb: "#66824c" },
  멕시칸: { background: "#e8b995", accent: "#c85d41", herb: "#5e8051" },
  해산물: { background: "#c6d9d3", accent: "#ca8060", herb: "#4e8177" },
  "샐러드·건강식": {
    background: "#c8d7bc",
    accent: "#73925e",
    herb: "#4e7654",
  },
  브런치: { background: "#ebd3aa", accent: "#be8554", herb: "#738861" },
};

const seedPositions = [
  [163, 152],
  [361, 142],
  [187, 265],
  [343, 279],
  [240, 106],
  [291, 305],
];

function Dish({ visual }: { visual: string }) {
  switch (visual) {
    case "soup":
      return (
        <g>
          <ellipse cx="260" cy="206" rx="137" ry="108" fill="#a45d40" />
          <ellipse cx="260" cy="207" rx="126" ry="98" fill="#c3794d" />
          <path
            d="M166 217c44-58 109 46 177-34M165 247c66-46 82 47 174-18M197 163c29-13 44 30 83 16"
            fill="none"
            stroke="#f3d29c"
            strokeWidth="11"
            strokeLinecap="round"
            opacity=".9"
          />
          <rect
            x="205"
            y="153"
            width="33"
            height="28"
            rx="5"
            fill="#f9edcb"
            transform="rotate(-14 205 153)"
          />
          <rect
            x="305"
            y="227"
            width="33"
            height="27"
            rx="5"
            fill="#f9edcb"
            transform="rotate(15 305 227)"
          />
          <ellipse
            cx="170"
            cy="184"
            rx="16"
            ry="7"
            fill="#678958"
            transform="rotate(-35 170 184)"
          />
          <ellipse
            cx="297"
            cy="143"
            rx="21"
            ry="8"
            fill="#6d915e"
            transform="rotate(24 297 143)"
          />
          <ellipse
            cx="236"
            cy="270"
            rx="18"
            ry="8"
            fill="#6d915e"
            transform="rotate(-15 236 270)"
          />
          <circle cx="273" cy="215" r="20" fill="#fcf4db" />
          <circle cx="273" cy="215" r="10" fill="#edae55" />
          <circle cx="349" cy="196" r="5" fill="#e6a45f" />
          <circle cx="190" cy="230" r="5" fill="#e6a45f" />
        </g>
      );
    case "noodles":
    case "pasta":
      return (
        <g>
          <ellipse
            cx="260"
            cy="208"
            rx="136"
            ry="105"
            fill={visual === "pasta" ? "#df9e70" : "#b9674b"}
          />
          <ellipse
            cx="260"
            cy="208"
            rx="123"
            ry="92"
            fill={visual === "pasta" ? "#d88e5e" : "#d68c5d"}
          />
          {[
            "M161 179c39-45 58 43 103-8s67-24 103 13",
            "M151 216c42-48 69 58 114 7s70-40 106 7",
            "M165 248c39-40 64 30 103-4s55-23 86 12",
            "M193 153c19 48 64 0 99 33s41 10 60-19",
            "M185 278c38-37 63 12 98-15s49-11 67 3",
          ].map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={i % 2 ? "#f8d78b" : "#f3ca78"}
              strokeWidth="13"
              strokeLinecap="round"
            />
          ))}
          <circle cx="200" cy="180" r="16" fill="#bc5541" />
          <circle cx="317" cy="237" r="15" fill="#bd503e" />
          <circle cx="302" cy="157" r="10" fill="#a84939" />
          <ellipse
            cx="217"
            cy="250"
            rx="20"
            ry="8"
            fill="#5e8556"
            transform="rotate(-34 217 250)"
          />
          <ellipse
            cx="346"
            cy="190"
            rx="19"
            ry="7"
            fill="#60875b"
            transform="rotate(35 346 190)"
          />
        </g>
      );
    case "roll":
    case "sushi":
      return (
        <g>
          {[
            [-52, -31, -14],
            [50, -23, 12],
            [-8, 48, 8],
          ].map(([x, y, r], i) => (
            <g
              key={i}
              transform={`translate(${260 + x} ${204 + y}) rotate(${r})`}
            >
              <ellipse cy="9" rx="52" ry="32" fill="#c2a687" opacity=".6" />
              <rect
                x="-50"
                y="-29"
                width="100"
                height="55"
                rx="23"
                fill={visual === "sushi" ? "#fff7e8" : "#273f37"}
              />
              <rect
                x="-41"
                y="-24"
                width="82"
                height="46"
                rx="18"
                fill="#fff5dd"
              />
              {visual === "sushi" ? (
                <path
                  d="M-42-17c30-18 56-17 84 0v17c-29-11-55-11-84 0Z"
                  fill="#e58d75"
                />
              ) : (
                <>
                  <circle r="17" fill="#e6a66a" />
                  <circle r="9" fill="#71915e" />
                  <rect
                    x="-29"
                    y="-6"
                    width="10"
                    height="13"
                    rx="3"
                    fill="#d8ad75"
                  />
                  <rect
                    x="20"
                    y="-6"
                    width="10"
                    height="13"
                    rx="3"
                    fill="#d8ad75"
                  />
                </>
              )}
              {visual === "sushi" && (
                <path
                  d="M-29-20c22 8 48 7 65-2"
                  fill="none"
                  stroke="#f5b8a1"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              )}
            </g>
          ))}
          <ellipse
            cx="164"
            cy="257"
            rx="21"
            ry="9"
            fill="#678a61"
            transform="rotate(-25 164 257)"
          />
          <ellipse
            cx="354"
            cy="140"
            rx="22"
            ry="8"
            fill="#678a61"
            transform="rotate(20 354 140)"
          />
        </g>
      );
    case "grill":
      return (
        <g>
          <path
            d="M159 161c40-37 96-40 143-20 53 21 86 42 70 89-18 54-70 70-140 49-68-20-108-67-73-118Z"
            fill="#754832"
          />
          <path
            d="M165 160c53-42 127-27 168 0 38 24 48 47 24 76-23 28-65 35-127 18-59-17-88-59-65-94Z"
            fill="#a85d3e"
          />
          <path
            d="M186 174c54-13 86 3 124 23M182 213c49-3 81 13 114 25M236 151c46 10 71 24 104 41"
            stroke="#d78c55"
            strokeWidth="9"
            strokeLinecap="round"
            opacity=".9"
          />
          <path
            d="M185 263c26-17 48-11 70 1"
            stroke="#6b8754"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <circle cx="344" cy="244" r="16" fill="#d87f4f" />
          <circle cx="335" cy="249" r="7" fill="#f4bc6e" />
        </g>
      );
    case "flatbread":
    case "pizza":
      return (
        <g>
          <ellipse cx="260" cy="210" rx="134" ry="103" fill="#c9864e" />
          <ellipse
            cx="260"
            cy="202"
            rx="124"
            ry="94"
            fill={visual === "pizza" ? "#d96d50" : "#ddb06b"}
          />
          <ellipse
            cx="260"
            cy="202"
            rx="108"
            ry="80"
            fill={visual === "pizza" ? "#efad6c" : "#e9bf80"}
          />
          {seedPositions.map(([x, y], i) =>
            visual === "pizza" ? (
              <g key={i}>
                <circle cx={x + 50} cy={y + 32} r="18" fill="#b7513e" />
                <circle cx={x + 46} cy={y + 29} r="7" fill="#f1cf92" />
              </g>
            ) : (
              <ellipse
                key={i}
                cx={x + 36}
                cy={y + 29}
                rx="18"
                ry="9"
                fill={i % 2 ? "#bc7950" : "#f3d49a"}
                transform={`rotate(${i * 27} ${x + 36} ${y + 29})`}
              />
            ),
          )}
          <path
            d="M164 176c48-26 78 4 112-21M253 260c43-29 62-18 92-32"
            stroke={visual === "pizza" ? "#f8d69d" : "#b77b4a"}
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse
            cx="326"
            cy="151"
            rx="21"
            ry="8"
            fill="#5d8456"
            transform="rotate(-30 326 151)"
          />
          <ellipse
            cx="184"
            cy="232"
            rx="20"
            ry="8"
            fill="#5d8456"
            transform="rotate(24 184 232)"
          />
        </g>
      );
    case "greens":
      return (
        <g>
          <ellipse cx="260" cy="207" rx="136" ry="106" fill="#90a870" />
          {[
            [-75, -25, -30],
            [-35, -57, 16],
            [20, -48, -15],
            [75, -21, 28],
            [-65, 42, 18],
            [-10, 26, -40],
            [45, 48, 18],
            [83, 38, -20],
          ].map(([x, y, r], i) => (
            <ellipse
              key={i}
              cx={260 + x}
              cy={207 + y}
              rx="36"
              ry="18"
              fill={i % 2 ? "#577d59" : "#739760"}
              transform={`rotate(${r} ${260 + x} ${207 + y})`}
            />
          ))}
          <circle cx="208" cy="173" r="20" fill="#d97557" />
          <circle cx="301" cy="236" r="19" fill="#d97557" />
          <circle cx="334" cy="167" r="13" fill="#d97557" />
          <rect
            x="228"
            y="218"
            width="30"
            height="24"
            rx="5"
            fill="#fff2d0"
            transform="rotate(17 228 218)"
          />
          <rect
            x="266"
            y="149"
            width="26"
            height="22"
            rx="5"
            fill="#fff2d0"
            transform="rotate(-18 266 149)"
          />
        </g>
      );
    case "tteokbokki":
      return (
        <g>
          <ellipse cx="260" cy="208" rx="137" ry="107" fill="#b64e3b" />
          <ellipse cx="260" cy="208" rx="126" ry="97" fill="#d15d40" />
          {[
            [-70, -35, -25],
            [-7, -60, 25],
            [60, -38, -8],
            [-79, 22, 16],
            [-15, 13, -24],
            [58, 29, 28],
            [-27, 69, 15],
            [86, -2, -35],
          ].map(([x, y, r], i) => (
            <rect
              key={i}
              x={260 + x - 24}
              y={208 + y - 12}
              width="49"
              height="25"
              rx="12"
              fill={i % 3 === 0 ? "#f8dbaf" : "#f5ca91"}
              transform={`rotate(${r} ${260 + x} ${208 + y})`}
            />
          ))}
          <path
            d="M157 182c18-13 40-11 55 0M306 253c21-17 43-15 55-3"
            stroke="#8d3f31"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse
            cx="327"
            cy="149"
            rx="22"
            ry="8"
            fill="#5d8056"
            transform="rotate(23 327 149)"
          />
        </g>
      );
    case "burger":
    case "sandwich":
      return (
        <g>
          {visual === "burger" ? (
            <>
              <ellipse cx="260" cy="256" rx="109" ry="22" fill="#ae6940" />
              <rect
                x="152"
                y="225"
                width="216"
                height="32"
                rx="16"
                fill="#d9944e"
              />
              <path
                d="M156 219c31-14 47 10 72 1 31-12 44 12 71 0 29-13 50 4 69-4"
                fill="none"
                stroke="#5d8750"
                strokeWidth="17"
                strokeLinecap="round"
              />
              <rect
                x="151"
                y="204"
                width="217"
                height="21"
                rx="11"
                fill="#774632"
              />
              <path d="M161 202h197l-28 18H184Z" fill="#f0c160" />
              <path
                d="M154 190c8-56 44-76 106-76s98 20 106 76Z"
                fill="#e5a85d"
              />
              <path
                d="M164 176c29-37 161-53 192-1"
                fill="none"
                stroke="#f5cf8d"
                strokeWidth="8"
                strokeLinecap="round"
              />
              {[
                [-49, -38],
                [-13, -53],
                [34, -45],
                [65, -31],
                [-78, -15],
              ].map(([x, y], i) => (
                <ellipse
                  key={i}
                  cx={260 + x}
                  cy={188 + y}
                  rx="5"
                  ry="2"
                  fill="#fff0c6"
                  transform={`rotate(-20 ${260 + x} ${188 + y})`}
                />
              ))}
            </>
          ) : (
            <>
              <path d="M146 246l107-120 111 121Z" fill="#be7c47" />
              <path d="M156 233l96-105 100 105Z" fill="#f2d7a5" />
              <path d="M175 222l77-80 78 80Z" fill="#5e8757" />
              <path d="M184 211l68-65 69 65Z" fill="#d88958" />
              <path d="M193 204l59-54 60 54Z" fill="#f7e9c5" />
              <path d="M226 210l-42 39h138l-42-39Z" fill="#d3a26b" />
            </>
          )}
        </g>
      );
    case "dessert":
      return (
        <g>
          <ellipse
            cx="260"
            cy="254"
            rx="110"
            ry="25"
            fill="#b48a71"
            opacity=".35"
          />
          <path d="M153 239l119-122 106 112-114 55Z" fill="#d5ad8d" />
          <path d="M153 219l119-113 106 105-114 50Z" fill="#fff1d9" />
          <path d="M154 220l110 41 1 22-111-44Z" fill="#d39178" />
          <path d="M264 261l114-50v20l-114 52Z" fill="#c4836b" />
          <path
            d="M188 184c29-19 71-36 107-34M212 214c31-10 75-26 105-45"
            fill="none"
            stroke="#e7b8a0"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <circle cx="274" cy="122" r="16" fill="#bc5a69" />
          <circle cx="301" cy="140" r="11" fill="#c45b70" />
          <circle cx="247" cy="148" r="9" fill="#c45b70" />
          <ellipse
            cx="277"
            cy="105"
            rx="13"
            ry="5"
            fill="#6d8a62"
            transform="rotate(-30 277 105)"
          />
        </g>
      );
    case "bento":
      return (
        <g>
          <rect
            x="141"
            y="110"
            width="238"
            height="200"
            rx="28"
            fill="#5c695c"
          />
          <rect
            x="150"
            y="119"
            width="220"
            height="182"
            rx="21"
            fill="#e8d8bb"
          />
          <path
            d="M266 121v180M151 216h217"
            stroke="#687968"
            strokeWidth="10"
          />
          <rect x="164" y="134" width="85" height="66" rx="17" fill="#f8edce" />
          <path
            d="M177 161h56M178 177h51"
            stroke="#efdbad"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <rect x="282" y="134" width="72" height="66" rx="17" fill="#b66547" />
          <ellipse cx="321" cy="167" rx="25" ry="12" fill="#d68b59" />
          <rect x="164" y="233" width="85" height="54" rx="14" fill="#6f925d" />
          <ellipse cx="204" cy="260" rx="29" ry="10" fill="#a4ad6d" />
          <rect x="282" y="233" width="72" height="54" rx="14" fill="#f4d27e" />
          <circle cx="318" cy="259" r="18" fill="#faf0c9" />
          <circle cx="318" cy="259" r="9" fill="#e9aa4c" />
        </g>
      );
    case "bowl":
    default:
      return (
        <g>
          <ellipse cx="260" cy="207" rx="136" ry="106" fill="#efd5aa" />
          <ellipse cx="260" cy="207" rx="123" ry="94" fill="#f6e8c7" />
          <path d="M254 118c-45 7-86 29-104 68l98 23Z" fill="#6e925f" />
          <path d="M151 193c-8 35 9 71 36 90l69-73Z" fill="#d18455" />
          <path d="M194 283c35 24 89 29 127 3l-65-76Z" fill="#d9a35d" />
          <path d="M323 279c34-23 54-55 47-88l-114 19Z" fill="#6f9258" />
          <path d="M370 184c-18-39-50-58-107-65l-7 91Z" fill="#c36a49" />
          <circle cx="260" cy="207" r="42" fill="#fff7df" />
          <circle cx="260" cy="207" r="23" fill="#e9ab50" />
          <path
            d="M166 202c23-7 46-9 59-10M300 145c11 13 29 21 47 24M202 263c13-18 25-27 39-29"
            fill="none"
            stroke="#f5d69b"
            strokeWidth="9"
            strokeLinecap="round"
          />
          {[
            [-52, -60],
            [93, -30],
            [-70, 45],
            [60, 68],
          ].map(([x, y], i) => (
            <circle key={i} cx={260 + x} cy={207 + y} r="5" fill="#fff4d2" />
          ))}
        </g>
      );
  }
}

export default function FoodArt({
  category,
  visual = "bowl",
  small = false,
}: {
  category: string;
  visual?: string;
  small?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const colors = palette[category] ?? palette.한식;
  return (
    <svg
      className={`food-art ${small ? "food-art-small" : ""}`}
      viewBox="0 0 520 400"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`${category} 메뉴 일러스트`}
    >
      <defs>
        <linearGradient id={`${id}-background`} x2="1" y2="1">
          <stop stopColor={colors.background} />
          <stop offset="1" stopColor={colors.accent} stopOpacity=".58" />
        </linearGradient>
        <radialGradient id={`${id}-plate`}>
          <stop stopColor="#fffdf7" />
          <stop offset=".76" stopColor="#f9f4e9" />
          <stop offset="1" stopColor="#ddcbb9" />
        </radialGradient>
        <filter
          id={`${id}-shadow`}
          x="-40%"
          y="-40%"
          width="180%"
          height="180%"
        >
          <feDropShadow
            dx="0"
            dy="18"
            stdDeviation="18"
            floodColor="#67452f"
            floodOpacity=".23"
          />
        </filter>
      </defs>
      <rect width="520" height="400" rx="34" fill={`url(#${id}-background)`} />
      <path
        d="M0 306c130-41 194 15 282 24 87 9 173-34 238-18v88H0Z"
        fill="#fff"
        opacity=".14"
      />
      <circle cx="67" cy="58" r="51" fill="#fff" opacity=".12" />
      <circle cx="477" cy="334" r="72" fill="#fff" opacity=".09" />
      <ellipse
        cx="260"
        cy="218"
        rx="181"
        ry="151"
        fill="#70513c"
        opacity=".12"
      />
      <ellipse
        cx="260"
        cy="203"
        rx="178"
        ry="150"
        fill={`url(#${id}-plate)`}
        filter={`url(#${id}-shadow)`}
      />
      <ellipse cx="260" cy="207" rx="151" ry="126" fill="#f5ede0" />
      <ellipse
        cx="260"
        cy="207"
        rx="142"
        ry="117"
        fill="#e7d8c6"
        opacity=".46"
      />
      <Dish visual={visual} />
      <ellipse
        cx="260"
        cy="203"
        rx="177"
        ry="149"
        fill="none"
        stroke="#fffaf1"
        strokeWidth="5"
        opacity=".9"
      />
    </svg>
  );
}
