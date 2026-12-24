<?php
namespace App\Http\Controllers;
use App\Models\Vendor;
use Illuminate\Http\Request;

abstract class Controller {
    protected function perPage(Request $request): int {
        $per = (int)$request->input('per_page', 10);
        return in_array($per, [10,25,50]) ? $per : 10;
    }
    protected function vendor(Request $request): Vendor {
        $vendor = $request->user()->vendor;
        abort_unless($vendor, 403, 'No shop is linked to your account.');
        return $vendor;
    }
    /** Tenant guard: a record from another vendor is a 404, never visible. */
    protected function own(Request $request, $model) {
        abort_unless($model && (int)$model->vendor_id === (int)$request->user()->vendor_id, 404);
        return $model;
    }
}
