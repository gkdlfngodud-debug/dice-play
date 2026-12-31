// 규칙 데이터. 숫자는 HTML판 v0.8.2와 같다 (tools/phaser-core-test.cjs 가 확인한다). 이름을 바꾼 적: 젤리 → 뭉치, 불꽃 슬라임 → 불뭉치. 이 판에만 있는 적은 ADDED.
// faces=주사위 눈, hp=체력, atk=힘, def=방어, skill=재주(게이지 '정확' 구간을 넓힘), sp=전투 특기가 터지는 눈, move=이동 특성
export const HEROES = {
  hero: { name: '용사', job: '떠돌이 용사', faces: [1, 2, 3, 4, 5, 6], hp: 12, atk: 1, def: 0, skill: 1, sp: [5, 6],
    skills: [['5·6', '용사의 일격', '눈×2 + 힘 만큼 때려요']], passive: '용기 — 혼자 남으면 공격 +2', move: '없음' },
  dan: { name: '단단', job: '방패 기사', faces: [1, 2, 3, 4, 5, 6], hp: 13, atk: 0, def: 1, skill: 0, sp: [6],
    skills: [['6', '강타', '10 + 힘 만큼 때려요']], passive: '방패벽 — 전투가 시작되면 막기 3을 깔고 시작', move: '없음' },
  whi: { name: '휘리', job: '정찰꾼', faces: [1, 1, 2, 3, 4, 6], hp: 9, atk: 0, def: 0, skill: 2, sp: [1],
    skills: [['1', '숨기', '적의 다음 행동까지 공격을 모두 피해요']], passive: '정찰 — 안개 속 시야 +1', move: '협곡 1칸을 2걸음으로 뛰어넘어요' },
  momo: { name: '모모', job: '견습 마법사', faces: [2, 2, 3, 3, 4, 4], hp: 8, atk: 0, def: 0, skill: 1, sp: [2, 4, 6],
    skills: [['짝수', '불꽃', '눈+2, 적의 방어를 무시해요'], ['짝수', '회복', '가장 다친 동료를 눈만큼 치료']], passive: '샘물 마법 — 샘에서 모두 체력 +3 더', move: '없음' },
  doto: { name: '도토', job: '도끼 전사', faces: [1, 1, 5, 5, 6, 6], hp: 11, atk: 2, def: 0, skill: 0, sp: [5, 6],
    skills: [['5·6', '두 번 베기', '(눈+힘)으로 베고, 그 절반으로 한 번 더 베어요']], passive: '없음', move: '덤불·오르막도 1걸음으로 헤치고 가요' },
  lulu: { name: '루루', job: '곰 수호자', faces: [3, 3, 3, 4, 4, 4], hp: 15, atk: 0, def: 2, skill: 0, sp: [4],
    skills: [['4', '도발', '막기 +2, 적의 다음 행동까지 공격을 혼자 받아요']], passive: '두꺼운 털', move: '용암 위를 걸어도 안 다쳐요' },
  sol: { name: '솔솔', job: '음유시인', faces: [2, 3, 3, 4, 4, 5], hp: 10, atk: 0, def: 0, skill: 1, sp: [3],
    skills: [['3', '노래', '다음에 굴리는 동료의 눈 +2']], passive: '쉬어 가는 노래 — 다음 스테이지로 갈 때 모두 체력 +3', move: '없음' },
  kong: { name: '콩이', job: '꼬마 도적', faces: [1, 2, 2, 3, 3, 4], hp: 7, atk: 1, def: 0, skill: 2, sp: [2],
    skills: [['2', '훔치기', '아이템 하나를 훔쳐요 (전투당 1번)']], passive: '없음', move: '지나가며 줍는 동전이 2배' },
  star: { name: '별님', job: '점성술사', faces: [1, 2, 3, 4, 5, 6], hp: 9, atk: 0, def: 0, skill: 1, sp: [5],
    skills: [['5', '별점', '주머니가 가장 빈 동료의 주머니를 가득 채워요']], passive: '별의 눈 — 파티 전원의 게이지가 25% 느려져요', move: '없음' },
};
// step=보드에서 한 턴에 움직이는 칸, chase=이 거리 안이면 쫓아옴, fly=협곡 위를 날아다님, slow=두 턴에 한 번 움직임
export const ENEMY = {
  jelly: { name: '뭉치', hp: 8, moves: [{ t: 'atk', v: 3 }, { t: 'guard', v: 4 }, { t: 'atk', v: 4 }], step: 1, slow: true, chase: 3 },
  bat: { name: '박쥐', hp: 6, moves: [{ t: 'multi', v: 2, n: 2 }, { t: 'atk', v: 3 }], step: 2, chase: 3, fly: true },
  boss_mush: { name: '왕버섯', hp: 26, boss: true, moves: [{ t: 'atk', v: 5 }, { t: 'aoe', v: 2 }, { t: 'guard', v: 5 }, { t: 'atk', v: 6 }] },
  snake: { name: '덩굴뱀', hp: 10, moves: [{ t: 'atk', v: 4 }, { t: 'multi', v: 2, n: 2 }], step: 1, chase: 4 },
  monkey: { name: '원숭이', hp: 8, moves: [{ t: 'atk', v: 3 }, { t: 'guard', v: 3 }, { t: 'multi', v: 2, n: 3 }], step: 2, chase: 3 },
  boss_flower: { name: '식인꽃', hp: 34, boss: true, moves: [{ t: 'atk', v: 6 }, { t: 'aoe', v: 3 }, { t: 'heal', v: 6 }, { t: 'atk', v: 7 }] },
  lslime: { name: '잎뭉치', hp: 10, moves: [{ t: 'atk', v: 4 }, { t: 'heal', v: 3 }, { t: 'atk', v: 5 }], step: 1, chase: 3 },
  scorpion: { name: '모래전갈', hp: 12, moves: [{ t: 'atk', v: 5 }, { t: 'guard', v: 5 }], step: 1, chase: 4 },
  vulture: { name: '독수리', hp: 9, moves: [{ t: 'multi', v: 3, n: 2 }, { t: 'atk', v: 4 }], step: 2, chase: 4, fly: true },
  boss_worm: { name: '모래벌레', hp: 40, boss: true, moves: [{ t: 'atk', v: 8 }, { t: 'aoe', v: 3 }, { t: 'guard', v: 8 }, { t: 'freeze' }] },
  wolf: { name: '얼음늑대', hp: 13, moves: [{ t: 'atk', v: 5 }, { t: 'multi', v: 3, n: 2 }], step: 2, chase: 4 },
  snowman: { name: '눈사람', hp: 15, moves: [{ t: 'guard', v: 6 }, { t: 'freeze' }, { t: 'atk', v: 5 }], step: 1, slow: true, chase: 3 },
  islime: { name: '얼음뭉치', hp: 14, moves: [{ t: 'guard', v: 5 }, { t: 'atk', v: 6 }, { t: 'aoe', v: 2 }], step: 1, chase: 3 },
  boss_queen: { name: '서리 여왕', hp: 46, boss: true, moves: [{ t: 'freeze' }, { t: 'aoe', v: 4 }, { t: 'atk', v: 8 }, { t: 'guard', v: 8 }] },
  fslime: { name: '불뭉치', hp: 14, moves: [{ t: 'atk', v: 5 }, { t: 'aoe', v: 2 }], step: 1, chase: 3 },
  salamander: { name: '도롱뇽', hp: 14, moves: [{ t: 'atk', v: 6 }, { t: 'heal', v: 5 }], step: 2, chase: 4 },
  boss_golem: { name: '용암 골렘', hp: 52, boss: true, moves: [{ t: 'atk', v: 9 }, { t: 'guard', v: 10 }, { t: 'aoe', v: 4 }, { t: 'atk', v: 10 }] },
  goat: { name: '뿔염소', hp: 16, moves: [{ t: 'atk', v: 6 }, { t: 'guard', v: 6 }], step: 2, chase: 3 },
  eagle: { name: '천둥새', hp: 12, moves: [{ t: 'multi', v: 3, n: 3 }, { t: 'atk', v: 5 }], step: 2, chase: 5, fly: true },
  boss_giant: { name: '바위 거인', hp: 60, boss: true, moves: [{ t: 'atk', v: 10 }, { t: 'aoe', v: 5 }, { t: 'guard', v: 10 }, { t: 'freeze' }, { t: 'atk', v: 11 }] },
};
// HTML판에는 없고 이 판에서 더한 적. 대조 테스트는 이들을 빼고 비교한다
export const ADDED = ['lslime', 'islime']
export const GEAR = [
  { name: '미착용', atk: 0, def: 0, skill: 0 }, { name: '루비 반지', atk: 1, def: 0, skill: 0 },
  { name: '철 팔찌', atk: 0, def: 1, skill: 0 }, { name: '바람 깃털', atk: 0, def: 0, skill: 1 },
]
export const ARMOR = [{ name: '여행복', hp: 0, mp: 0 }, { name: '누비 갑옷', hp: 3, mp: 0 }, { name: '별빛 망토', hp: 0, mp: 2 }]
// 전투에서 차례가 도는 빠르기 (4~7). 클수록 자주 행동한다
export const SPEED = { hero: 5, dan: 5, whi: 6, momo: 5, doto: 4, lulu: 4, sol: 5, kong: 6, star: 5 }
export const FOE_SPEED = { jelly: 4, bat: 6, boss_mush: 5, snake: 5, monkey: 6, boss_flower: 4, scorpion: 4, vulture: 6, boss_worm: 4, wolf: 6, snowman: 3, boss_queen: 5, fslime: 4, lslime: 4, islime: 4, salamander: 5, boss_golem: 3, goat: 5, eagle: 7, boss_giant: 4 }
// 마나 스킬: [이름, 마나, 설명]
export const SPELLS = {
  hero: ['별빛 베기', 3, '눈 + 힘 + 3 피해 · 방어 무시'], dan: ['수호의 맹세', 2, '파티 막기 +6 · 공격 대신 받기'], momo: ['별비', 3, '살아 있는 동료 모두 체력 +4'],
}
export const spell = id => SPELLS[id] || ['집중 타격', 2, '눈 + 힘 + 2 피해']
// 연계: 바로 앞에 행동한 동료가 다음 동료에게 남기는 것. kind는 효과가 붙는 행동
export const CHAIN = {
  hero: { name: '틈 벌리기', kind: 'atk', dmg: 1, pierce: true }, dan: { name: '방패 엄호', kind: 'block', block: 3 }, momo: { name: '마력 공명', kind: 'any', mp: 2 },
  whi: { name: '약점 표시', kind: 'atk', dmg: 3 }, doto: { name: '기세', kind: 'roll', die: 1 }, lulu: { name: '든든한 등', kind: 'any', hp: 3 },
  sol: { name: '박자 맞추기', kind: 'both', dmg: 2, block: 2 }, kong: { name: '주머니 챙기기', kind: 'any', refund: true }, star: { name: '별의 인도', kind: 'roll', slow: true },
}
export const ITEMS = {
  weight: { name: '무게추', price: 6, desc: '다음 게이지를 아주 느리게 해요' }, knife: { name: '조각칼', price: 5, desc: '방금 나온 눈을 1 올리거나 내려요' },
  cdie: { name: '별자리 주사위', price: 0, desc: '주머니를 쓰지 않고 굴려요. 전투에선 어떤 눈이든 특기, 이동은 +1걸음' }, potion: { name: '물약', price: 4, desc: '한 명의 체력을 6 채워요 (쓰러진 동료도)' },
}
// 지역. terrain은 자유 탐험 지도를 만들 때 지형이 섞이는 비율, floors는 자유 탐험의 층
export const ZONES = [
  { id: 'meadow', name: '버섯 초원', foes: ['jelly', 'bat'], boss: 'boss_mush', terrain: { rock: .06, bush: .06 } },
  { id: 'jungle', name: '덩굴 정글', foes: ['snake', 'monkey', 'lslime'], boss: 'boss_flower', terrain: { rock: .05, bush: .22 } },
  { id: 'canyon', name: '바람 협곡', foes: ['scorpion', 'vulture'], boss: 'boss_worm', terrain: { rock: .05, gaps: 2 } },
  { id: 'frost', name: '서리 동굴', foes: ['wolf', 'snowman', 'islime'], boss: 'boss_queen', terrain: { rock: .07, ice: .2 } },
  { id: 'lava', name: '용암 화산', foes: ['fslime', 'salamander'], boss: 'boss_golem', terrain: { rock: .06, lava: .14 } },
  { id: 'mountain', name: '천둥 산', foes: ['goat', 'eagle'], boss: 'boss_giant', terrain: { rock: .13, climb: .12, fog: true } },
]
// 스테이지. k=지역, need=먼저 깨야 하는 곳, x·y=세계 지도 위치(%), fl=자유 탐험 층, rule=특별 규칙
//  gold 동전 많음 / swarm 적 많음 (calm이 있으면 한 층의 적과 둥지에서 나오는 수를 그만큼으로 묶고 '적이 많아요'를 달지 않는다) / dark 시야 -1 / stars 별 하나 더 / spring 샘 더
export const STAGES = {
  '0-1': { k: 0, name: '가시덤불', need: [], x: 31, y: 93, tutorial: true, fl: [{ fixed: ['   E   ', '  ,.,  ', ' ,.*., ', '.,#.#,.', '..,.,..', ' $.... ', '   S   '], need: 1, foes: [['jelly', 4, 3]] }] },
  '1-1': { k: 0, name: '돌다리', need: ['0-1'], x: 50, y: 89, fl: [{ fixed: [' *.E ', '$.?.T', '.#.#.', 'T.$.,', ' .S. '], need: 1, foes: [['jelly', 1, 0]] }] },
  '1-2': { k: 0, name: '왕버섯 숲', need: ['1-1'], boss: true, x: 50, y: 80, fl: [{ n: 7, shape: 'diamond' }] },
  '2-1': { k: 1, name: '덩굴 입구', need: ['1-2'], x: 25, y: 66, fl: [{ n: 7, shape: 'square' }] },
  '2-2': { k: 1, name: '가시 덤불길', need: ['2-1'], x: 10, y: 58, fl: [{ n: 9, shape: 'cross' }], ter: { bush: .34 }, rule: 'gold' },
  '2-3': { k: 1, name: '식인꽃 정원', need: ['2-1'], boss: true, x: 28, y: 51, fl: [{ n: 9, shape: 'cross' }, { n: 9, shape: 'diamond' }], rule: 'swarm', calm: { foes: 2, nest: 1 } },
  '3-1': { k: 2, name: '협곡 어귀', need: ['1-2'], x: 75, y: 66, fl: [{ n: 9, shape: 'triangle' }], ter: { gaps: 1 } },
  '3-2': { k: 2, name: '흔들다리 길', need: ['3-1'], x: 90, y: 58, fl: [{ n: 11, shape: 'lightning' }], ter: { gaps: 3 }, rule: 'dark' },
  '3-3': { k: 2, name: '모래벌레 굴', need: ['3-1'], boss: true, x: 72, y: 51, fl: [{ n: 11, shape: 'lightning' }, { n: 11, shape: 'hourglass' }], rule: 'swarm', calm: { foes: 2, nest: 1 } },
  '4-1': { k: 3, name: '얼음 입구', need: ['2-3', '3-3'], x: 50, y: 43, fl: [{ n: 11, shape: 'diamond' }] },
  '4-2': { k: 3, name: '거울 빙판', need: ['4-1'], x: 84, y: 37, fl: [{ n: 11, shape: 'ring' }], ter: { ice: .4 }, rule: 'stars' },
  '4-3': { k: 3, name: '서리 여왕의 방', need: ['4-1'], boss: true, x: 52, y: 32, fl: [{ n: 13, shape: 'ring' }, { n: 13, shape: 'cross' }] },
  '5-1': { k: 4, name: '화산 기슭', need: ['4-3'], x: 27, y: 27, fl: [{ n: 11, shape: 'hourglass' }], ter: { lava: .1 } },
  '5-2': { k: 4, name: '불꽃 강', need: ['5-1'], x: 10, y: 19, fl: [{ n: 13, shape: 'lightning' }], ter: { lava: .24 }, rule: 'spring' },
  '5-3': { k: 4, name: '골렘의 둥지', need: ['5-1'], boss: true, x: 33, y: 17, fl: [{ n: 13, shape: 'lightning' }, { n: 13, shape: 'triangle' }], rule: 'swarm', calm: { foes: 2, nest: 1 } },
  '6-1': { k: 5, name: '안개 능선', need: ['5-3'], x: 70, y: 14, fl: [{ n: 13, shape: 'triangle' }], rule: 'dark' },
  '6-2': { k: 5, name: '천둥 절벽', need: ['6-1'], x: 90, y: 7, fl: [{ n: 15, shape: 'lightning' }], ter: { climb: .2 }, rule: 'stars' },
  '6-3': { k: 5, name: '거인의 봉우리', need: ['6-1'], boss: true, x: 52, y: 5, fl: [{ n: 15, shape: 'lightning' }, { n: 15, shape: 'diamond' }], calm: { foes: 2, nest: 1 } },
}
// 처음 깨면 합류하는 동료 (단단은 1-1을 깰 때, 모모는 1-2에 들어갈 때)
export const JOINS = { whi: '2-1', kong: '3-1', doto: '2-2', sol: '4-1', lulu: '5-1', star: '6-1' }
export const TALES = { '1-2': 'chapter1', '6-3': 'trail' }
// 사건 판정: min 눈+재주가 이 이상 / max 눈-재주가 이 이하 / even 짝수
export const EVENTS = [
  { id: 'fairy', title: '요정의 수수께끼', text: '"짝수를 보여 주면 선물을 줄게!"', check: { even: true }, reward: 'item' },
  { id: 'bridge', title: '흔들다리', text: '낡은 다리가 삐걱거려요.', check: { min: 4 }, reward: 'potion', dmg: 2 },
  { id: 'sleep', title: '잠든 적', text: '살금살금 지나가야 해요.', check: { max: 2 }, reward: 'item', fight: true },
  { id: 'pool', title: '반짝이는 웅덩이', text: '맑은 물이 고여 있어요. 마셔 볼까요?' },
  { id: 'mole', title: '두더지 상인', text: '"체력 2를 내면 조각칼을 줄게."' },
  { id: 'star', title: '떨어진 별', text: '풀숲에 반짝이는 별 조각이 떨어져 있어요.' },
  { id: 'purse', title: '잃어버린 지갑', text: '누군가 떨어뜨린 지갑이에요.' },
]
