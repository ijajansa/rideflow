import { Head, Link } from '@inertiajs/react';
import { Bike, Home, LayoutDashboard, LifeBuoy } from 'lucide-react';
import PublicLayout from '@/layouts/public-layout';

const COPY: Record<number, { title: string; text: string }> = {
    403: { title: 'This road is closed for you', text: 'You do not have access to this page. If you think this is a mistake, contact the store or platform support.' },
    404: { title: 'Page not found', text: 'The page you are looking for has ridden off. It may have moved, or the link is old.' },
    419: { title: 'Session expired', text: 'Your session timed out for security. Please go back, refresh the page and try again.' },
    500: { title: 'Something broke down', text: 'Our side hit a pothole. The team has been notified — please try again in a few minutes.' },
    503: { title: 'Quick pit stop', text: 'RideFlow is down for scheduled maintenance and will be back shortly.' },
};

export default function ErrorPage({ status }: { status: number }) {
    const copy = COPY[status] ?? COPY[500];
    return (
        <PublicLayout>
            <Head title={`${status} · ${copy.title}`} />
            <section className="rfx-wrap grid place-items-center pb-10 pt-16 text-center sm:pt-24">
                <span className="grid h-20 w-20 place-items-center rounded-[24px] rf-han-gradient-soft text-white shadow-[0_20px_44px_-14px_rgba(0,71,171,.8)]">
                    <Bike className="h-11 w-11" />
                </span>
                <p className="mt-6 text-sm font-extrabold uppercase tracking-[.24em] text-[#0047ab]">Error {status}</p>
                <h1 className="rfx-h2 mt-2 max-w-xl">{copy.title}</h1>
                <p className="rfx-sub mt-3 max-w-md">{copy.text}</p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Link href="/" className="rfx-btn rfx-btn-primary"><Home className="h-4 w-4" /> Back to home</Link>
                    <Link href="/#bikes" className="rfx-btn rfx-btn-outline"><Bike className="h-4 w-4" /> Browse bikes</Link>
                    <Link href="/dashboard" className="rfx-btn rfx-btn-outline"><LayoutDashboard className="h-4 w-4" /> My dashboard</Link>
                </div>
                <p className="mt-8 flex items-center gap-1.5 text-sm font-semibold text-slate-400">
                    <LifeBuoy className="h-4 w-4" /> Still stuck? Call support from the footer — a human picks up.
                </p>
            </section>
        </PublicLayout>
    );
}
