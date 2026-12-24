<?php
namespace Tests\Unit;
use App\Services\PricingService;
use PHPUnit\Framework\TestCase;
class PricingServiceTest extends TestCase {
    private PricingService $p;
    private array $cat = ['hourly_price'=>99,'daily_price'=>799,'weekly_price'=>3999,'deposit_amount'=>3000];
    protected function setUp(): void { $this->p = new PricingService; }
    public function test_single_hour(): void { $q=$this->p->quote($this->cat,1); $this->assertSame(99.0,$q['rent']); $this->assertSame('1 hour',$q['breakdown']); }
    public function test_25_hours_is_day_plus_hour(): void { $q=$this->p->quote($this->cat,25); $this->assertSame([0,1,1],[$q['weeks'],$q['days'],$q['hours']]); $this->assertSame(898.0,$q['rent']); }
    public function test_8_days_is_week_plus_day(): void { $q=$this->p->quote($this->cat,192); $this->assertSame([1,1,0],[$q['weeks'],$q['days'],$q['hours']]); $this->assertSame(4798.0,$q['rent']); }
    public function test_exact_week_beats_days(): void { $q=$this->p->quote($this->cat,168); $this->assertSame(3999.0,$q['rent']); $this->assertSame(1,$q['weeks']); }
    public function test_23_hours_rounds_up_to_day_when_cheaper(): void { $q=$this->p->quote($this->cat,23); $this->assertSame(799.0,$q['rent']); $this->assertSame(1,$q['days']); }
    public function test_30_days_best_mix_and_deposit(): void { $q=$this->p->quote($this->cat,720); $this->assertSame(4,$q['weeks']); $this->assertSame(2,$q['days']); $this->assertSame(3999*4+799*2.0,$q['rent']); $this->assertSame(3000.0,$q['deposit']); $this->assertSame($q['rent']+3000,$q['total_with_deposit']); }
    public function test_rejects_zero_hours(): void { $this->expectException(\InvalidArgumentException::class); $this->p->quote($this->cat,0); }
}
