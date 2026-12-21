// Publishing → "Gati për lansim": what to fill in before the shop opens for customers, with a link to the screen of
// each item, and the switch that opens it. The list starts closed. While settings.demoMode is on (undefined = on) the
// shop carries one short "presentation version" note in the footer and beside orders that no channel receives.
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { CircleCheck, CircleDashed, Rocket, Undo2 } from 'lucide-react';
import { Card, confirmDialog } from '@/admin/components/kit';
import { Button } from '@/components/ui/Button';
import { defineDict, interpolate, useDict } from '@/i18n';
import { useDb } from '@/store/db';
import type { Product, Settings } from '@/lib/types';
import { isFilled } from '@/lib/utils';

const en = {
  title: 'Ready to launch', desc: 'What to fill in before the shop opens for customers. Each item opens the screen where you do it.',
  show: 'Show the list', hide: 'Hide the list',
  progress: '{n} of {total} required items ready', required: 'Required', recommended: 'Recommended', fix: 'Fill in', ready: 'Ready', missing: 'Missing',
  phone: 'Real phone number', phone_d: 'Shown in Contact and in orders.',
  email: 'Real e-mail address', email_d: 'For questions, invoices and quotes.',
  address: 'Shop address', address_d: 'For pickup, service and invoices.',
  channel: 'Order channel or WhatsApp', channel_d: 'Without one, orders stay in the customer’s browser and never reach you.',
  offers: 'Approved offers', offers_d: '{n} products still have an old price that needs approval.', offers_ok: 'Every discount uses approved prices.',
  tax: 'NUI and VAT number', tax_d: 'Printed on the invoices that the CMS creates.',
  payments: 'Payment methods', payments_d: 'Until one is on, the shop says the payment is agreed by phone.',
  social: 'Social profiles', social_d: 'Instagram, Facebook or LinkedIn. Without an address the icon stays hidden after launch.',
  demoOn: 'Presentation version: the shop carries one short note in the footer.',
  demoOff: 'The shop is open for customers.',
  off: 'Open for customers', on: 'Back to presentation version', blocked: 'Finish the required items first.',
  askTitle: 'Are the prices and the stock real?', askText: 'After the next publish, customers see every price, discount and stock level as a real offer from ITCOM. Continue only if the team has checked them.', askYes: 'Yes, they are checked',
  doneOff: 'The shop is open. Publish to show it to visitors.', doneOn: 'Presentation version is on. Publish to show it to visitors.',
};
const sq: typeof en = {
  title: 'Gati për lansim', desc: 'Çfarë plotësohet para se dyqani të hapet për blerësit. Çdo pikë hap faqen përkatëse.',
  show: 'Shfaq listën', hide: 'Mbyll listën',
  progress: '{n} nga {total} pikat e detyrueshme gati', required: 'E detyrueshme', recommended: 'E rekomanduar', fix: 'Plotëso', ready: 'Gati', missing: 'Mungon',
  phone: 'Numri real i telefonit', phone_d: 'Shfaqet te Kontakti dhe te porositë.',
  email: 'Email-i real', email_d: 'Për pyetje, fatura dhe oferta.',
  address: 'Adresa e dyqanit', address_d: 'Për marrje në dyqan, servis dhe fatura.',
  channel: 'Kanali i porosive ose WhatsApp', channel_d: 'Pa njërin prej tyre, porositë mbeten në shfletuesin e klientit dhe nuk ju arrijnë.',
  offers: 'Oferta të miratuara', offers_d: '{n} produkte kanë ende çmim të mëparshëm që pret miratim.', offers_ok: 'Çdo zbritje përdor çmime të miratuara.',
  tax: 'NUI dhe numri i TVSH-së', tax_d: 'Shfaqen në faturat që krijon CMS-i.',
  payments: 'Mënyrat e pagesës', payments_d: 'Derisa të aktivizohet një, dyqani thotë se pagesa konfirmohet me telefon.',
  social: 'Rrjetet sociale', social_d: 'Instagram, Facebook ose LinkedIn. Pa adresë, ikona fshihet pas lansimit.',
  demoOn: 'Version prezantues: dyqani ka vetëm një shënim të shkurtër te fundi i faqes.',
  demoOff: 'Dyqani është i hapur për blerësit.',
  off: 'Hape për blerësit', on: 'Ktheje në version prezantues', blocked: 'Plotësoni së pari pikat e detyrueshme.',
  askTitle: 'A janë reale çmimet dhe stoku?', askText: 'Pas publikimit të ardhshëm, klientët e shohin çdo çmim, zbritje dhe stok si ofertë reale të ITCOM. Vazhdoni vetëm nëse ekipi i ka kontrolluar.', askYes: 'Po, janë kontrolluar',
  doneOff: 'Dyqani u hap. Publikoni që ta shohin vizitorët.', doneOn: 'U kthye versioni prezantues. Publikoni që ta shohin vizitorët.',
};
const dict = defineDict({ me: en, sq, en });

const PLACEHOLDER = /plot[ëe]soni|X{3}|\.example\b/i;
const filled = (v?: string) => !!v?.trim() && !PLACEHOLDER.test(v);
const digits = (v?: string) => (v ?? '').replace(/\D/g, '');

export type LaunchKey = 'phone' | 'email' | 'address' | 'channel' | 'offers' | 'tax' | 'payments' | 'social';
export interface LaunchItem { key: LaunchKey; ok: boolean; required: boolean; to: string; n?: number }

export function launchItems(s: Settings, products: Product[]): LaunchItem[] {
  const demo = products.filter((p) => p.status === 'active' && (p as { itcom?: { deal?: { demo?: boolean } } }).itcom?.deal?.demo).length;
  return [
    { key: 'phone', required: true, to: '/admin/konfiguracija', ok: digits(s.phone).length >= 8 && !/0{6}$/.test(digits(s.phone)) },
    { key: 'email', required: true, to: '/admin/konfiguracija', ok: filled(s.email) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email) },
    { key: 'address', required: true, to: '/admin/konfiguracija', ok: filled(s.address) && s.address.trim() !== 'Adresa e dyqanit' },
    { key: 'channel', required: true, to: '#kanali', ok: /^https:\/\//.test(s.orderEndpoint ?? '') || digits(s.whatsapp).length >= 8 },
    { key: 'offers', required: true, to: '/admin/prodavnica/hot-deals', ok: demo === 0, n: demo },
    { key: 'tax', required: false, to: '/admin/konfiguracija', ok: isFilled(s.pib) && isFilled(s.pdv) },
    { key: 'payments', required: false, to: '/admin/konfiguracija/pagesat', ok: Object.values(s.payments ?? {}).some(Boolean) },
    { key: 'social', required: false, to: '/admin/konfiguracija', ok: !!(s.instagram || s.facebook || s.linkedin) },
  ];
}

export function LaunchCard({ canEdit }: { canEdit: boolean }) {
  const t = useDict(dict, 'admin');
  const settings = useDb((s) => s.settings);
  const products = useDb((s) => s.products);
  const updateSettings = useDb((s) => s.updateSettings);
  const items = launchItems(settings, products);
  const req = items.filter((i) => i.required);
  const n = req.filter((i) => i.ok).length;
  const ready = n === req.length;
  const demo = settings.demoMode !== false;

  const [open, setOpen] = useState(false);

  const toggle = async () => {
    if (demo && !(await confirmDialog({ title: t('askTitle'), text: t('askText'), confirmLabel: t('askYes'), danger: false }))) return;
    updateSettings({ demoMode: !demo });
    toast.success(demo ? t('doneOff') : t('doneOn'));
  };

  return (
    <Card title={t('title')} description={t('desc')} actions={<Button variant="outline" size="sm" shape="rounded" aria-expanded={open} aria-controls="launch-list" onClick={() => setOpen(!open)}>{open ? t('hide') : t('show')}</Button>}>
      <div id="launch-list" hidden={!open}>
      <p className="text-[13px] font-semibold text-ink" data-launch-progress>{interpolate(t('progress'), { n, total: req.length })}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas" aria-hidden="true"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${(n / req.length) * 100}%` }} /></div>
      <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
        {items.map((i) => {
          const text = i.key === 'offers' ? (i.ok ? t('offers_ok') : interpolate(t('offers_d'), { n: i.n ?? 0 })) : t(`${i.key}_d` as keyof typeof en);
          const cls = 'shrink-0 rounded-lg px-2.5 py-1 text-[13px] font-semibold text-ink ring-1 ring-line hover:bg-ink/[0.04]';
          return (
            <li key={i.key} className="flex items-center gap-3 px-3 py-2.5" data-launch={i.key} data-ok={i.ok}>
              {i.ok ? <CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> : <CircleDashed className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />}
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-ink">{t(i.key)} <span className="font-normal text-muted">· {i.ok ? t('ready') : i.required ? t('required') : t('recommended')}</span></span>
                <span className="block text-[13px] text-muted">{text}</span>
              </span>
              {!i.ok && (i.to.startsWith('#') ? <a href={i.to} onClick={(e) => { e.preventDefault(); document.querySelector(i.to)?.scrollIntoView({ behavior: 'smooth' }); }} className={cls}>{t('fix')}</a> : <Link to={i.to} className={cls}>{t('fix')}</Link>)}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant={demo ? 'primary' : 'outline'} icon={demo ? <Rocket className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />} disabled={!canEdit || (demo && !ready)} onClick={toggle}>
          {demo ? t('off') : t('on')}
        </Button>
        <span className="min-w-0 flex-1 text-[13px] text-muted">{demo ? t('demoOn') : t('demoOff')}{demo && !ready ? ` ${t('blocked')}` : ''}</span>
      </div>
      </div>
    </Card>
  );
}
