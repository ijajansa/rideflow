import { Link, router, usePage } from '@inertiajs/react';
import { Bell, Bike, CalendarCheck, Car, HandCoins, Headset, Home, LogOut, Mail, MapPin, Phone, ShieldCheck, Tag, Truck, UserRound, Wallet, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { Flash, Logo } from '@/components/rideflow-ui';
import type { SharedProps } from '@/types';

interface NavProps { cities: string[]; categories: { id: number; name: string; vehicle_type?: string }[] }

export default function PublicLayout({ children }: { children: ReactNode }) {
    const page = usePage<SharedProps>();
    const { auth, settings } = page.props;
    const nav = (page.props.nav ?? { cities: [], categories: [] }) as NavProps;
    const user = auth.user;
    const url = page.url;
    const panelHome = !user ? '/login' : user.role === 'superadmin' ? '/admin' : user.role === 'customer' ? '/my/bookings' : '/panel';
    const linkCls = 'whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold text-slate-700 transition hover:bg-blue-50 hover:text-[#0047ab]';

    const mobileTabs = user?.role === 'customer'
        ? [
            { href: '/', label: 'Home', icon: Home, active: url === '/' },
            { href: '/?vehicle=bike#bikes', label: 'Bikes', icon: Bike, active: url.includes('vehicle=bike') },
            { href: '/buy', label: 'Buy/Sell', icon: HandCoins, active: url.startsWith('/buy') || url.startsWith('/sell') || url.startsWith('/my/listings') || url.startsWith('/my/offers') },
            { href: '/my/bookings', label: 'Bookings', icon: CalendarCheck, active: url.startsWith('/my/bookings') },
            { href: '/my/profile', label: 'Account', icon: UserRound, active: url.startsWith('/my/profile') || url.startsWith('/my/documents') },
        ]
        : [
            { href: '/', label: 'Home', icon: Home, active: url === '/' },
            { href: '/?vehicle=bike#bikes', label: 'Bikes', icon: Bike, active: url.includes('vehicle=bike') },
            { href: '/buy', label: 'Buy/Sell', icon: HandCoins, active: url.startsWith('/buy') || url.startsWith('/sell') },
            { href: '/book-service', label: 'Service', icon: Wrench, active: url.startsWith('/book-service') },
            { href: user ? panelHome : '/login', label: user ? 'My panel' : 'Login', icon: UserRound, active: url.startsWith('/login') },
        ];

    return (
        <div className="min-h-screen bg-[#f6f9fd] pb-[68px] text-[#001233] sm:pb-0">
            <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/92 shadow-[0_1px_12px_rgba(0,18,51,.05)] backdrop-blur-xl">
                <div className="rfx-wrap flex items-center justify-between gap-3 py-3">
                    <Logo />
                    <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
                        <a href="/?vehicle=bike#bikes" className={linkCls}>Bikes</a>
                        <a href="/?vehicle=car#bikes" className={`${linkCls} inline-flex items-center gap-1.5`}><Car className="h-4 w-4" /> Cars</a>
                        <a href="/#categories" className={`${linkCls} hidden 2xl:block`}>Categories</a>
                        <a href="/#cities" className={`${linkCls} hidden 2xl:block`}>Cities</a>
                        <a href="/#how" className={`${linkCls} hidden xl:block`}>How it works</a>
                        <Link href="/book-service" className={`${linkCls} hidden items-center gap-1.5 xl:inline-flex`}><Wrench className="h-4 w-4" /> Book a Service</Link>
                        <Link href="/buy" className={`${linkCls} inline-flex items-center gap-1.5 ${url.startsWith('/buy') ? 'bg-blue-50 !text-[#0047ab]' : ''}`}><HandCoins className="h-4 w-4" /> Buy / Sell</Link>
                        <Link href="/sell" className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400 px-4 py-2 text-sm font-extrabold text-amber-950 shadow-[0_8px_20px_-8px_rgba(245,158,11,.9)] transition hover:bg-amber-300"><Tag className="h-4 w-4" /> Sell your vehicle</Link>
                    </nav>
                    <div className="flex items-center gap-2">
                        <a href={`tel:${settings?.support_phone}`} className="hidden items-center gap-2 whitespace-nowrap rounded-full bg-blue-50 px-3.5 py-2 text-sm font-extrabold text-[#0047ab] transition hover:bg-blue-100 2xl:flex">
                            <Headset className="h-4 w-4" /> {settings?.support_phone}
                        </a>
                        {user ? (
                            <>
                                {user.role === 'customer' ? (
                                    <>
                                        <Link href="/my/bookings" className={`${linkCls} hidden items-center gap-1.5 2xl:flex`}><CalendarCheck className="h-4 w-4" /> My bookings</Link>
                                        <Link href="/my/services" className={`${linkCls} hidden items-center gap-1.5 2xl:flex`}><Wrench className="h-4 w-4" /> My services</Link>
                                        <Link href="/my/listings" className={`${linkCls} hidden items-center gap-1.5 xl:flex`}><Tag className="h-4 w-4" /> My listings</Link>
                                        <Link href="/my/notifications" className="relative rounded-full bg-slate-100 p-2.5 text-slate-700 transition hover:bg-blue-50 hover:text-[#0047ab]" aria-label="Notifications"><Bell className="h-[18px] w-[18px]" /></Link>
                                        <Link href="/my/profile" className="flex items-center gap-2 rounded-full bg-[#001233] py-1.5 pl-1.5 pr-3.5 text-sm font-extrabold text-white transition hover:bg-[#0047ab]">
                                            <span className="grid h-7 w-7 place-items-center rounded-full rf-han-gradient-soft text-xs font-black">{user.name.charAt(0)}</span>
                                            <span className="max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
                                        </Link>
                                    </>
                                ) : (
                                    <Link href={panelHome} className="rfx-btn rfx-btn-primary !px-5 !py-2.5">My panel</Link>
                                )}
                                <button onClick={() => router.post('/logout')} className="rounded-full bg-slate-100 p-2.5 text-slate-700 transition hover:bg-red-50 hover:text-red-600" aria-label="Logout"><LogOut className="h-[18px] w-[18px]" /></button>
                            </>
                        ) : (
                            <>
                                <Link href="/login" className={`${linkCls} !text-[#001233]`}>Login</Link>
                                <Link href="/register" className="rfx-btn rfx-btn-primary !px-5 !py-2.5">Sign up free</Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main>
                <div className="rfx-wrap"><div className="pt-4 empty:pt-0"><Flash /></div></div>
                {children}
            </main>

            <footer className="mt-20 bg-[#001233] text-blue-100">
                <div className="border-b border-white/10">
                    <div className="rfx-wrap grid gap-5 py-8 sm:grid-cols-3">
                        {[
                            [ShieldCheck, 'Verified local stores', 'Every bike and car is PUC, insurance & RC checked before it lists.'],
                            [Wallet, 'Refundable deposit', 'Transparent breakup upfront. Deposit back after trip inspection.'],
                            [Truck, 'Doorstep delivery', 'Self-pickup free, or delivery to your location in the city.'],
                        ].map(([Icon, title, text]: any) => (
                            <div key={title} className="flex gap-3.5">
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-blue-300 ring-1 ring-white/15"><Icon className="h-5 w-5" /></span>
                                <span><b className="block text-[15px] text-white">{title}</b><span className="mt-0.5 block text-sm leading-relaxed text-slate-400">{text}</span></span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="rfx-wrap grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
                    <div>
                        <Logo dark />
                        <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                            Bikes and cars on rent by the hour, day or week — from trusted local stores across India,
                            self-drive or with a driver, with best-price billing for your exact trip.
                        </p>
                        <p className="mt-5 flex items-center gap-2 text-sm font-bold text-white"><Phone className="h-4 w-4 text-blue-400" /> {settings?.support_phone}</p>
                        <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-400"><Mail className="h-4 w-4 text-blue-400" /> {settings?.support_email}</p>
                    </div>
                    <nav aria-label="Ride">
                        <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-blue-400">Ride</p>
                        <ul className="mt-4 space-y-2.5 text-sm font-semibold">
                            <li><a href="/?vehicle=bike#bikes" className="hover:text-white">Browse all bikes</a></li>
                            <li><a href="/?vehicle=car#bikes" className="hover:text-white">Browse all cars</a></li>
                            <li><Link href="/buy" className="hover:text-white">Buy a used bike or car</Link></li>
                            <li><Link href="/sell" className="hover:text-white">Sell your vehicle</Link></li>
                            {nav.categories.map((c) => (
                                <li key={c.id}><Link href={`/?vehicle=${c.vehicle_type ?? 'bike'}&category=${c.id}#bikes`} className="hover:text-white">{c.name} on rent</Link></li>
                            ))}
                        </ul>
                    </nav>
                    <nav aria-label="Cities">
                        <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-blue-400">Popular cities</p>
                        <ul className="mt-4 space-y-2.5 text-sm font-semibold">
                            {nav.cities.map((city) => (
                                <>
                                <li key={city}><Link href={`/bike-rental/${city.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="flex items-center gap-1.5 hover:text-white"><MapPin className="h-3.5 w-3.5 text-blue-400" /> Bike rental in {city}</Link></li>
                                <li key={city + '-car'}><Link href={`/car-rental/${city.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="flex items-center gap-1.5 hover:text-white"><Car className="h-3.5 w-3.5 text-blue-400" /> Car rental in {city}</Link></li>
                                </>
                            ))}
                            <li><a href="/#how" className="hover:text-white">How it works</a></li>
                            <li><a href="/#faq" className="hover:text-white">FAQs</a></li>
                        </ul>
                    </nav>
                    <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-blue-400">Good to know</p>
                        <ul className="mt-4 space-y-2.5 text-sm font-semibold text-slate-300">
                            <li>Book from 1 hour up to {settings?.max_booking_days} days</li>
                            <li>Aadhaar + driving licence required</li>
                            <li>Helmet with bikes · driver option on cars</li>
                            <li>Free cancellation up to {settings?.cancel_free_hours}h before pickup</li>
                            <li>Prices in {settings?.currency} · deposit fully refundable</li>
                        </ul>
                        <Link href="/register" className="rfx-btn rfx-btn-white mt-6 !px-5 !py-2.5">Create free account</Link>
                    </div>
                </div>
                <div className="border-t border-white/10">
                    <div className="rfx-wrap flex flex-wrap items-center justify-between gap-2 py-5 text-xs font-semibold text-slate-500">
                        <span>© {new Date().getFullYear()} {settings?.site_name} · A Techuslab Technologies product</span>
                        <span>Ride safe. Wear a helmet. Follow traffic rules.</span>
                    </div>
                </div>
            </footer>

            {/* Mobile app-style bottom navigation */}
            <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden" aria-label="Mobile">
                <div className="grid grid-cols-5">
                    {mobileTabs.map((t) => (
                        <a key={t.label} href={t.href} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-extrabold ${t.active ? 'text-[#0047ab]' : 'text-slate-500'}`}>
                            <t.icon className="h-5 w-5" /> {t.label}
                        </a>
                    ))}
                </div>
            </nav>
        </div>
    );
}
