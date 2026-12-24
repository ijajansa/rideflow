import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, IdCard, MapPin } from 'lucide-react';
import { PageHead } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { SharedProps } from '@/types';

export default function CustomerDashboard() {
    const { auth } = usePage<SharedProps>().props;
    return (
        <PanelLayout>
            <Head title="My RideFlow" />
            <PageHead title={`Hello, ${auth.user?.name?.split(' ')[0]}`} subtitle="Your bookings, documents and trips will live here." />
            <div className="grid gap-5 md:grid-cols-3">
                <div className="rf-card p-6"><CalendarClock className="h-8 w-8 text-cyan-600" /><h3 className="mt-3 font-black">Online booking — phase 2</h3><p className="mt-1 text-sm text-slate-500">Checkout, payment and deposit are coming next. Browse the fleet meanwhile.</p><Link href="/" className="rf-btn rf-btn-cyan mt-4">Browse bikes</Link></div>
                <div className="rf-card p-6"><IdCard className="h-8 w-8 text-cyan-600" /><h3 className="mt-3 font-black">Documents</h3><p className="mt-1 text-sm text-slate-500">Aadhaar and driving licence upload will be required before your first booking.</p></div>
                <div className="rf-card p-6"><MapPin className="h-8 w-8 text-cyan-600" /><h3 className="mt-3 font-black">Trip tracking</h3><p className="mt-1 text-sm text-slate-500">Live trip status and store pickup details will appear here once bookings launch.</p></div>
            </div>
        </PanelLayout>
    );
}
