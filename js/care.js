'use strict';
// ---------- 소재별 관리법 (관리법 탭 · 옷 고치기 창의 안내) + 케어라벨 사진으로 채우기 ----------
// 일반적인 기준이에요. 옷에 붙은 케어라벨과 다르면 라벨을 따라요.
// wash = 그 소재를 고르면 세탁법 칸에 미리 넣는 값 (WASHES 중 하나, 이미 고른 값은 안 바꿈)
const CARE = [
  { name: '면', wash: '세탁기 (일반)',
    w: '세탁기로 빨아요. 진한 색은 뒤집어서 비슷한 색끼리, 찬물이나 미지근한 물로.', d: '뜨거운 건조기는 줄어들 수 있어요. 널어 말리거나 낮은 온도로.',
    s: '개거나 걸어서. 완전히 마른 뒤 넣어요.', c: '흰 옷과 진한 색 옷은 따로 빨아요.' },
  { name: '린넨', wash: '세탁기 (울 코스·세탁망)',
    w: '찬물에 손세탁하거나 세탁망에 넣어 약한 코스로.', d: '건조기는 피하고, 털어서 모양을 잡아 그늘에 널어요.',
    s: '걸어서 보관해요. 접으면 주름이 깊게 남아요.', c: '덜 말랐을 때 다리면 주름이 잘 펴져요.' },
  { name: '울', wash: '드라이클리닝',
    w: '드라이클리닝이 기본이에요. 물세탁 표시가 있으면 울 세제로 찬물 손세탁.', d: '비틀어 짜지 말고 수건으로 눌러 물기를 빼서 평평하게 뉘어 말려요.',
    s: '니트는 개어서, 코트·재킷은 어깨가 넓은 옷걸이에. 방충제를 같이 넣어요.', c: '뜨거운 물과 건조기는 줄어들고 뻣뻣해져요. 입은 뒤 하루는 쉬게 해요.' },
  { name: '캐시미어', wash: '드라이클리닝',
    w: '드라이클리닝, 또는 울 세제로 찬물에 짧게 손세탁.', d: '수건으로 눌러 물기를 빼고 평평하게 뉘어 그늘에서.',
    s: '개어서 보관하고 방충제를 넣어요. 걸면 늘어져요.', c: '보풀은 뜯지 말고 보풀 제거기나 빗으로 정리해요.' },
  { name: '실크', wash: '드라이클리닝',
    w: '드라이클리닝이 안전해요. 물세탁 표시가 있으면 중성세제로 찬물에 짧게 손세탁.', d: '비틀지 말고 그늘에서. 햇빛에 색이 바래요.',
    s: '걸어서, 향수·땀이 묻은 채로 두지 않아요.', c: '물 얼룩이 남기 쉬워요. 다림질은 뒤집어 낮은 온도로.' },
  { name: '폴리에스터', wash: '세탁기 (일반)',
    w: '세탁기로 빨아요. 미지근한 물, 일반 코스.', d: '금방 말라요. 건조기는 낮은 온도로.',
    s: '걸거나 개어서. 주름이 잘 안 가요.', c: '높은 온도의 다리미에 녹거나 번들거려요. 기름 얼룩은 빨리 지워요.' },
  { name: '나일론', wash: '세탁기 (일반)',
    w: '세탁기 약한 코스, 찬물이나 미지근한 물.', d: '그늘에 널어요. 열에 약해서 건조기는 낮은 온도로만.',
    s: '걸거나 개어서.', c: '햇빛에 오래 두면 누렇게 변할 수 있어요.' },
  { name: '레이온 (비스코스)', wash: '손세탁',
    w: '찬물에 살살 손세탁하거나 드라이클리닝. 젖으면 약해져요.', d: '비틀어 짜지 말고 모양을 잡아 널어요. 건조기는 피해요.',
    s: '걸어서.', c: '물세탁하면 줄어들기 쉬워요. 모달·텐셀(리오셀)은 조금 더 튼튼하지만 같은 식으로 다뤄요.' },
  { name: '아크릴', wash: '세탁기 (울 코스·세탁망)',
    w: '세탁망에 넣어 약한 코스, 미지근한 물.', d: '평평하게 뉘어 말려요. 열에 늘어나거나 변형돼요.',
    s: '개어서.', c: '보풀과 정전기가 잘 생겨요. 뒤집어 빨면 덜해요.' },
  { name: '데님', wash: '세탁기 (일반)',
    w: '뒤집어서 찬물로, 비슷한 색끼리. 자주 빨지 않아도 돼요.', d: '널어 말려요. 건조기는 줄어들고 색이 빠져요.',
    s: '개거나 걸어서.', c: '처음 몇 번은 물이 빠지니 따로 빨아요.' },
  { name: '니트 (혼방)', wash: '세탁기 (울 코스·세탁망)',
    w: '세탁망에 넣어 울 코스, 또는 찬물 손세탁. 울이 많이 섞였으면 울처럼.', d: '평평하게 뉘어 말려요. 걸어 말리면 늘어져요.',
    s: '개어서 보관해요.', c: '혼용률에서 가장 약한 소재에 맞춰요.' },
  { name: '다운 (패딩)', wash: '세탁기 (울 코스·세탁망)',
    w: '중성세제로 미지근한 물에 단독 세탁. 지퍼를 다 잠그고, 섬유유연제는 쓰지 않아요.', d: '낮은 온도 건조기에 테니스공 두세 개와 함께 돌리거나, 뉘어 말리며 두드려 털을 살려요.',
    s: '압축하지 말고 넉넉하게 걸어서.', c: '드라이클리닝은 털의 기름기를 빼서 보온력이 떨어질 수 있어요. 라벨을 먼저 봐요.' },
  { name: '가죽', wash: '물세탁 안 됨',
    w: '물세탁은 안 돼요. 마른 천으로 닦고, 얼룩은 가죽 전문 세탁에.', d: '젖었으면 마른 수건으로 눌러 닦고 그늘에서 천천히.',
    s: '통풍되는 곳에 넓은 옷걸이로. 비닐 커버는 씌우지 않아요.', c: '한 철에 한 번 가죽 크림을 발라 주면 갈라지지 않아요.' },
  { name: '스웨이드', wash: '물세탁 안 됨',
    w: '물세탁은 안 돼요. 전용 솔과 지우개로 결을 따라 털어요.', d: '젖었으면 문지르지 말고 눌러 닦은 뒤 그늘에서.',
    s: '통풍되는 곳에. 다른 옷에 눌리지 않게.', c: '입기 전에 방수 스프레이를 뿌려 두면 얼룩이 덜 져요.' },
  { name: '퍼·페이크 퍼', wash: '드라이클리닝',
    w: '진짜 모피는 모피 전문 세탁. 페이크 퍼는 라벨에 따라 찬물 손세탁이나 드라이클리닝.', d: '그늘에서 말리고 마른 뒤 결대로 빗어요. 열을 쓰지 않아요.',
    s: '눌리지 않게 넉넉히 걸어서.', c: '드라이어·건조기의 열에 털이 뭉쳐요.' },
];
const careOf = name => CARE.find(c => c.name === name) || null;
const careRows = c => [['세탁', c.w], ['건조', c.d], ['보관', c.s], ['주의', c.c]];

function renderCare() {
  const used = {};
  for (const it of items()) if (it.material) used[it.material] = (used[it.material] || 0) + 1;
  $('careList').replaceChildren(...CARE.map(c => {
    const n = used[c.name];
    return h('details', 'panel care', h('summary', null, h('b', null, c.name), n ? h('span', 'hint', `옷 ${n}벌`) : null),
      h('dl', 'care-dl', careRows(c).map(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
  }));
}

// ---------- 케어라벨 사진 → 소재·혼용률·세탁법 (Claude, 설정에 넣은 본인 API 키) ----------
// 요청은 브라우저에서 api.anthropic.com 으로 바로 가요 (서버 없음). 라벨 사진은 저장하지 않아요.
const AI_SDK = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@0.127.0/+esm'; // 처음 누를 때만 불러옴
const AI_MODEL = 'claude-opus-5-5';
const LABEL_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['material', 'blend', 'wash', 'note'],
  properties: {
    material: { type: 'string', enum: [...CARE.map(c => c.name), ''], description: '가장 많이 들어간 소재. 목록에 없거나 못 읽으면 빈 글' },
    blend: { type: 'string', description: "라벨에 적힌 혼용률 그대로, 예: '면 80% 폴리에스터 20%'. 없으면 빈 글" },
    wash: { type: 'string', enum: [...WASHES, ''], description: '세탁 기호에 맞는 세탁법. 못 읽으면 빈 글' },
    note: { type: 'string', description: '건조·다림질·표백 등 라벨의 나머지 표시를 한두 문장으로 (해요체). 없으면 빈 글' },
  },
};
async function readLabel(dataUrl) {
  const { default: Anthropic } = await import(AI_SDK);
  const client = new Anthropic({ apiKey: prefs.aiKey, dangerouslyAllowBrowser: true });
  const res = await client.beta.messages.create({
    model: AI_MODEL, max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: LABEL_SCHEMA } },
    system: '옷의 케어라벨(품질표시) 사진을 읽어 소재·혼용률·세탁법을 채워요. 사진에서 읽히는 것만 적고, 안 보이는 것은 지어내지 말고 빈 글로 둬요.',
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: dataUrl.split(',')[1] } },
      { type: 'text', text: '이 케어라벨을 읽어 주세요.' }] }],
  });
  return JSON.parse(res.content.find(b => b.type === 'text').text);
}
