// Klíčové termíny přihlášek pro nástup ve školním roce 2028/29 (přihlášky na podzim 2027 – zima 2028).
// Oficiální termíny pro tento cyklus ještě nejsou zveřejněné, proto jsou označené `estimate: true`
// a vycházejí z cyklu 2027 (`ref` = skutečný termín loni). Po zveřejnění je přepište a `estimate` smažte.
// `at` = čas uzávěrky v místním čase (UK / Irsko), `cz` = totéž v Praze (+1 h).

export const ENTRY_YEAR = 2028;

const UCAS_URL = 'https://www.ucas.com/undergraduate/applying-university/ucas-undergraduate-when-apply';
const UCAS_2027 = 'https://www.ucas.com/events/2027-entry-deadline-for-all-undergraduate-courses-except-those-with-a-15-october-deadline-475546';

export const KEY_DATES = [
  { id: 'ucas-open', system: 'UCAS', date: '2027-09-01', estimate: true, ref: '1. 9. 2026', label: 'UCAS: otevírá se odesílání přihlášek', url: UCAS_URL },
  { id: 'ucas-oxbridge', system: 'UCAS', date: '2027-10-15', at: '18:00', cz: '19:00', estimate: true, ref: '15. 10. 2026', label: 'UCAS: uzávěrka pro Oxford, Cambridge, medicínu, stomatologii a veterinu', note: 'Platí jen pro kurzy s uzávěrkou 15. října – ověřte u konkrétní školy.', url: UCAS_2027 },
  { id: 'ucas-main', system: 'UCAS', date: '2028-01-12', at: '18:00', cz: '19:00', estimate: true, ref: '13. 1. 2027 (2026: 14. 1.)', label: 'UCAS: hlavní uzávěrka (equal consideration)', note: 'Přesný den UCAS zveřejní – bývá středa v polovině ledna. Po uzávěrce škola přihlášku nemusí brát v úvahu.', url: UCAS_2027 },
  { id: 'ucas-last', system: 'UCAS', date: '2028-06-30', at: '18:00', cz: '19:00', estimate: true, ref: '30. 6. 2027', label: 'UCAS: poslední den pro podání přihlášky', url: 'https://www.ucas.com/events/2027-entry-undergraduate-applications-received-by-today-will-be-sent-to-universities-and-colleges-477541' },
  { id: 'cao-open', system: 'CAO', date: '2027-11-05', ref: '5. 11. 2026', label: 'CAO: otevírá se přihlašování', note: 'Datum uvádí časová osa na cao.ie.', url: 'https://www.cao.ie/?page=timetableevents&bb=importantdates' },
  { id: 'cao-early', system: 'CAO', date: '2028-01-20', at: '17:00', cz: '18:00', estimate: true, ref: '20. 1. 2027', label: 'CAO: zvýhodněný poplatek do', url: 'https://handbook.cao.ie/page/application-dates-and-fees' },
  { id: 'cao-main', system: 'CAO', date: '2028-02-01', at: '17:00', cz: '18:00', estimate: true, ref: '1. 2. 2027', label: 'CAO: hlavní uzávěrka, zdarma jde měnit pořadí voleb', url: 'https://handbook.cao.ie/page/timetable-of-events-2027' },
  { id: 'cao-amend', system: 'CAO', date: '2028-03-01', at: '17:00', cz: '18:00', ref: '1. 3. 2027', label: 'CAO: konec placené změny voleb', note: 'Datum uvádí časová osa na cao.ie.', url: 'https://www.cao.ie/?page=timetableevents&bb=importantdates' },
  { id: 'cao-late', system: 'CAO', date: '2028-05-01', at: '17:00', cz: '18:00', estimate: true, ref: '1. 5. 2027', label: 'CAO: pozdní přihláška (s vyšším poplatkem) do', url: 'https://handbook.cao.ie/page/late-applications' },
  { id: 'cao-mind', system: 'CAO', date: '2028-07-01', at: '17:00', cz: '18:00', estimate: true, ref: '1. 7. 2027', label: 'CAO: Change of Mind – konec úprav', note: 'Funguje zhruba od začátku května.', url: 'https://handbook.cao.ie/page/timetable-of-events-2027' },
];

/** Dní od `today` do `date` (záporné = už proběhlo). Obě hodnoty RRRR-MM-DD. */
export function daysUntil(date, today) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/** Výchozí položky checklistu podle skupiny přihlášek (UCAS / CAO / OTHER). */
export const DEFAULT_TASKS = {
  UCAS: [
    'Ověřit požadavky na IB a vybrat kurz',
    'Personal statement',
    'Reference od školy',
    'Predikované známky od školy',
    'Zaplatit poplatek UCAS',
    'Odeslat přihlášku přes UCAS',
    'Sledovat nabídku v UCAS Hub a odpovědět',
  ],
  CAO: [
    'Založit účet CAO',
    'Zařadit kurz mezi course choices (pořadí!)',
    'Doložit IB výsledky / predikce',
    'Zaplatit poplatek CAO',
    'Odeslat přihlášku do uzávěrky',
    'Případně upravit volby (Change of Mind)',
  ],
  OTHER: ['Ověřit podmínky a termíny přihlášky', 'Připravit podklady', 'Odeslat přihlášku'],
};
