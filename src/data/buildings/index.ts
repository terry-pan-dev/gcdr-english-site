// The buildings on the page 關於金岸 (Chinese site), from the old Chinese site
import type { ImageMetadata } from "astro";
import diningHall from "@/assets/buildings/dining-hall.webp";
import innerGate from "@/assets/buildings/inner-gate.webp";
import lotusPond from "@/assets/buildings/lotus-pond.webp";
import lotusSlide from "@/assets/buildings/slide-lotus.webp";
import mainHall from "@/assets/buildings/main-hall.webp";
import mainHallSlide from "@/assets/buildings/main-hall/02.webp";
import manjushriHall from "@/assets/buildings/manjushri-hall.webp";
import outerGate from "@/assets/buildings/outer-gate.webp";
import pagoda from "@/assets/buildings/pagoda.webp";
import pagodaSlide from "@/assets/buildings/pagoda/07.webp";
import diningHallText from "./dining-hall.md?raw";
import innerGateText from "./inner-gate.md?raw";
import lotusPondText from "./lotus-pond.md?raw";
import mainHallText from "./main-hall.md?raw";
import manjushriHallText from "./manjushri-hall.md?raw";
import outerGateText from "./outer-gate.md?raw";
import pagodaText from "./pagoda.md?raw";

// The photos of a building are in src/assets/buildings/<id>/, in this order
const galleryFiles = import.meta.glob<{ default: ImageMetadata }>(
  "../../assets/buildings/*/*.webp",
  { eager: true },
);

export const photosOf = (id: string): ImageMetadata[] =>
  Object.keys(galleryFiles)
    .filter((path) => path.includes(`/buildings/${id}/`))
    .sort()
    .map((path) => galleryFiles[path].default);

export interface Building {
  id: string;
  name: string;
  photo: ImageMetadata;
  alt: string;
  // Short text for the overview and the sidebar
  summary: string;
  // Photo and verse for the slides on the overview
  slide?: { photo: ImageMetadata; verse: [string, string] };
  text: string;
  facts: [string, string][];
}

export const buildings: Building[] = [
  {
    id: "main-hall",
    name: "金岸大殿",
    photo: mainHall,
    alt: "傍晚時分亮燈的金岸大殿",
    slide: {
      photo: mainHallSlide,
      verse: ["金岸印海說無言衍妙旨", "法界含虛覺實相證真如"],
    },
    summary:
      "大殿的靈感來源於鑒真和尚建於唐代的招提寺金堂，採用鋼木混合結構，側面採用透光設計，上覆飛鳥瓦。殿內供奉銅鑄華嚴三聖：中央為毗盧遮那佛，左邊為文殊師利菩薩，右邊為普賢菩薩，造像為唐洛陽龍門石窟風格。",
    text: mainHallText,
    facts: [
      ["日期", "2016–2017"],
      ["設計師", "Michael Chen"],
      ["施工方", "Bruce Clark"],
      ["佛像", "華嚴三聖"],
      ["結構", "鋼木混合"],
      ["材料", "飛鳥瓦片、硬木、昆士蘭大理石"],
      ["設計靈感", "鑒真和尚所建招提寺金堂"],
    ],
  },
  {
    id: "pagoda",
    name: "舍利塔",
    photo: pagoda,
    alt: "藍天下的金色舍利塔",
    slide: { photo: pagodaSlide, verse: ["誰建浮圖禮大千", "靈光遙於白雲連"] },
    summary:
      "金剛舍利塔內供奉宣公上人舍利，塔身外刻《金剛般若波羅蜜經》全文。塔的制式以古印度形制為主，通體金色，於2022年落成。",
    text: pagodaText,
    facts: [
      ["產地", "台灣"],
      ["材質", "黃銅"],
      ["塔身雕刻", "《金剛般若波羅蜜經》"],
      ["書法", "黃庭堅"],
    ],
  },
  {
    id: "manjushri-hall",
    name: "文殊殿",
    photo: manjushriHall,
    alt: "文殊殿內供奉的華嚴三聖",
    summary:
      "金岸法界歷史最悠久的建築。前殿為圖書館，後殿供奉華嚴三聖，並藏有趙城金藏與龍藏兩部大藏經。",
    text: manjushriHallText,
    facts: [
      ["日期", "2021年10月"],
      ["前身", "金岸法界佛殿"],
      ["建築", "磚木混合結構"],
      ["佛像", "華嚴三聖"],
      ["藏書", "龍藏、趙城金藏"],
    ],
  },
  {
    id: "lotus-pond",
    name: "蓮花池",
    photo: lotusPond,
    alt: "蓮花池中盛開的粉紅色蓮花",
    summary:
      "蓮花池呈不規則寶葫蘆狀，以小溪與瀑布相連。池邊有漢白玉佛像和鄰水亭，可供經行和靜坐。",
    slide: { photo: lotusSlide, verse: ["彼佛眾會咸清淨", "我時於勝蓮華生"] },
    text: lotusPondText,
    facts: [
      ["日期", "2020年4月"],
      ["施工方", "Patrick Handley Waterscapes"],
      ["防水方式", "防水膜"],
      ["材質", "青石、火山石"],
    ],
  },
  {
    id: "dining-hall",
    name: "五觀堂",
    photo: diningHall,
    alt: "五觀堂內整齊排列的長桌",
    slide: { photo: diningHall, verse: ["常樂柔和忍辱法", "安住慈悲喜舍中"] },
    summary:
      "新五觀堂於2020年落成，內部可容200人過堂。五觀堂是佛教寺院中大眾吃飯的地方，也叫做齋堂。",
    text: diningHallText,
    facts: [
      ["完工", "2020年12月"],
      ["啟用", "2021年9月"],
      ["建築公司", "Bruce Clark"],
      ["結構", "鋼構磚石"],
      ["容量", "200人"],
    ],
  },
  {
    id: "inner-gate",
    name: "內山門",
    photo: innerGate,
    alt: "半圓形拱門的內山門與四大天王像",
    summary:
      "半圓形的拱門融合典雅和現代，象徵佛教圓融無礙的精神。門前的四大天王像和道旁二十盞石燈，都來自浙江台州。",
    slide: { photo: innerGate, verse: ["真佛不從心外覓", "此身即是真道場"] },
    text: innerGateText,
    facts: [
      ["日期", "2022年6月"],
      ["設計師", "Michael Chen"],
      ["建築公司", "Bruce Clark"],
      ["結構", "鋼構磚石"],
      ["書法", "王羲之集字"],
    ],
  },
  {
    id: "outer-gate",
    name: "外山門",
    photo: outerGate,
    alt: "外山門與兩側的石刻",
    summary:
      "外山門左側的石壁刻有《般若波羅蜜多心經》全文，陰刻塗金，為元代趙孟頫書法。右側石壁刻有金岸法界四字和英文名字。",
    text: outerGateText,
    facts: [
      ["日期", "2020年12月"],
      ["材質", "山東青石"],
      ["產地", "山東濟寧嘉祥"],
      ["製作單位", "國祥石刻"],
      ["書法", "趙孟頫"],
    ],
  },
];

export const introduction =
  "金岸法界所在的土地過去是蘭花苗圃，自1995年捐給法界佛教總會後，逐步建設。一期工程於2016年開始，建設楞嚴聖寺大殿，並於翌年竣工。之後又修建了連接舊齋堂和大殿的迴廊。第二期工程自2020年開始，建設前後大門、山門、新齋堂、流通處、環廊及金剛舍利塔等，於2022年完工。第三期工程現在正在規劃，包括觀音殿等。";

const VIDEOS = "https://d247v35vmupqs5.cloudfront.net";

export const videos = [
  {
    title: "金岸法界：沉靜樹林裏的禪寺",
    src: `${VIDEOS}/210509+%E8%BF%91%E8%B3%A6%E6%B3%95%E5%B8%AB++-+%E9%87%91%E5%B2%B8%E6%B3%95%E7%95%8C+--+%E6%B2%88%E9%9D%9C%E6%A8%B9%E6%9E%97%E8%A3%8F%E7%9A%84%E7%A6%AA%E5%AF%BA+(Australia+%E6%BE%B3%E6%B4%B2)-D-Kf8pme-Kk.mp4`,
  },
  {
    title: "近賦法師在澳洲傳播佛法，營造唐風寺廟大殿",
    src: `${VIDEOS}/%E8%BF%91%E8%B3%A6%E6%B3%95%E5%B8%AB/%E8%BF%91%E8%B5%8B%E6%B3%95%E5%B8%88%E5%9C%A8%E6%BE%B3%E6%B4%B2%E4%BC%A0%E6%92%AD%E4%BD%9B%E6%B3%95%EF%BC%8C%E8%90%A5%E9%80%A0%E5%94%90%E9%A3%8E%E5%AF%BA%E5%BA%99%E5%A4%A7%E6%AE%BF.mp4`,
  },
];
