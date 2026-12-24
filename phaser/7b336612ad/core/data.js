// 규칙 데이터. HTML판 v0.8.2에서 그대로 가져왔다 (tools/phaser-core-test.cjs 가 값이 같은지 확인한다).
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
  jelly: { name: '젤리', hp: 8, moves: [{ t: 'atk', v: 3 }, { t: 'guard', v: 4 }, { t: 'atk', v: 4 }], step: 1, slow: true, chase: 3 },
  bat: { name: '박쥐', hp: 6, moves: [{ t: 'multi', v: 2, n: 2 }, { t: 'atk', v: 3 }], step: 2, chase: 3, fly: true },
  boss_mush: { name: '왕버섯', hp: 26, boss: true, moves: [{ t: 'atk', v: 5 }, { t: 'aoe', v: 2 }, { t: 'guard', v: 5 }, { t: 'atk', v: 6 }] },
  snake: { name: '덩굴뱀', hp: 10, moves: [{ t: 'atk', v: 4 }, { t: 'multi', v: 2, n: 2 }], step: 1, chase: 4 },
  monkey: { name: '원숭이', hp: 8, moves: [{ t: 'atk', v: 3 }, { t: 'guard', v: 3 }, { t: 'multi', v: 2, n: 3 }], step: 2, chase: 3 },
  boss_flower: { name: '식인꽃', hp: 34, boss: true, moves: [{ t: 'atk', v: 6 }, { t: 'aoe', v: 3 }, { t: 'heal', v: 6 }, { t: 'atk', v: 7 }] },
  scorpion: { name: '모래전갈', hp: 12, moves: [{ t: 'atk', v: 5 }, { t: 'guard', v: 5 }], step: 1, chase: 4 },
  vulture: { name: '독수리', hp: 9, moves: [{ t: 'multi', v: 3, n: 2 }, { t: 'atk', v: 4 }], step: 2, chase: 4, fly: true },
  boss_worm: { name: '모래벌레', hp: 40, boss: true, moves: [{ t: 'atk', v: 8 }, { t: 'aoe', v: 3 }, { t: 'guard', v: 8 }, { t: 'freeze' }] },
  wolf: { name: '얼음늑대', hp: 13, moves: [{ t: 'atk', v: 5 }, { t: 'multi', v: 3, n: 2 }], step: 2, chase: 4 },
  snowman: { name: '눈사람', hp: 15, moves: [{ t: 'guard', v: 6 }, { t: 'freeze' }, { t: 'atk', v: 5 }], step: 1, slow: true, chase: 3 },
  boss_queen: { name: '서리 여왕', hp: 46, boss: true, moves: [{ t: 'freeze' }, { t: 'aoe', v: 4 }, { t: 'atk', v: 8 }, { t: 'guard', v: 8 }] },
  fslime: { name: '불꽃 슬라임', hp: 14, moves: [{ t: 'atk', v: 5 }, { t: 'aoe', v: 2 }], step: 1, chase: 3 },
  salamander: { name: '도롱뇽', hp: 14, moves: [{ t: 'atk', v: 6 }, { t: 'heal', v: 5 }], step: 2, chase: 4 },
  boss_golem: { name: '용암 골렘', hp: 52, boss: true, moves: [{ t: 'atk', v: 9 }, { t: 'guard', v: 10 }, { t: 'aoe', v: 4 }, { t: 'atk', v: 10 }] },
  goat: { name: '뿔염소', hp: 16, moves: [{ t: 'atk', v: 6 }, { t: 'guard', v: 6 }], step: 2, chase: 3 },
  eagle: { name: '천둥새', hp: 12, moves: [{ t: 'multi', v: 3, n: 3 }, { t: 'atk', v: 5 }], step: 2, chase: 5, fly: true },
  boss_giant: { name: '바위 거인', hp: 60, boss: true, moves: [{ t: 'atk', v: 10 }, { t: 'aoe', v: 5 }, { t: 'guard', v: 10 }, { t: 'freeze' }, { t: 'atk', v: 11 }] },
};
export const GEAR = [
  { name: '미착용', atk: 0, def: 0, skill: 0 }, { name: '루비 반지', atk: 1, def: 0, skill: 0 },
  { name: '철 팔찌', atk: 0, def: 1, skill: 0 }, { name: '바람 깃털', atk: 0, def: 0, skill: 1 },
]
export const ARMOR = [{ name: '여행복', hp: 0, mp: 0 }, { name: '누비 갑옷', hp: 3, mp: 0 }, { name: '별빛 망토', hp: 0, mp: 2 }]
// 직접 그린 지도:  .빈칸 S입구 E출구 B보스 T보물 X함정 W샘 ?사건 *별조각 N둥지 $동전 +약초 R갇힌 동료
//  #바위 ~협곡 =다리 ,덤불(2걸음) ^오르막(2걸음) i빙판(0걸음) l용암(지나가면 다침) 공백=판 밖
export const STAGES = {
  '0-1': {
    zone: 'meadow', name: '가시덤불', need: 1, foes: [['jelly', 4, 3]], foeKinds: ['jelly', 'bat'], tutorial: true,
    map: ['   E   ', '  ,.,  ', ' ,.*., ', '.,#.#,.', '..,.,..', ' $.... ', '   S   '],
  },
}
