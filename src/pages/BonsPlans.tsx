import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout from "@/components/Layout";
import PageHero from "@/components/PageHero";
import ListState from "@/components/ListState";
import { CardGridSkeleton } from "@/components/Loader";
import { useLanguage } from "@/contexts/LanguageContext";
import { Clock, MapPin, Tag, ArrowRight, LayoutGrid, BedDouble, CalendarClock, Plane, Loader2, type LucideIcon } from "lucide-react";
import { useDeals, type Deal } from "@/hooks/Usedeals";
import HotelPromoSection, { useHotelPromos } from "@/components/HotelPromoSection";
import { useNav } from "@/hooks/Usenav";

const CURRENCY: Record<string, string> = { EUR: "€", USD: "$" };
const amount = (n: number, cur: string) =>
  cur === "TND" ? `${n.toLocaleString("fr-FR")} TND` : `${n.toLocaleString("fr-FR")} ${CURRENCY[cur] ?? cur}`;


// The "Hôtels" tab is MyGo's live promotions; the other tabs are the agency's deal categories
const HOTELS = "hotels";
const typeIcon = (slug: string): LucideIcon =>
  slug === HOTELS ? BedDouble : /early/i.test(slug) ? CalendarClock : /voyage|circuit|omra|vol/i.test(slug) ? Plane : Tag;

function expiry(iso: string | null): string | null {
  if (!iso) return null;
  const end = new Date(`${iso}T23:59:59`);
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  if (days <= 1) return "Dernier jour";
  if (days <= 14) return `Dans ${days} jours`;
  return `Jusqu'au ${end.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
}

export default function BonsPlans() {
  const { lang } = useLanguage();
  const { categories, items, updatedAt, loading, error, retry } = useDeals(lang === "EN" ? "en" : "fr");
  const [params, setParams] = useSearchParams();

  const promos = useHotelPromos();
  const hotelsShown = !promos.failed && promos.hotels?.length !== 0; // loading or some promotions

  // ?offre=slug (lien du menu) : "hotels", une catégorie de la base, sinon tout
  const offre = params.get("offre") ?? "";
  // The menu lists every category, even one without offers yet: it still gets its tab (count 0) when chosen
  const navCategory = useNav().deal_categories.find((c) => c.slug === offre);
  const emptyChosen = navCategory && !categories.some((c) => c.slug === offre) ? [{ ...navCategory, count: 0 }] : [];
  const active = offre === HOTELS || categories.some((c) => c.slug === offre) || emptyChosen.length ? offre : "";
  const tabs = [
    { slug: "", name: "Tout", count: items.length + (promos.hotels?.length ?? 0) },
    ...(hotelsShown ? [{ slug: HOTELS, name: "Hôtels", count: promos.hotels?.length ?? null }] : []),
    ...categories,
    ...emptyChosen,
  ];
  const visible = useMemo(() => (active ? items.filter((d) => d.category === active) : items), [items, active]);
  const showDeals = active !== HOTELS;
  const showHotels = hotelsShown && (active === "" || active === HOTELS);
  // "Tout" with both kinds: side by side on large screens, headers on the same line
  const side = active === "" && showHotels && !loading && !error && visible.length > 0;
  const maxDiscount = useMemo(
    () =>
      Math.round(
        Math.max(0, ...items.map((d) => d.discount_percent ?? 0), ...(promos.hotels ?? []).map((h) => h.deal?.rate ?? 0))
      ),
    [items, promos.hotels]
  );

  const choose = (slug: string) => setParams(slug ? { offre: slug } : {}, { replace: true });
  const updated = updatedAt
    ? new Date(`${updatedAt}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })
    : null;

  return (
    <Layout>
      <PageHero
        compact
        title="Bons plans"
         badge={maxDiscount > 0 ? `Jusqu’à -${maxDiscount}%` : "Offres exclusives"}
        breadcrumb="Bons plans"
      />

      {/* Type selector: overlaps the hero, one tab per kind of deal */}
      <div className="relative z-10 mx-auto -mt-8 max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-1.5 shadow-[0_10px_40px_-12px_rgba(6,48,58,0.25)] ring-1 ring-gray-200/70">
          <div
            role="tablist"
            aria-label="Type de bon plan"
            className="flex min-w-0 flex-1 gap-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_88%,transparent)] [scrollbar-width:none] sm:[mask-image:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((t) => {
              const on = t.slug === active;
              const Icon = t.slug ? typeIcon(t.slug) : LayoutGrid;
              return (
                <button
                  key={t.slug || "all"}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => choose(t.slug)}
                  className={`flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7C95] ${
                    on ? "bg-[#064B5C] text-white shadow-sm" : "text-[#06303A] hover:bg-gray-50"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${on ? "text-[#F2B705]" : "text-[#0A7C95]"}`} aria-hidden="true" />
                  {t.name}
                  {t.count === null ? (
                    <Loader2 className="h-3 w-3 animate-spin opacity-60" aria-label="Chargement" />
                  ) : (
                    <span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>{t.count}</span>
                  )}
                </button>
              );
            })}
          </div>
          {updated && (
            <span className="hidden shrink-0 items-center gap-1.5 pr-3 text-xs text-gray-500 lg:inline-flex">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Mis à jour le {updated}
            </span>
          )}
        </div>
      </div>

      <div
        className={
          side
            ? "mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-10 sm:px-6 lg:px-8 lg:py-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] xl:gap-6"
            : ""
        }
      >
      {showDeals && (
      <section className={side ? "" : "pb-2 pt-10 lg:pt-12"}>
        <div className={side ? "" : "mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8"}>
          {loading ? (
            <CardGridSkeleton count={6} />
          ) : !error && visible.length === 0 && showHotels ? null : error || visible.length === 0 ? (
            <ListState
              error={!!error}
              onRetry={retry}
              icon={Tag}
              title="De nouveaux bons plans arrivent"
              text="Aucune offre n'est en cours pour le moment. Dites-nous ce que vous cherchez, nous vous préparons un tarif."
              contactSubject="general"
            />
          ) : (
            <>
            {side && (
              <div className="mb-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0A7C95]">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  Sélection de l'agence
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#06303A]">Offres Seif Tours</h2>
                <p className="mt-1 text-sm text-gray-500">Séjours et voyages négociés par notre équipe</p>
              </div>
            )}
            <ul className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 ${side ? "xl:grid-cols-1" : "xl:grid-cols-4"}`}>
              {visible.map((d: Deal) => {
                const end = expiry(d.valid_until);
                return (
                  <li key={d.id}>
                    <Link
                      to={d.to}
                      className="group flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#064B5C]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7C95] focus-visible:ring-offset-2"
                    >
                      <div className="skeleton relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-[#064B5C] to-[#0A7C95]">
                        {d.image_url && (
                          <img
                            src={d.image_url}
                            alt={d.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                        )}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#031E26]/70 to-transparent" />
                        {d.discount_label && (
                          <span className="absolute left-3 top-3 rounded-full bg-[#F2B705] px-3 py-1 text-sm font-extrabold text-[#06303A] shadow-lg">
                            {d.discount_label}
                          </span>
                        )}
                        {end && (
                          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#06303A]/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                            <Clock className="h-3 w-3 text-[#F2B705]" aria-hidden="true" />
                            {end}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-3.5">
                        <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#0A7C95]">
                          <Tag className="h-3 w-3" aria-hidden="true" /> {d.category_name}
                        </p>
                        <h3 className="mt-1 line-clamp-2 text-[15px] font-semibold text-[#06303A] transition-colors group-hover:text-[#0A7C95]">{d.title}</h3>
                        {(d.location || d.nights) && (
                          <p className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-gray-500">
                            {d.location && (<><MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {d.location}</>)}
                            {d.location && d.nights && <span className="mx-1" aria-hidden="true">•</span>}
                            {d.nights && <span>{d.nights} nuits</span>}
                          </p>
                        )}
                        {d.description && <p className="mt-2 line-clamp-2 text-sm text-gray-600">{d.description}</p>}

                        <div className="mt-auto pt-3">
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              {d.price != null ? (
                                <>
                                  {d.old_price && (
                                    <p className="flex items-center gap-2 text-xs">
                                      <span className="text-gray-400 line-through">{amount(d.old_price, d.currency)}</span>
                                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                                        -{amount(d.old_price - d.price, d.currency)}
                                      </span>
                                    </p>
                                  )}
                                  <p className="flex items-baseline gap-1 whitespace-nowrap">
                                    <span className="text-xl font-extrabold text-[#0A7C95]">{amount(d.price, d.currency)}</span>
                                    <span className="text-xs text-gray-500">/ pers.</span>
                                  </p>
                                </>
                              ) : (
                                <p className="text-lg font-extrabold text-[#0A7C95]">Prix sur devis</p>
                              )}
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-[#F28C0F] to-[#F2B705] px-3 py-2 text-[13px] font-bold text-[#06303A] shadow-md transition group-hover:brightness-105">
                              Profiter
                              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            </>
          )}
        </div>
      </section>
      )}

      {showHotels && <HotelPromoSection promos={promos} inline={side} limit={active === HOTELS ? 24 : side ? 6 : 8} />}
      </div>
    </Layout>
  );
}