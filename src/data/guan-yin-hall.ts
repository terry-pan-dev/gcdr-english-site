import { isChinese } from "../i18n";

export const local = (en: string, zh: string) => (isChinese ? zh : en);

// The quantities are project totals from the supplied donation list, not live availability.
export const items: [string, number, number, string][] = [
  [local("Merit brick", "功德磚"), 20000, 20, "份"],
  [local("Reinforcing steel", "鋼筋功德"), 10000, 100, "份"],
  [local("Meditation cushion", "禪墊"), 400, 100, "個"],
  [local("Bowing cushion", "拜墊"), 400, 100, "個"],
  [local("Flooring", "地板功德"), 3000, 200, "份"],
  [local("Roofing", "屋頂功德"), 3000, 200, "份"],
  [local("Sound system", "音響系統功德"), 100, 500, "份"],
  [local("Meditation seat", "禪凳"), 36, 1000, "個"],
  [local("Meditation hall ceiling fan", "禪堂吊扇"), 6, 2000, "個"],
  [local("Forecourt lantern", "前庭燈籠"), 2, 5000, "盞"],
  [local("Wooden fish drum (muyu)", "木魚"), 1, 5000, "個"],
  [local("Bell and drum set", "鐘鼓"), 1, 5000, "套"],
  [local("Hall lighting fixture", "殿內照明燈"), 16, 5000, "盞"],
  [local("Guan Yin Hall shrine pillar", "觀音殿佛柱"), 40, 10000, "根"],
  [local("Projector", "投影儀"), 2, 10000, "台"],
  [local("Window", "窗戶"), 55, 10000, "扇"],
  [local("Large Buddhist bowl gong", "大磬"), 1, 20000, "口"],
  [local("Classroom", "教室"), 2, 20000, "間"],
  [local("Yoga room", "瑜伽室"), 1, 20000, "間"],
  [local("AV control room", "中控室"), 1, 20000, "間"],
  [local("Golden “Om” syllable", "中央金色唵字"), 1, 50000, "項"],
  [local("“White Universe” bronze sculpture", "宇宙白銅雕"), 1, 50000, "件"],
  [local("Main entrance doors", "觀音殿大門"), 1, 50000, "組"],
];
