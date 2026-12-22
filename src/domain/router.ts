// Хто потрібен для завдання зі шафою. Рішення приймають правила, а не ШІ: так дешевше й завжди однаково.
export type AgentId = 'pomichnyk' | 'skhemnyk' | 'zamirnyk' | 'konstruktor' | 'materialist' | 'prysadnyk' | 'rozkriinyk' | 'zbyralnyk' | 'koshtorysnyk' | 'vizualizator' | 'kontroler';
export interface AgentInfo { id: AgentId; name: string; task: string; model: 'haiku' | 'sonnet' | 'opus'; edits: boolean; facts: string }
export const AGENTS: AgentInfo[] = [
  { id: 'pomichnyk', name: 'Помічник', task: 'одна швидка заміна: сам вибирає й міняє', model: 'haiku', edits: true, facts: 'shvydko' },
  { id: 'zamirnyk', name: 'Замірник', task: 'фото й ескізи → розміри ніші, розетки', model: 'sonnet', edits: true, facts: 'zamiry' },
  { id: 'konstruktor', name: 'Конструктор', task: 'секції, полиці, шухляди, двері', model: 'sonnet', edits: true, facts: 'konstruktsiia' },
  { id: 'materialist', name: 'Матеріаліст', task: 'плити, завіси, ручки, наповнення, ціни ВіЯру', model: 'sonnet', edits: true, facts: 'materialy' },
  { id: 'prysadnyk', name: 'Присадник', task: 'отвори, відступи, паспорти фурнітури', model: 'sonnet', edits: true, facts: 'prysadka' },
  { id: 'rozkriinyk', name: 'Розкрійник', task: 'листи, залишки, дешевший розкрій', model: 'haiku', edits: false, facts: 'rozkrii' },
  { id: 'zbyralnyk', name: 'Збиральник', task: 'гайд, пакети, що збирати в майстерні', model: 'haiku', edits: false, facts: 'haid' },
  { id: 'koshtorysnyk', name: 'Кошторисник', task: 'ціна, маржа, пропозиція клієнту', model: 'haiku', edits: false, facts: 'tsina' },
  { id: 'vizualizator', name: 'Візуалізатор', task: 'опис для рендера, інтер’єр, відео', model: 'haiku', edits: false, facts: 'vyhliad' },
  { id: 'skhemnyk', name: 'Схемник', task: 'читає схему виробника → картка монтажу', model: 'sonnet', edits: false, facts: 'montazh' },
  { id: 'kontroler', name: 'Контролер', task: 'незалежна перевірка перед видачею', model: 'opus', edits: false, facts: 'perevirka' },
];
export const agent = (id: AgentId) => AGENTS.find(a => a.id === id)!;
const RULES: [AgentId, RegExp][] = [
  ['zamirnyk', /замір|заміри|поміря|ескіз|лазер|ніш[аіу] .*фото|фото .*ніш|з фото|по фото|розетк|нахил|криві стін|стін[аи] кри/],
  ['konstruktor', /спроєкт|спроект|компонов|секці|полиц|шухляд|вішан|штанг|розташ|перестав|наповнен|варіант|двер|купе|антресол|ширш|вужч|вищ|нижч|глибш|зручн|влізе|вмістит/],
  ['materialist', /матеріал|дсп|лдсп|плит|декор|колір|кольор|текстур|фурнітур|завіс|петл|ручк|напрямн|доводчик|демпфер|заглушк|кошик|брючниц|органайзер|blum|hettich|muller|vibo|віяр|viyar|каталог|дешевш\S* (матер|фурн|плит)|аналог/],
  ['prysadnyk', /присад|отвор|отвір|свердл|чашк|планк|відступ|tip-?on|push|паспорт|полицетримач|перетина/],
  ['rozkriinyk', /розкр|лист|залишк|обрізк|порізк|пропил/],
  ['zbyralnyk', /гайд|інструкц|збира|зібра|монтаж|пакет|наклейк|маркув|розхідник/],
  ['koshtorysnyk', /ціна|ціну|ціни|цін[іо]|кошторис|маржа|націнк|знижк|бюджет|комерц|пропозиц|рахунок|собіварт|здешев/],
  ['vizualizator', /рендер|візуал|картинк|інтер'?єр|відео|презентац|instagram|інстаграм|пост |пости|фотореал/],
  ['kontroler', /перевір|контрол|помилк|готов\S* до виробн|перед (замовл|видач|порізк)|все правильно|усе правильно/],
];
/** Документи робить програма сама. Агент потрібен, лише коли просять щось змінити або оцінити. */
const DOC = /^(роздрук|друк|скач|завантаж|вивантаж|експорт|покажи|дай|відкрий)\S*\s.*(гайд|присадк|карт|наклейк|розкр|dxf|деталі|деталюван|кошторис|ціну|pdf|sketchup|autocad)/;
export interface Route { mode: 'script' | 'agents'; steps: { agent: AgentId; model: string; why: string }[]; note: string }
export function route(text: string, o: { photos?: boolean; understood?: boolean } = {}): Route {
  const s = text.toLowerCase().replace(/[’`]/g, "'").trim();
  if (o.understood) return { mode: 'script', steps: [], note: 'Просту зміну виконує програма.' };
  const change = /зміни|замін|дода|прибер|зроби|підбер|порад|дешевш|краще|оптим|спроєкт|спроект|перевір/.test(s);
  if (DOC.test(s) && !change) return { mode: 'script', steps: [], note: 'Документ формує програма, ШІ не потрібен.' };
  if (/навчи|схем[ау] монтаж|картк[ау] монтаж|як (його |її )?(монтува|встанов|кріпи)/.test(s) && /\d{4,7}|viyar\.ua/.test(s)) return { mode: 'agents', steps: [{ agent: 'skhemnyk', model: agent('skhemnyk').model, why: 'схема товару' }], note: '' };
  const full = /під ключ|повний проєкт|повністю|від замір\S* до|весь проєкт|всю шафу|нова шафа|нову шафу/.test(s), hit = new Map<AgentId, string>();
  for (const [id, re] of RULES) { const m = s.match(re); if (m) hit.set(id, `«${m[0]}»`) }
  if (o.photos && !hit.has('vizualizator')) hit.set('zamirnyk', 'є фото');
  if (full) { hit.set('konstruktor', hit.get('konstruktor') || 'повний проєкт'); hit.set('materialist', hit.get('materialist') || 'повний проєкт'); for (const x of ['rozkriinyk', 'zbyralnyk', 'koshtorysnyk'] as const) hit.delete(x) }
  // «відступ завіси», «отвори під ручки» — це присадка, а не вибір фурнітури
  if (hit.has('prysadnyk') && hit.has('materialist') && !/замін|вибер|підбер|каталог|дешевш|аналог|ціна/.test(s)) hit.delete('materialist');
  // друкувати нема чого міняти: «здешеви» — це матеріали й розкрій, рахує потім програма
  if (/здешев|дешевш/.test(s)) { hit.set('materialist', hit.get('materialist') || 'здешевлення'); hit.set('rozkriinyk', hit.get('rozkriinyk') || 'здешевлення'); hit.delete('koshtorysnyk') }
  if (hit.has('konstruktor') && /фото|замір/.test(s) && !/секці|полиц|шухляд|спроєкт|спроект|компонов|наповнен|варіант/.test(s)) hit.delete('konstruktor');
  // «підбери кошик у першу секцію»: секція тут лише місце
  if (hit.has('materialist') && hit.has('konstruktor') && !full && !/полиц|шухляд|вішан|штанг|компонов|спроєкт|спроект|переста|двер|секці[йю] (більше|менше)/.test(s)) hit.delete('konstruktor');
  if (/^перевір/.test(s)) for (const id of [...hit.keys()]) if (id !== 'kontroler') hit.delete(id);
  const ask = /^(як|який|яка|яке|які|чому|скільки|навіщо|поясни|що|чи)(\s|$)/.test(s) && !/зміни|замін|дода|прибер|зроби|підбер/.test(s);
  if (!hit.size) hit.set('konstruktor', 'завдання без ключових слів');
  // одна коротка дія — помічник робить сам; нову помилку рушій не запише, тож контролер зайвий
  if (!ask && !full && !o.photos && s.length < 90 && /^(заміни|зміни|постав|прибери|додай|зроби|візьми|поміняй)/.test(s) && !/щоб|варіант|порад|здешев|дешевше$|усе|всю|перетина|виправ/.test(s) && [...hit.keys()].every(id => id === 'konstruktor' || id === 'materialist')) return { mode: 'agents', steps: [{ agent: 'pomichnyk', model: agent('pomichnyk').model, why: 'одна коротка дія' }], note: '' };
  if (!ask && [...hit.keys()].some(id => agent(id).edits)) hit.set('kontroler', hit.get('kontroler') || 'були зміни');
  const steps = AGENTS.filter(a => hit.has(a.id)).map(a => ({ agent: a.id, model: a.model, why: hit.get(a.id)! }));
  return { mode: 'agents', steps, note: steps.length > 4 ? 'Завдання широке: спершу погодьте з власником, що робити зараз.' : '' };
}
