// 宣化上人紀念特輯 (The Memories of Master Hua): the 50 short films of the old
// Chinese site, in the order of the series. The series is complete.
// The names of the files must stay as they are in the video storage.

const VIDEOS = "https://d247v35vmupqs5.cloudfront.net";

const films: { title: string; seconds: number; file: string }[] = [
  {
    title: "我的師父，我的老師",
    seconds: 133,
    file: "#01+My+Master,+My+Teacher++我的師父，我的老師-720p.mp4",
  },
  {
    title: "遇見他",
    seconds: 247,
    file: "#02+Encountering+Him++遇見他-720p.mp4",
  },
  {
    title: "嗡嘛呢叭彌「派」",
    seconds: 370,
    file: "#03+Om+Mani+Padme+Pie++嗡嘛呢叭彌+“派”-720p.mp4",
  },
  { title: "忍耐", seconds: 172, file: "#04+Patience+++忍耐-1080P.mp4" },
  { title: "當頭棒喝", seconds: 246, file: "#05+Scolding++當頭棒喝-720p.mp4" },
  {
    title: "糖果獎勵",
    seconds: 152,
    file: "#06+Candy+Treats+++糖果獎勵+-1080P.mp4",
  },
  {
    title: "師父買車記",
    seconds: 267,
    file: "#07+Shr+Fu+and+Car+Dealers+_+師父買車記+內容有更新.mp4",
  },
  {
    title: "寸步不離",
    seconds: 189,
    file: "#08+Really+Far+Is+Really+Near+寸步不離-1080P.mp4",
  },
  { title: "春捲", seconds: 284, file: "#09+Spring+Roll+春捲-720p.mp4" },
  {
    title: "不可能的任務",
    seconds: 382,
    file: "#10+Mission+Impossible+不可能的任務-720p.mp4",
  },
  { title: "神通", seconds: 157, file: "#11+Spiritual+Power+++神通-1080P.mp4" },
  {
    title: "三步一拜第三成員",
    seconds: 253,
    file: "#12+Third+member+of+the+Pilgrimage+三步一拜第三成員-1080P.mp4",
  },
  { title: "秘法", seconds: 422, file: "#13+Secret+Dharma+秘法-720p.mp4" },
  {
    title: "師父的幽默感",
    seconds: 353,
    file: "#14+Shifu’s+Sense+of+Humor++師父的幽默感-480p.mp4",
  },
  { title: "迷信", seconds: 494, file: "#15+Superstitious+++迷信-1080P.mp4" },
  {
    title: "觀音救了我",
    seconds: 615,
    file: "#16+Guanyin+rescued+me+觀音救了我-720p.mp4",
  },
  {
    title: "佛教的天主教徒",
    seconds: 384,
    file: "#17+Buddhist+Catholic+佛教的天主教徒-720P.mp4",
  },
  { title: "宗教交流", seconds: 697, file: "#18+宗教交流+Interfaith+720P.mp4" },
  {
    title: "翻譯經典",
    seconds: 392,
    file: "#19+翻譯經典+Buddhist+Texts+Translation+720P.mp4",
  },
  {
    title: "佛教音樂",
    seconds: 432,
    file: "#20+Buddhist+Music+佛教音樂+1080P.m4v",
  },
  {
    title: "杯中蟲的教訓",
    seconds: 356,
    file: "#21+Lesson+of+“Bug+in+a+Cup”+杯中蟲的教訓+-+720P.mp4",
  },
  {
    title: "西方僧團之始",
    seconds: 443,
    file: "#22+Establishing+the+Sangha+in+the+West++西方僧團之始+-+720p.mp4",
  },
  {
    title: "初遇吾師",
    seconds: 771,
    file: "#23+How+I+First+Met+The+Master+初遇吾師720P+.mp4",
  },
  {
    title: "他有辦法教化我",
    seconds: 578,
    file: "#24+He+could+teach+me+他有辦法教化我-720P+.mp4",
  },
  {
    title: "造佛的工程師",
    seconds: 411,
    file: "#25+Buddhahood+Engineer+造佛的工程師-720P.mp4",
  },
  {
    title: "深不可測的宣化上人",
    seconds: 814,
    file: "#26+The+Unfathomable+Master+Hua+深不可測的宣化上人-720P.mp4",
  },
  {
    title: "腳趾甲放哪裏？",
    seconds: 703,
    file: "#27+Where+to+put+my+toenails_+腳趾甲放哪裏？-720P.mp4",
  },
  {
    title: "做一個好人",
    seconds: 727,
    file: "#28+Be+a+good+person+做一個好人-720P.mp4",
  },
  {
    title: "他從鬼門關救我回來",
    seconds: 880,
    file: "#29+He+Saved+Me+From+Death+他從鬼門關救我回來-720P.mp4",
  },
  {
    title: "電話中的教誨",
    seconds: 473,
    file: "#30+He+taught+me+through+phone+calls+電話中的教誨-720P.mp4",
  },
  {
    title: "不去追求神通",
    seconds: 738,
    file: "#31+Not+to+seek+after+spiritual+experiences+不去追求神通-1080p.mp4",
  },
  {
    title: "當總統的條件",
    seconds: 849,
    file: "#32++Requirements+of+a+President+當總統的條件+-1080p.mp4",
  },
  {
    title: "師父是救命恩人",
    seconds: 669,
    file: "#33+Shifu+is+a+lifesaver+師父是救命恩人-1080p.mp4",
  },
  {
    title: "大悲咒的力量",
    seconds: 653,
    file: "#34+The+Power+of+Great+Compassion+Mantra+大悲咒的力量-1080p.mp4",
  },
  {
    title: "觀音菩薩的化身",
    seconds: 333,
    file: "#35+Transformation+Body+of+Guan+Yin+觀音菩薩的化身-1080p.mp4",
  },
  {
    title: "發願到西方國家",
    seconds: 648,
    file: "#36+Make+Vows+to+the+West++發願到西方國家-1080p.mp4",
  },
  {
    title: "改變習氣",
    seconds: 468,
    file: "#37+Change+Habits+改變習氣-1080p.mp4",
  },
  {
    title: "念佛的好處",
    seconds: 535,
    file: "#38+The+Benefits+of+Reciting+Buddha's+Name+念佛的好處-1080p.mp4",
  },
  {
    title: "一切都好，沒問題",
    seconds: 554,
    file: "#39+Everything+Is+OK,+No+Problem+一切都好，沒問題-1080p.mp4",
  },
  { title: "石頭人", seconds: 266, file: "#40+Stone+Man+石頭人-1080p.mp4" },
  {
    title: "觀機逗教",
    seconds: 299,
    file: "#41+Teaching+according+to+individual+needs+觀機逗教-720p.mp4",
  },
  { title: "教育", seconds: 923, file: "#42+Education+教育-720p.mp4" },
  {
    title: "佛教徒與非佛教徒",
    seconds: 938,
    file: "#43+Buddhist+&+Non-Buddhist+佛教徒與非佛教徒-720p.mp4",
  },
  {
    title: "初禪的味道",
    seconds: 1151,
    file: "#44+The+Taste+of+the+First+Dhyāna+初禪的味道+-720p.mp4",
  },
  {
    title: "楞嚴咒的力量",
    seconds: 1010,
    file: "#45+The+Power+of+Shurangama+Mantra+楞嚴咒的力量-1080p+.mp4",
  },
  {
    title: "打破傳統的善知識",
    seconds: 661,
    file: "#46+A+Good+and+Wise+Teacher+打破傳統的善知識-1080p.mp4",
  },
  {
    title: "念觀世音菩薩",
    seconds: 628,
    file: "#47+Recite+the+Name+of+Guan+Yin+Bodhisattva+念觀世音菩薩-1080p.mp4",
  },
  {
    title: "六祖壇經",
    seconds: 595,
    file: "#48+The+Sixth+Patriarch’s+Platform+Sutra+六祖壇經.mp4",
  },
  {
    title: "戰爭與難民",
    seconds: 761,
    file: "#49+The+War+and+Refugees+戰爭與難民+-1080p.mp4",
  },
  {
    title: "佛經翻譯",
    seconds: 1079,
    file: "#50+Buddhist+Texts+Translation+佛經翻譯+720p.mp4",
  },
];

// The storage reads a "+" in an address as a space, as the old site used it
const addressOf = (file: string) =>
  `${VIDEOS}/${encodeURIComponent(file).replaceAll("%2B", "+")}`;

const lengthOf = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const memoriesOfMasterHua = films.map(({ title, seconds, file }) => ({
  title,
  length: lengthOf(seconds),
  video: addressOf(file),
}));
