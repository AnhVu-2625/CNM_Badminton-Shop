<?php

namespace App\Modules\Reports\Services;

use Carbon\CarbonImmutable;
use Illuminate\Database\ConnectionInterface;

/** Whole days in the shop. Timestamps are stored in UTC, but a shop day starts at midnight in Vietnam (UTC+7, no DST). */
final class ReportPeriod
{
    public const TIMEZONE = 'Asia/Ho_Chi_Minh';

    public const MAX_DAYS = 366;

    private const DEFAULT_DAYS = 30;

    private const MAX_DAILY_BARS = 62;

    private function __construct(public readonly CarbonImmutable $from, public readonly CarbonImmutable $to) {}

    /** A missing end means today, a missing start means the 30 days up to the end. */
    public static function between(?string $from, ?string $to): self
    {
        $end = $to ? CarbonImmutable::parse($to, self::TIMEZONE) : self::today()->to;

        return new self($from ? CarbonImmutable::parse($from, self::TIMEZONE) : $end->subDays(self::DEFAULT_DAYS - 1), $end);
    }

    public static function today(): self
    {
        $today = CarbonImmutable::now(self::TIMEZONE)->startOfDay();

        return new self($today, $today);
    }

    public static function thisMonth(): self
    {
        $today = self::today()->to;

        return new self($today->startOfMonth(), $today);
    }

    /** The same number of days, ending the day before this period starts. */
    public function previous(): self
    {
        return new self($this->from->subDays($this->days()), $this->from->subDay());
    }

    /** Monday to Sunday weeks up to the last day of this period, whose own week may still be running. */
    public function lastWeeks(int $count): self
    {
        return new self($this->to->startOfWeek(CarbonImmutable::MONDAY)->subWeeks($count - 1), $this->to);
    }

    public function days(): int
    {
        return (int) $this->from->diffInDays($this->to) + 1;
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} UTC, start included and end excluded */
    public function bounds(): array
    {
        return [$this->from->utc(), $this->to->addDay()->utc()];
    }

    /** SQL for the shop day of a UTC column. $column is never user input. */
    public static function shopDay(string $column, ConnectionInterface $db): string
    {
        return $db->getDriverName() === 'pgsql' ? "date($column + interval '7 hours')" : "date($column, '+7 hours')";
    }

    /** SQL for the hour of the day (0-23) in the shop of a UTC column. $column is never user input. */
    public static function shopHour(string $column, ConnectionInterface $db): string
    {
        return $db->getDriverName() === 'pgsql' ? "extract(hour from $column + interval '7 hours')" : "strftime('%H', $column, '+7 hours')";
    }

    public function groupsByMonth(): bool
    {
        return $this->days() > self::MAX_DAILY_BARS;
    }

    /** @return list<string> every day (or month) of the period, so days without sales still show as 0 */
    public function buckets(): array
    {
        $buckets = [];
        for ($day = $this->from; $day <= $this->to; $day = $day->addDay()) {
            $buckets[$this->bucket($day->toDateString())] = true;
        }

        return array_keys($buckets);
    }

    public function bucket(string $day): string
    {
        return $this->groupsByMonth() ? substr($day, 0, 7) : $day;
    }

    public function toArray(): array
    {
        return ['from' => $this->from->toDateString(), 'to' => $this->to->toDateString(), 'group' => $this->groupsByMonth() ? 'month' : 'day'];
    }
}
