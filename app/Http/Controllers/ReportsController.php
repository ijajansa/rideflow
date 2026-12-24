<?php
namespace App\Http\Controllers;
use App\Services\ReportsService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

/** Phase 6 reports hub — superadmin platform-wide, vendor scoped to own stores. */
class ReportsController extends Controller {
    private function scope(Request $r): ?array {
        abort_unless(in_array($r->user()->role, ['superadmin', 'vendor'], true), 403);
        return $r->user()->role === 'superadmin' ? null : $r->user()->manageableStoreIds();
    }
    private function range(Request $r): array {
        $to = $r->filled('to') ? Carbon::parse($r->to)->endOfDay() : now()->endOfDay();
        $from = $r->filled('from') ? Carbon::parse($r->from)->startOfDay() : now()->subDays(29)->startOfDay();
        if ($from->gt($to)) [$from, $to] = [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
        if ($from->diffInDays($to) > 365) $from = $to->copy()->subDays(365)->startOfDay();
        return [$from, $to];
    }
    public function index(Request $r, ReportsService $svc) {
        [$from, $to] = $this->range($r);
        return Inertia::render('panel/reports/index', [
            'report' => $svc->hub($this->scope($r), $from, $to),
            'filters' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'isAdmin' => $r->user()->role === 'superadmin',
        ]);
    }
    public function export(Request $r, ReportsService $svc) {
        [$from, $to] = $this->range($r);
        $type = in_array($r->query('type'), ['bookings', 'revenue', 'utilisation', 'summary'], true) ? $r->query('type') : 'bookings';
        [$filename, $csv] = $svc->exportCsv($type, $this->scope($r), $from, $to);
        return response($csv, 200, ['Content-Type' => 'text/csv',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"']);
    }
}
