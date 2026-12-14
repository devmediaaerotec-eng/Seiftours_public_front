import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Baby, Flame, Percent } from "lucide-react";
import HotelCard, { HotelCardSkeleton, type Hotel } from "@/components/HotelCard";
import { getHotelCatalog } from "@/lib/hotelCatalog";
import { mygoApi, extractSearchHotels, extractHotelId } from "@/lib/mygoApi";
import { isHotelPromo, toHotelDeal } from "@/lib/hotelDeals";
import { withMarkup } from "@/lib/Payment";
import { useBookingConfig } from "@/hooks/useBookingConfig";
import { addDays, fromISO, todayISO } from "@/lib/booking";

// Same stay as the Hotels page opens with (tomorrow, 3 nights, 2 adults): both share one CDN-cached search
const NIGHTS = 3;
const ADULTS = 2;

type Tab = "discount" | "child";

const day = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(fromISO(iso));

export interface HotelPromos {
  /** null while loading */
  hotels: Hotel[] | null;
  failed: boolean;
  checkIn: string;
  checkOut: string;
}

/** Live hotel promotions from MyGo (discounts and free children). */
export function useHotelPromos(): HotelPromos {
  const [checkIn] = useState(() => addDays(todayISO(), 1));
  const checkOut = addDays(checkIn, NIGHTS);
  const [hotels, setHotels] = useState<Hotel[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { hotels: catalog } = await getHotelCatalog();
      const byId = new Map(catalog.map((h: any) => [Number(h.Id), h]));
      const res = await mygoApi.sharedSearch([...byId.keys()], checkIn, checkOut, ADULTS);

      const promos: Hotel[] = [];
      for (const entry of extractSearchHotels(res)) {
        const id = extractHotelId(entry);
        const h: any = id !== null ? byId.get(id) : null;
        const { price, deal } = toHotelDeal(entry);
        if (!h || !(price && price > 0) || !isHotelPromo(deal)) continue;
        promos.push({
          id: String(h.Id),
          name: h.Name ?? "Hôtel",
          location: h.City?.Name ?? "Tunisie",
          image: h.Image,
          stars: h.Category?.Star ?? 3,
          features: (h.Facilities ?? []).map((f: any) => f?.Title).filter(Boolean),
          price,
          deal,
        });
      }
      if (!cancelled) setHotels(promos);
    })().catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [checkIn, checkOut]);

  return { hotels, failed, checkIn, checkOut };
}

/** The Bons plans hotel section: biggest discounts or free children, `limit` cards. */
export default function HotelPromoSection({ promos, limit = 8 }: { promos: HotelPromos; limit?: number }) {
  const pricing = useBookingConfig();
  const { hotels, failed, checkIn, checkOut } = promos;
  const [tab, setTab] = useState<Tab>("discount");

  const discounts = useMemo(
    () => (hotels ?? []).filter((h) => h.deal?.rate).sort((a, b) => b.deal!.rate! - a.deal!.rate!),
    [hotels]
  );
  const freeChild = useMemo(() => (hotels ?? []).filter((h) => h.deal?.freeChild), [hotels]);
  const list = (tab === "discount" ? discounts : freeChild).slice(0, limit);
  const best = discounts[0]?.deal?.rate;

  // Nothing to promote (or MyGo unavailable): the page simply goes without this section
  if (failed || (hotels && hotels.length === 0)) return null;

  const customer = (supplierStay: number) => withMarkup(supplierStay, NIGHTS, pricing.markup);

  return (
    <section className="bg-gradient-to-b from-brand-50 to-white py-12 lg:py-16" aria-labelledby="hotel-promos">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Ventes flash hôtels
            </p>
            <h2 id="hotel-promos" className="mt-3 text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
              Bons plans hôtels{best ? <span className="text-red-500"> jusqu'à -{Math.round(best)} %</span> : null}
            </h2>
            <p className="mt-1.5 text-sm text-gray-600">
              Prix en direct pour {NIGHTS} nuits · {ADULTS} adultes, du {day(checkIn)} au {day(checkOut)}
            </p>
          </div>

          <Link
            to="/hotels-tunisie?promo=1"
            className="group inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:text-brand-800"
          >
            Voir toutes les promos
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Two views: biggest discounts first, or the hotels where a child stays free */}
        <div role="tablist" aria-label="Type d'offre" className="mt-6 flex w-full rounded-xl bg-white p-1 shadow-sm ring-1 ring-gray-200 sm:inline-flex sm:w-auto">
          {(
            [
              ["discount", "Remises", Percent, discounts.length],
              ["child", "Enfants gratuits", Baby, freeChild.length],
            ] as const
          ).map(([key, label, Icon, count]) => {
            const on = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(key)}
                className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold sm:flex-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  on ? (key === "discount" ? "bg-red-500 text-white" : "bg-emerald-600 text-white") : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
                {hotels && <span className={`text-xs ${on ? "text-white/80" : "text-gray-400"}`}>{count}</span>}
              </button>
            );
          })}
        </div>

        {/* Phone: one swipeable row · larger screens: a grid */}
        <ul className="-mx-4 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 xl:grid-cols-4">
          {hotels === null
            ? Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="w-[82%] shrink-0 snap-start sm:w-auto">
                  <HotelCardSkeleton />
                </li>
              ))
            : list.map((h) => (
                <li key={h.id} className="w-[82%] shrink-0 snap-start sm:w-auto">
                  <HotelCard
                    hotel={{
                      ...h,
                      price: customer(h.price as number),
                      oldPrice: h.deal?.oldPrice ? customer(h.deal.oldPrice) : undefined,
                      nights: NIGHTS,
                    }}
                    searchParams={{ checkIn, checkOut, adults: ADULTS, children: 0 }}
                  />
                </li>
              ))}
        </ul>
      </div>
    </section>
  );
}
