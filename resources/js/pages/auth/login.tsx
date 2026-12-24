import { Head, Link, useForm } from '@inertiajs/react';
import { Field, Logo } from '@/components/rideflow-ui';

export default function Login({ intended }: { intended?: string }) {
    const form = useForm({ email: '', password: '', remember: false });
    const submit = (e: React.FormEvent) => { e.preventDefault(); form.post(intended ? `/login?intended=${encodeURIComponent(intended)}` : '/login'); };
    return (
        <div className="grid min-h-screen lg:grid-cols-2">
            <Head title="Login" />
            <div className="relative hidden overflow-hidden text-white lg:block">
                <img src="/images/bikes/cruiser.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#001233]/95 via-[#00285e]/45 to-[#001233]/30" />
                <div className="relative flex h-full flex-col justify-between p-12">
                    <Logo dark />
                    <div>
                        <h1 className="text-5xl font-black leading-[1.05] tracking-tight">Back on the road<br />in <span className="rf-han-text-gradient">two minutes.</span></h1>
                        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-blue-100">Scooters, cruisers, sports and electrics from verified local stores — by the hour, day or week.</p>
                    </div>
                    <p className="text-xs font-semibold text-slate-400">RideFlow Rentals · A Techuslab Technologies product</p>
                </div>
            </div>
            <div className="flex items-center justify-center bg-[#f6f9fd] px-4 py-12">
                <form onSubmit={submit} className="rfx-card w-full max-w-md p-8 shadow-[0_32px_64px_-24px_rgba(0,18,51,.35)]">
                    <div className="lg:hidden"><Logo /></div>
                    <h2 className="mt-2 text-2xl font-black tracking-tight">Welcome back</h2>
                    <p className="mt-1 text-sm text-slate-500">{intended ? 'Login to continue your booking.' : 'Login to your RideFlow account.'}</p>
                    <div className="mt-6 space-y-4">
                        <Field label="Email" error={form.errors.email}><input type="email" required autoFocus value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className="rfx-input" placeholder="you@example.com" /></Field>
                        <Field label="Password" error={form.errors.password}><input type="password" required value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} className="rfx-input" placeholder="••••••••" /></Field>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={form.data.remember} onChange={(e) => form.setData('remember', e.target.checked)} className="h-4 w-4 rounded accent-blue-500" /> Remember me</label>
                        <button disabled={form.processing} className="rfx-btn rfx-btn-primary w-full !py-3.5">{form.processing ? 'Logging in…' : 'Login'}</button>
                    </div>
                    <p className="mt-5 text-center text-sm font-semibold text-slate-500">New to RideFlow? <Link href={intended ? `/register?intended=${encodeURIComponent(intended)}` : '/register'} className="font-black text-blue-700 hover:text-blue-600">Create account</Link></p>
                    <p className="mt-2 text-center text-sm"><Link href="/" className="font-semibold text-slate-400 hover:text-slate-600">← Browse bikes without login</Link></p>
                </form>
            </div>
        </div>
    );
}
