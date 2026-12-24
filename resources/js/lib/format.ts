export const inr = (v: number | string | null | undefined) =>
    '₹' + Number(v ?? 0).toLocaleString('en-IN', { maximumFractionDigits: Number(v) % 1 ? 2 : 0 });
export const titleCase = (s?: string | null) => (s ?? '').replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
