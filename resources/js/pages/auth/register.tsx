import { Head, Link, useForm } from '@inertiajs/react';
import { Field, Logo } from '@/components/rideflow-ui';

export default function Register({ intended }: { intended?: string }) {
    const form = useForm({ name: '', email: '', phone: '', password: '', password_confirmation: '' });
    const submit = (e: React.FormEvent) => { e.preventDefault(); form.post(intended ? `/register?intended=${encodeURIComponent(intended)}` : '/register'); };
    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#001233] px-4 py-12">
            <img src="/images/bikes/sports.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#001233]/95 via-[#00285e]/60 to-[#001233]/40" />
            <Head title="Create account" />
            <form onSubmit={submit} className="relative rfx-card w-full max-w-md p-8 shadow-[0_32px_64px_-24px_rgba(0,18,51,.35)]">
                <Logo />
                <h1 className="mt-5 text-2xl font-black tracking-tight">Create your account</h1>
                <p className="mt-1 text-sm text-slate-500">Book bikes by the hour across India. Aadhaar & driving licence are asked before your first booking.</p>
                <div className="mt-6 space-y-4">
                    <Field label="Full name" error={form.errors.name}><input required autoFocus value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rfx-input" placeholder="Your name" /></Field>
                    <Field label="Email" error={form.errors.email}><input type="email" required value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className="rfx-input" placeholder="you@example.com" /></Field>
                    <Field label="Phone (optional)" error={form.errors.phone}><input value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} className="rfx-input" placeholder="+91 …" /></Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Password" error={form.errors.password}><input type="password" required value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} className="rfx-input" /></Field>
                        <Field label="Confirm password"><input type="password" required value={form.data.password_confirmation} onChange={(e) => form.setData('password_confirmation', e.target.value)} className="rfx-input" /></Field>
                    </div>
                    <button disabled={form.processing} className="rfx-btn rfx-btn-primary w-full !py-3.5">{form.processing ? 'Creating…' : 'Create account'}</button>
                </div>
                <p className="mt-5 text-center text-sm font-semibold text-slate-500">Already registered? <Link href={intended ? `/login?intended=${encodeURIComponent(intended)}` : '/login'} className="font-black text-blue-700">Login</Link></p>
            </form>
        </div>
    );
}
