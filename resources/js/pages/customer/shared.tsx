import { Link } from '@inertiajs/react';
import { Bell, CalendarCheck, FileCheck2, HandCoins, Handshake, MessageCircle, Package, ShoppingCart, Tag, UserRound, Wrench } from 'lucide-react';

export const fmtDT = (s: string) => new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export function CustomerTabs({ active }: { active: string }) {
    const tabs = [['/my/bookings', 'My bookings', CalendarCheck], ['/my/services', 'My services', Wrench], ['/book-service', 'Book a Service', Wrench],
        ['/my/part-orders', 'My part orders', Package], ['/parts', 'Parts shop', ShoppingCart],
        ['/my/listings', 'My listings', Tag], ['/my/offers', 'My offers', HandCoins], ['/my/deals', 'My deals', Handshake], ['/my/chats', 'Chats', MessageCircle],
        ['/my/documents', 'Documents', FileCheck2], ['/my/profile', 'Profile', UserRound], ['/my/notifications', 'Notifications', Bell]] as const;
    return (
        <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {tabs.map(([href, label, Icon]) => (
                <Link key={href} href={href} className={`rfx-chip ${active === href ? 'bg-[#001233] text-white shadow-[0_10px_24px_-10px_rgba(0,18,51,.7)]' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                    <Icon className="h-4 w-4" /> {label}
                </Link>
            ))}
        </div>
    );
}

export function CustomerHead({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="mb-6">
            <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">My RideFlow</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-[#001233] sm:text-4xl">{title}</h1>
            <p className="rfx-sub mt-1.5">{subtitle}</p>
        </div>
    );
}
