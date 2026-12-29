<?php

namespace App\Modules\BadmintonUtilities\Models;

use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Model;

class StringReminder extends Model
{
    public $timestamps = false;

    protected $fillable = ['order_id', 'sessions', 'enabled'];

    protected $casts = ['enabled' => 'boolean', 'completed_at' => 'datetime', 'due_at' => 'datetime', 'sent_at' => 'datetime'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function reschedule(): void
    {
        $months = $this->sessions >= 3 ? 1 : ($this->sessions >= 1 ? 2 : 3);
        $this->due_at = $this->completed_at?->copy()->addMonthsNoOverflow($months);
        $this->save();
    }
}
