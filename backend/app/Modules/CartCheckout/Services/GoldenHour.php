<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\Promotions\Models\Promotion;
use App\Modules\Reports\Services\ReportPeriod;
use Carbon\CarbonImmutable;

/**
 * The hours in which a promotion can be used, on the shop's clock.
 * Stored in promotion_conditions as {"from": "19:00", "to": "22:00", "days": [6, 7]}; days are 1 (Monday) to 7, none means every day.
 */
final class GoldenHour
{
    public const CONDITION = 'time_window';

    private function __construct(
        public readonly CarbonImmutable $start,
        public readonly CarbonImmutable $end,
        public readonly string $hours,
    ) {}

    /** The window open right now, otherwise the next one. Null when the promotion has no such limit. */
    public static function of(Promotion $promotion): ?self
    {
        $rule = $promotion->conditions->firstWhere('condition_type', self::CONDITION)?->condition_value;
        if (! isset($rule['from'], $rule['to'])) {
            return null;
        }
        $now = CarbonImmutable::now(ReportPeriod::TIMEZONE);
        $days = ($rule['days'] ?? []) ?: range(1, 7);
        // Yesterday's window may still be open when it runs past midnight.
        for ($offset = -1; $offset <= 7; $offset++) {
            $day = $now->startOfDay()->addDays($offset);
            $start = $day->setTimeFromTimeString($rule['from']);
            $end = $day->setTimeFromTimeString($rule['to']);
            $end = $end <= $start ? $end->addDay() : $end;
            if (in_array($day->dayOfWeekIso, $days) && $end > $now) {
                return new self($start, $end, "{$rule['from']}–{$rule['to']}");
            }
        }

        return null;
    }

    public function isOpen(): bool
    {
        return ! $this->start->isFuture();
    }

    /** "19:00 hôm nay", "11:00 ngày mai" or "11:00 ngày 02/01". */
    public function startText(): string
    {
        $day = match (true) {
            $this->start->isToday() => 'hôm nay',
            $this->start->isTomorrow() => 'ngày mai',
            default => 'ngày '.$this->start->format('d/m'),
        };

        return $this->start->format('H:i').' '.$day;
    }

    public function toArray(): array
    {
        $isOpen = $this->isOpen();

        return [
            'hours' => $this->hours,
            'is_open' => $isOpen,
            'starts' => $this->startText(),
            // Seconds instead of a time, so a wrong clock on the phone cannot shift the countdown.
            'closes_in' => $isOpen ? (int) ceil(CarbonImmutable::now()->diffInSeconds($this->end)) : null,
        ];
    }
}
