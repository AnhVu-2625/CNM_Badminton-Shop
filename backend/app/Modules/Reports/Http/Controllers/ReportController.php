<?php

namespace App\Modules\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Reports\Http\Requests\ReportRequest;
use App\Modules\Reports\Services\CsvExport;
use App\Modules\Reports\Services\SalesReport;
use App\Modules\Reports\Services\StockReport;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function sales(ReportRequest $request, SalesReport $sales): JsonResponse
    {
        return response()->json(['data' => $sales->summary($request->period())]);
    }

    public function stock(ReportRequest $request, StockReport $stock): JsonResponse
    {
        $page = $stock->withMovements($request->period(), $request->boolean('low'))->paginate($request->integer('per_page', 20));

        return response()->json([...$page->through($stock->row(...))->toArray(), 'low_count' => $stock->lowCount()]);
    }

    public function export(ReportRequest $request, CsvExport $export): StreamedResponse
    {
        return $export->download($request->validated('type') ?? 'revenue', $request->period());
    }
}
