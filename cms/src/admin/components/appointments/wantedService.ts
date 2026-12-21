/** Service that best matches a request's text (ids from src/data/itcom-modules.ts). */
export function wantedService(text: string): string {
  if (/pastr|mir[ëe]mbajt|pluhur|clean|dust/i.test(text)) return 'sv-mirembajtje';
  if (/biznes|kompani|ofert[ëe]|konsult|business|company|quote/i.test(text)) return 'sv-konsulte';
  if (/montim|nd[ëe]rto|konfigur|assembl|build/i.test(text)) return 'sv-montim';
  return 'sv-diagnostikim';
}
