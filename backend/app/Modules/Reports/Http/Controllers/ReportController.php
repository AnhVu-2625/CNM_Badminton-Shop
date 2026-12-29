<?php

namespace App\Modules\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Orders\Services\UnpaidOrders;
use App\Modules\Reports\Http\Requests\ReportRequest;
use App\Modules\Reports\Services\CsvExport;
use App\Modules\Reports\Services\SalesReport;
use App\Modules\Reports\Services\StockReport;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(private UnpaidOrders $unpaid) {}

    public function sales(ReportRequest $request, SalesReport $sales): JsonResponse
    {
        $this->unpaid->expire(); // Overdue transfers are cancellations, and their stock is back on the shelf.

        return response()->json(['data' => $sales->summary($request->period())]);
    }

    public function stock(ReportRequest $request, StockReport $stock): JsonResponse
    {
        $this->unpaid->expire();
        $page = $stock->withMovements($request->period(), $request->boolean('low'))->paginate($request->integer('per_page', 20));

        return response()->json([...$page->through($stock->row(...))->toArray(), 'low_count' => $stock->lowCount()]);
    }

    public function export(ReportRequest $request, CsvExport $export): StreamedResponse
    {
        $this->unpaid->expire();

        return $export->download($request->validated('type') ?? 'revenue', $request->period());
    }
}
