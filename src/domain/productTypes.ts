// Тип виробу визначає, які навички, перевірки й агент плагіна працюють з цим айтемом.
export interface ProductType { id: string; name: string; hint: string; enabled: boolean; ext: string; skills: string[]; checks: string[]; agent: string }
export const PRODUCT_TYPES: ProductType[] = [
  { id: 'shafa', name: 'Шафа', hint: 'розпашна або купе', enabled: true, ext: '.shafa.json', skills: ['proektuvannia', 'materialy', 'prysadka', 'rozkriy', 'roskhidnyky', 'zbirannia', 'vizualizatsiia', 'koshtorys'], checks: ['validate.py'], agent: 'shafa (оркестратор) і агенти з router.ts' },
  { id: 'tumba', name: 'Тумба', hint: 'пізніше', enabled: false, ext: '.tumba.json', skills: ['tumby'], checks: ['validate_korpus.py'], agent: 'конструктор тумб' },
  { id: 'kuhnia', name: 'Кухня', hint: 'пізніше', enabled: false, ext: '.kuhnia.json', skills: ['kukhni'], checks: ['validate_kitchen.py'], agent: 'конструктор кухонь' },
  { id: 'obshyvka', name: 'Обшивка інсталяції', hint: 'пізніше', enabled: false, ext: '.tumba.json', skills: ['tumby'], checks: ['validate_korpus.py'], agent: 'конструктор тумб' },
];
export const typeOf = (id: string) => PRODUCT_TYPES.find(t => t.id === id)!;
