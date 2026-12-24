import { Link, router, usePage } from '@inertiajs/react';
import { BarChart3, BellRing, Bike, Building2, CalendarCheck, Car, ClipboardList, HandCoins, IndianRupee, LayoutDashboard, LogOut, Menu, Package, Radar, ReceiptText, ShoppingBag, Route, Settings, Store, Tags, Truck, UserRoundPlus, Wrench } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NewBookingAlerts, PushSubscribeButton } from '@/components/new-booking-alerts';
import { Flash, Logo } from '@/components/rideflow-ui';
import type { SharedProps } from '@/types';

export default function PanelLayout({ children }: { children: ReactNode }) {
    const { auth, settings } = usePage<SharedProps>().props;
    const user = auth.user!;
    const url = usePage().url;
    const [open, setOpen] = useState(false);
    const isAdmin = user.role === 'superadmin';
    const nav = isAdmin
        ? [
            { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
            { href: '/admin/vendors', label: 'Vendors', icon: Building2 },
            { href: '/admin/stores', label: 'Stores', icon: Store },
            { href: '/admin/categories', label: 'Categories & Pricing', icon: Tags },
            { href: '/admin/bikes?vehicle_type=bike', label: 'All Bikes', icon: Bike },
            { href: '/admin/bikes?vehicle_type=car', label: 'All Cars', icon: Car },
            { href: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
            { href: '/admin/bookings/create', label: 'Walk-in Counter', icon: UserRoundPlus },
            { href: '/admin/deliveries', label: 'Deliveries', icon: Truck },
            { href: '/admin/trips', label: 'Trips', icon: Route },
            { href: '/admin/gps', label: 'GPS Fleet Map', icon: Radar },
            { href: '/admin/gps/alerts', label: 'GPS Alerts', icon: BellRing },
            { href: '/admin/servicing', label: 'Servicing', icon: Wrench },
            { href: '/admin/job-cards', label: 'Job Cards', icon: ClipboardList },
            { href: '/admin/spare-parts', label: 'Spare Parts', icon: Package },
            { href: '/admin/part-sales', label: 'Part Sales', icon: ReceiptText },
            { href: '/admin/part-orders', label: 'Part Orders', icon: ShoppingBag },
            { href: '/admin/marketplace', label: 'Marketplace', icon: HandCoins },
            { href: '/admin/earnings', label: 'Earnings & Payouts', icon: IndianRupee },
            { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
            { href: '/admin/settings', label: 'Platform Settings', icon: Settings },
        ]
        : user.role === 'delivery_staff' ? [
            { href: '/panel/deliveries', label: 'My Deliveries', icon: Truck },
        ] : [
            { href: '/panel', label: 'Dashboard', icon: LayoutDashboard },
            { href: '/panel/bookings', label: 'Bookings', icon: CalendarCheck },
            { href: '/panel/bookings/create', label: 'Walk-in Counter', icon: UserRoundPlus },
            { href: '/panel/deliveries', label: 'Deliveries', icon: Truck },
            { href: '/panel/trips', label: 'Trips', icon: Route },
            { href: '/panel/gps', label: 'GPS Fleet Map', icon: Radar },
            { href: '/panel/gps/alerts', label: 'GPS Alerts', icon: BellRing },
            ...(user.role === 'vendor' ? [{ href: '/panel/marketplace', label: 'Marketplace', icon: HandCoins }, { href: '/panel/earnings', label: 'Earnings', icon: IndianRupee }, { href: '/panel/reports', label: 'Reports', icon: BarChart3 }] : []),
            { href: '/panel/servicing', label: 'Servicing', icon: Wrench },
            { href: '/panel/job-cards', label: 'Job Cards', icon: ClipboardList },
            { href: '/panel/spare-parts', label: 'Spare Parts', icon: Package },
            { href: '/panel/part-sales', label: 'Part Sales', icon: ReceiptText },
            { href: '/panel/part-orders', label: 'Part Orders', icon: ShoppingBag },
            { href: '/panel/bikes?vehicle_type=bike', label: 'My Bikes', icon: Bike },
            { href: '/panel/bikes?vehicle_type=car', label: 'My Cars', icon: Car },
            { href: '/panel/stores', label: 'My Stores', icon: Store },
            { href: '/panel/categories', label: 'Category Pricing', icon: Tags },
        ];
    const active = (href: string) => href.includes('?') ? url === href || url.startsWith(href + '&') : ['/admin','/panel','/admin/bookings','/panel/bookings','/admin/gps','/panel/gps'].includes(href) ? url === href || url.startsWith(href + '?') || url.startsWith(href + '/bikes') : url.startsWith(href);
    const roleLabel = user.role === 'superadmin' ? 'Superadmin' : user.role === 'delivery_staff' ? `Delivery Staff · ${user.store_name ?? ''}` : user.role === 'vendor' ? `Vendor · ${user.vendor_name ?? ''}` : user.role === 'store_manager' ? `Store Manager · ${user.store_name ?? ''}` : 'Customer';

    const sidebar = (
        <div className="rf-han-gradient flex h-full flex-col">
            <div className="px-5 pb-2 pt-6"><Logo dark /></div>
            <p className="px-5 pb-4 pt-2 text-[11px] font-extrabold uppercase tracking-[.18em] text-blue-400">{roleLabel}</p>
            <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
                {nav.map((n) => (
                    <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`rf-navlink ${active(n.href) ? 'rf-navlink-active' : ''}`}>
                        <n.icon className="h-[18px] w-[18px] shrink-0" /> {n.label}
                    </Link>
                ))}
            </nav>
            <div className="shrink-0 border-t border-white/10 p-4">
                <p className="truncate text-sm font-bold text-white">{user.name}</p>
                <p className="truncate text-xs text-slate-400">{user.email}</p>
                <PushSubscribeButton />
                <button onClick={() => router.post('/logout')} className="mt-3 flex w-full items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-bold text-white transition hover:bg-white hover:text-[#0047ab]">
                    <LogOut className="h-4 w-4" /> Logout
                </button>
                <p className="mt-3 text-[11px] text-slate-500">{settings?.site_name} · Support {settings?.support_phone}</p>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#EEF4FB]">
            <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">{sidebar}</aside>
            {open && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
                    <aside className="absolute inset-y-0 left-0 w-[264px]">{sidebar}</aside>
                </div>
            )}
            <div className="lg:pl-[264px]">
                <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-7 lg:hidden">
                    <button onClick={() => setOpen(true)} className="rounded-lg bg-[#00285E] p-2 text-blue-400" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
                    <Logo />
                </header>
                <main className="w-full px-4 py-6 sm:px-7 sm:py-8">
                    <Flash />
                    {children}
                </main>
                <NewBookingAlerts />
            </div>
        </div>
    );
}
