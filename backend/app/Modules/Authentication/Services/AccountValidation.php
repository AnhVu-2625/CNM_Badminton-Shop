<?php

namespace App\Modules\Authentication\Services;

use Illuminate\Http\Request;

class AccountValidation
{
    public static function validate(Request $request, array $rules): array
    {
        return $request->validate($rules, [
            'required' => ':attribute không được để trống.',
            'required_with' => ':attribute không được để trống.',
            'string' => ':attribute phải là chuỗi ký tự.',
            'email' => 'Email không đúng định dạng.',
            'unique' => ':attribute đã được sử dụng.',
            'confirmed' => 'Xác nhận mật khẩu không khớp.',
            'min.string' => ':attribute phải có ít nhất :min ký tự.',
            'max.string' => ':attribute không được vượt quá :max ký tự.',
            'size.string' => ':attribute phải có đúng :size ký tự.',
            'alpha_dash' => ':attribute chỉ được chứa chữ không dấu, số, dấu gạch ngang và gạch dưới.',
            'digits' => ':attribute phải gồm đúng :digits chữ số.',
            'boolean' => ':attribute không hợp lệ.',
            'in' => ':attribute không hợp lệ.',
            'integer' => ':attribute phải là số nguyên.',
        ], [
            'name' => 'Họ tên', 'email' => 'Email', 'username' => 'Tên đăng nhập', 'phone' => 'Số điện thoại',
            'login' => 'Email hoặc tên đăng nhập', 'password' => 'Mật khẩu', 'password_confirmation' => 'Xác nhận mật khẩu',
            'current_password' => 'Mật khẩu hiện tại', 'otp' => 'Mã OTP', 'challenge' => 'Phiên xác minh', 'reset_token' => 'Phiên đặt lại mật khẩu',
            'receiver_name' => 'Tên người nhận', 'line1' => 'Địa chỉ', 'line2' => 'Địa chỉ bổ sung', 'city' => 'Tỉnh/thành phố',
            'ward' => 'Phường/xã', 'district' => 'Quận/huyện', 'is_default' => 'Địa chỉ mặc định', 'role' => 'Vai trò', 'status' => 'Trạng thái',
        ]);
    }
}
