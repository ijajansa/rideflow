import { Link, router, usePage } from '@inertiajs/react';
import { Bell, Bike, CalendarCheck, Car, FileCheck2, HandCoins, Handshake, Home, LogOut, Mail, MapPin, Menu, MessageCircle, Package, Phone, ShieldCheck, ShoppingCart, Tag, Truck, UserRound, Wallet, Wrench, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Flash, Logo } from '@/components/rideflow-ui';
import { useCart } from '@/components/parts-shop-ui';
import { cartCount } from '@/lib/parts-cart';
import type { SharedProps } from '@/types';

interface NavProps { cities: string[]; categories: { id: number; name: string; vehicle_type?: string }[] }

export default function PublicLayout({ children }: { children: ReactNode }) {
    const page = usePage<SharedProps>();
    const { auth, settings } = page.props;
    const nav = (page.props.nav ?? { cities: [], categories: [] }) as NavProps;
    const user = auth.user;
    const url = page.url;
    const [menuOpen, setMenuOpen] = useState(false);
    useEffect(() => { setMenuOpen(false); }, [url]);
    const [unreadChats, setUnreadChats] = useState(Number(page.props.unreadChatCount ?? 0));
    useEffect(() => { setUnreadChats(Number(page.props.unreadChatCount ?? 0)); }, [page.props.unreadChatCount]);
    useEffect(() => {
        const onUnread = (e: Event) => setUnreadChats(Number((e as CustomEvent).detail ?? 0));
        window.addEventListener('rideflow:unread-chats', onUnread);
        return () => window.removeEventListener('rideflow:unread-chats', onUnread);
    }, []);
    const unreadNotifications = Number(page.props.unreadNotificationCount ?? 0);
    const cartItems = cartCount(useCart());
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
            <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 shadow-[0_1px_12px_rgba(0,18,51,.05)] backdrop-blur-xl">
                <div className="rfx-wrap flex min-w-0 items-center gap-2 py-3 sm:gap-3">
                    <div className="shrink-0"><Logo /></div>
                    {/* Primary nav only from xl up — below that the hamburger menu
                        holds everything, so the header never wraps/overflows. */}
                    <nav className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex" aria-label="Primary">
                        <a href="/?vehicle=bike#bikes" className={`${linkCls} inline-flex items-center gap-1.5`}><Bike className="h-4 w-4" /> Bikes</a>
                        <a href="/?vehicle=car#bikes" className={`${linkCls} inline-flex items-center gap-1.5`}><Car className="h-4 w-4" /> Cars</a>
                        <Link href="/book-service" className={`${linkCls} inline-flex items-center gap-1.5`}><Wrench className="h-4 w-4" /> Service</Link>
                        <Link href="/parts" className={`${linkCls} inline-flex items-center gap-1.5 ${url.startsWith('/parts') ? 'bg-blue-50 !text-[#0047ab]' : ''}`}><Package className="h-4 w-4" /> Parts</Link>
                        <Link href="/buy" className={`${linkCls} inline-flex items-center gap-1.5 ${url.startsWith('/buy') ? 'bg-blue-50 !text-[#0047ab]' : ''}`}><HandCoins className="h-4 w-4" /> Buy / Sell</Link>
                        <Link href="/sell" className="ml-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400 px-4 py-2 text-sm font-extrabold text-amber-950 shadow-[0_8px_20px_-8px_rgba(245,158,11,.9)] transition hover:bg-amber-300"><Tag className="h-4 w-4" /> Sell your vehicle</Link>
                    </nav>
                    <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 xl:ml-0">
                        <Link href="/parts/cart" className="relative rounded-full bg-slate-100 p-2.5 text-slate-700 transition hover:bg-blue-50 hover:text-[#0047ab]" aria-label={`Parts cart${cartItems ? `, ${cartItems} items` : ''}`}>
                            <ShoppingCart className="h-[18px] w-[18px]" />
                            {cartItems > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-black text-amber-950 ring-2 ring-white">{cartItems > 99 ? '99+' : cartItems}</span>}
                        </Link>
                        {user ? (
                            <>
                                {(user.role === 'customer' || user.role === 'vendor' || user.role === 'superadmin') && (
                                    <Link href="/my/chats" className="relative rounded-full bg-slate-100 p-2.5 text-slate-700 transition hover:bg-blue-50 hover:text-[#0047ab]" aria-label={`Chats${unreadChats ? `, ${unreadChats} unread` : ''}`}>
                                        <MessageCircle className="h-[18px] w-[18px]" />
                                        {unreadChats > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white ring-2 ring-white">{unreadChats > 99 ? '99+' : unreadChats}</span>}
                                    </Link>
                                )}
                                {user.role === 'customer' ? (
                                    <>
                                        <Link href="/my/notifications" className="relative rounded-full bg-slate-100 p-2.5 text-slate-700 transition hover:bg-blue-50 hover:text-[#0047ab]" aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}>
                                            <Bell className="h-[18px] w-[18px]" />
                                            {unreadNotifications > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white ring-2 ring-white">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
                                        </Link>
                                        <Link href="/my/profile" className="flex items-center gap-2 rounded-full bg-[#001233] py-1.5 pl-1.5 pr-2.5 text-sm font-extrabold text-white transition hover:bg-[#0047ab] sm:pr-3.5">
                                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full rf-han-gradient-soft text-xs font-black">{user.name.charAt(0)}</span>
                                            <span className="hidden max-w-[90px] truncate min-[420px]:block">{user.name.split(' ')[0]}</span>
                                        </Link>
                                    </>
                                ) : (
                                    <Link href={panelHome} className="rfx-btn rfx-btn-primary hidden !px-5 !py-2.5 sm:inline-flex">My panel</Link>
                                )}
                                <button onClick={() => router.post('/logout')} className="hidden rounded-full bg-slate-100 p-2.5 text-slate-700 transition hover:bg-red-50 hover:text-red-600 sm:block" aria-label="Logout"><LogOut className="h-[18px] w-[18px]" /></button>
                            </>
                        ) : (
                            <>
                                <Link href="/login" className={`${linkCls} !px-3 !text-[#001233] sm:!px-3.5`}>Login</Link>
                                <Link href="/register" className="rfx-btn rfx-btn-primary whitespace-nowrap !px-4 !py-2.5 sm:!px-5">Sign up<span className="hidden sm:inline">&nbsp;free</span></Link>
                            </>
                        )}
                        <button onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                            className="rounded-full bg-slate-100 p-2.5 text-slate-800 transition hover:bg-blue-50 hover:text-[#0047ab] xl:hidden">
                            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                        </button>
                    </div>
                </div>
                {menuOpen && (
                    <nav className="border-t border-slate-100 bg-white xl:hidden" aria-label="Menu">
                        <div className="rfx-wrap grid grid-cols-2 gap-1.5 py-3 min-[560px]:grid-cols-3">
                            {[
                                { href: '/?vehicle=bike#bikes', label: 'Rent a bike', icon: Bike },
                                { href: '/?vehicle=car#bikes', label: 'Rent a car', icon: Car },
                                { href: '/book-service', label: 'Book a service', icon: Wrench },
                                { href: '/parts', label: 'Spare parts shop', icon: Package },
                                { href: '/parts/cart', label: cartItems ? `Parts cart (${cartItems})` : 'Parts cart', icon: ShoppingCart },
                                { href: '/buy', label: 'Buy / Sell', icon: HandCoins },
                                { href: '/sell', label: 'Sell your vehicle', icon: Tag },
                                ...(user?.role === 'customer' ? [
                                    { href: '/my/bookings', label: 'My bookings', icon: CalendarCheck },
                                    { href: '/my/services', label: 'My services', icon: Wrench },
                                    { href: '/my/part-orders', label: 'My part orders', icon: Package },
                                    { href: '/my/listings', label: 'My listings', icon: Tag },
                                    { href: '/my/offers', label: 'My offers', icon: HandCoins },
                                    { href: '/my/deals', label: 'My deals', icon: Handshake },
                                    { href: '/my/chats', label: unreadChats ? `Chats (${unreadChats})` : 'Chats', icon: MessageCircle },
                                    { href: '/my/documents', label: 'Documents', icon: FileCheck2 },
                                    { href: '/my/profile', label: 'Profile', icon: UserRound },
                                ] : user ? [
                                    { href: panelHome, label: 'My panel', icon: UserRound },
                                    { href: '/my/chats', label: unreadChats ? `Chats (${unreadChats})` : 'Chats', icon: MessageCircle },
                                ] : [
                                    { href: '/login', label: 'Login', icon: UserRound },
                                    { href: '/register', label: 'Sign up free', icon: UserRound },
                                ]),
                            ].map((item) => (
                                <Link key={item.label} href={item.href}
                                    className="flex min-w-0 items-center gap-2 rounded-2xl bg-slate-50 px-3.5 py-3 text-sm font-extrabold text-slate-800 transition hover:bg-blue-50 hover:text-[#0047ab]">
                                    <item.icon className="h-4.5 w-4.5 h-[18px] w-[18px] shrink-0 text-[#0047ab]" />
                                    <span className="truncate">{item.label}</span>
                                </Link>
                            ))}
                            {user && (
                                <button onClick={() => router.post('/logout')}
                                    className="flex items-center gap-2 rounded-2xl bg-red-50 px-3.5 py-3 text-left text-sm font-extrabold text-red-700 transition hover:bg-red-100">
                                    <LogOut className="h-[18px] w-[18px] shrink-0" /> Logout
                                </button>
                            )}
                        </div>
                        <div className="rfx-wrap flex flex-wrap items-center gap-x-5 gap-y-1 pb-3.5 text-[13px] font-bold text-slate-500">
                            <a href={`tel:${settings?.support_phone}`} className="inline-flex items-center gap-1.5 hover:text-[#0047ab]"><Phone className="h-3.5 w-3.5" /> {settings?.support_phone}</a>
                            <a href="/#how" className="hover:text-[#0047ab]">How it works</a>
                            <a href="/#cities" className="hover:text-[#0047ab]">Cities</a>
                            <a href="/#faq" className="hover:text-[#0047ab]">FAQs</a>
                        </div>
                    </nav>
                )}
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
                            <li><Link href="/parts" className="hover:text-white">Spare parts shop</Link></li>
                            <li><Link href="/book-service" className="hover:text-white">Book a service</Link></li>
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
