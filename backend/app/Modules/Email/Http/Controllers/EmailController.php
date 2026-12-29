<?php

namespace App\Modules\Email\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Email\Jobs\DeliverEmail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class EmailController extends Controller
{
    public function index()
    {
        return response()->json(EmailDelivery::select('id', 'kind', 'recipient', 'status', 'attempts', 'error_code', 'sent_at', 'created_at')->latest('id')->paginate(20));
    }

    public function retry(int $id)
    {
        $row = DB::transaction(function () use ($id) {
            $row = EmailDelivery::lockForUpdate()->findOrFail($id);
            abort_unless(in_array($row->status, ['failed', 'pending']) && $row->payload, 409, 'Email không thể gửi lại ở trạng thái này.');
            $row->update(['status' => 'pending', 'attempts' => 0]);

            return $row;
        });
        try {
            DeliverEmail::dispatch($row->id);
        } catch (\Throwable) {
        }

        return response()->json(['message' => 'Đã xử lý yêu cầu gửi lại.', 'data' => $row->fresh()]);
    }

    public function test(Request $request, EmailService $service)
    {
        $row = $service->schedule('test:'.Str::uuid(), 'test', $request->user()->email, ['name' => $request->user()->name]);

        return response()->json(['message' => 'Đã tạo email kiểm tra cho email của bạn.', 'data' => $row->fresh()], 202);
    }
}
