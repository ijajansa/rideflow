<?php
namespace App\Services;
use App\Models\BikeCategory;
use InvalidArgumentException;

/**
 * Best-price quote: cheapest combination of weekly / daily / hourly blocks
 * covering at least the requested duration (over-covering with a bigger block
 * can be cheaper, e.g. 23h at hourly vs 1 day). Deposit is refundable and
 * reported separately from rent.
 */
class PricingService {
    public function quote(BikeCategory|array $category, int $hours): array {
        $p = $category instanceof BikeCategory
            ? ['hourly'=>(float)$category->hourly_price,'daily'=>(float)$category->daily_price,'weekly'=>(float)$category->weekly_price,'deposit'=>(float)$category->deposit_amount]
            : ['hourly'=>(float)$category['hourly_price'],'daily'=>(float)$category['daily_price'],'weekly'=>(float)$category['weekly_price'],'deposit'=>(float)($category['deposit_amount']??0)];
        if ($hours < 1) throw new InvalidArgumentException('Duration must be at least 1 hour.');
        $best = null;
        $maxWeeks = (int)ceil($hours / 168);
        for ($w = 0; $w <= $maxWeeks; $w++) {
            $afterWeeks = max(0, $hours - $w * 168);
            $maxDays = (int)ceil($afterWeeks / 24);
            for ($d = 0; $d <= $maxDays; $d++) {
                $h = max(0, $afterWeeks - $d * 24);
                // Also consider rounding remaining hours up to a full day (d+1, h=0) — covered by loop bound.
                $total = $w * $p['weekly'] + $d * $p['daily'] + $h * $p['hourly'];
                $units = $w + $d + $h;
                if ($best === null || $total < $best['rent'] - 0.001
                    || (abs($total - $best['rent']) < 0.001 && ($w > $best['weeks'] || ($w === $best['weeks'] && $d > $best['days'])))) {
                    $best = ['weeks'=>$w,'days'=>$d,'hours'=>$h,'rent'=>round($total,2)];
                }
            }
        }
        $best['duration_hours'] = $hours;
        $best['deposit'] = round($p['deposit'], 2);
        $best['total_with_deposit'] = round($best['rent'] + $p['deposit'], 2);
        $best['breakdown'] = collect([['week',$best['weeks']],['day',$best['days']],['hour',$best['hours']]])
            ->filter(fn($x)=>$x[1]>0)->map(fn($x)=>$x[1].' '.$x[0].($x[1]>1?'s':''))->implode(' + ') ?: '0 hours';
        return $best;
    }
}
