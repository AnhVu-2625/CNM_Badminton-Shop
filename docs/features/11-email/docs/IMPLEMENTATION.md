# M11 — Gửi email — Mỹ (TV1)

## Đã có trong module

EmailService, DeliverEmail job, template Blade OTP đăng ký/đặt lại mật khẩu/đơn hàng/thanh toán/nhắc cước/test, nhật ký và gửi lại do Admin quản lý. OTP của M01 gọi service ngay trong transaction. Đã cấu hình Gmail cho preview local; ngày 28/12/2026 gửi OTP đăng ký thật status sent và người dùng xác nhận đã nhận thư; xem [SETUP.md](SETUP.md).

`email_deliveries` lưu event_key duy nhất, kind, recipient, payload mã hóa bằng Laravel APP_KEY, status, attempts, error_code, sent_at và timestamps. Sau gửi/hủy, payload được xóa. OTP hash vẫn thuộc M01. Không ghi nội dung thư/OTP/lỗi SMTP chi tiết vào log; ngoài testing chỉ cho mailer `smtp` để tránh failover sang log.

Sau commit mới dispatch job. Transaction rollback thì không có event/job. Gửi cùng event_key trả cùng bản ghi; bản ghi sent không gửi lại. Mỗi lỗi gửi tăng attempts; job retry tối đa 3 lần, backoff 30/120/300 giây. UI cho Admin retry pending/failed (xóa bộ đếm); email đã sent/cancelled/sending không retry. Mã OTP hết hạn/đã xác minh/đã dùng bị hủy trước gửi.

Giới hạn vận hành: SMTP không bảo đảm exactly-once tuyệt đối nếu tiến trình chết sau khi nhà cung cấp nhận thư nhưng trước khi ghi sent. Khi đó bản ghi có thể kẹt sending; cần đối soát trước khi vận hành can thiệp, không tự gửi lại mù. Khi queue broker lỗi, event còn pending; Admin có thể gửi lại. Chưa có tiến trình quét outbox định kỳ. APP_KEY phải giữ ổn định để đọc payload còn chờ; không chạy key:generate tùy tiện trên server.

## Bàn giao tích hợp — không sửa code người khác

Các module gọi service bên dưới **trong transaction xác nhận nghiệp vụ của mình**. Đây là hợp đồng sẵn dùng, chưa tự động gắn vào luồng M05/M06/M14 để giữ phạm vi làm việc của từng người.

```php
use App\Modules\Email\Services\EmailService;

// Huyền / M06: sau khi đơn được chốt thành công.
app(EmailService::class)->orderConfirmed($order);

// Thu / M05: sau khi xác thực sự kiện thanh toán, paid_at đã có.
app(EmailService::class)->paymentReceived($payment);

// Vũ / M14: đã kiểm tra opt-in, đến hạn và chưa hủy.
app(EmailService::class)->stringingReminder($user, $reminderId, $dueAt);
```

orderConfirmed lấy tên/email/tổng tiền từ model Order; paymentReceived lấy model Payment + Order, từ chối khi thiếu paid_at; dueAt là CarbonInterface. M14 chịu trách nhiệm lịch nhắc/opt-in/hủy và không enqueue khi người dùng đã tắt. Event key: `order:{id}:confirmed`, `payment:{id}:received`, `stringing:{reminderId}:{YYYY-MM-DD}`. Không đưa recipient/amount từ request của khách thẳng vào service. Tiền trong model cần theo đơn vị tiền tệ đã thống nhất giữa M05/M06.

## API và UI Admin

| Method | API dưới `/api/v1` | Kết quả |
|---|---|---|
| GET | `/admin/emails?page=` | Nhật ký phân trang, không trả payload |
| POST | `/admin/emails/test` | Tạo thư test chỉ tới email Admin hiện tại (202) |
| POST | `/admin/emails/{id}/retry` | Gửi lại bản ghi đủ điều kiện; không hợp lệ 409 |

Tất cả yêu cầu auth:sanctum + ADMIN. Có throttle gửi test/retry. Trang thật `/admin/emails` có liên kết từ thanh điều hướng TV1. `frontend/src/modules/email/management.tsx` bổ sung menu cho chế độ demo. Không sửa menu/registry chung.

## File và kiểm thử

Migration mới `2026_12_20_000001_create_email_deliveries_table.php`; runtime nằm hoàn toàn trong `backend/app/Modules/Email/`. Kiểm thử Mail/Queue fake: dedupe, payload encrypted/clear, escape HTML, SMTP lỗi an toàn và retry, quyền nhật ký, commit/rollback, hủy OTP hết hạn và template nhắc cước. Bộ TV1: 41 tests / 372 assertions trên PostgreSQL 17. [Bằng chứng TV1](../../01-authentication/docs/VERIFICATION.md).

Chưa có bằng chứng thư nhận trong Mailtrap thật; chưa đánh dấu hoàn thành nghiệm thu ngoài. Sau khi các chủ module nối sự kiện, nhóm cần test tích hợp đơn → thanh toán → email trên môi trường staging.

## OTP đăng ký tài khoản

`EmailService::registrationOtp(RegistrationRequest $record, string $otp)` được M01 gọi sau khi lưu yêu cầu tạm. Event key gồm ID yêu cầu và hash challenge của lần gửi. Template OtpMail có purpose=registration với tiêu đề/nội dung xác minh đăng ký riêng. Trước gửi kiểm tra used_at, hết hạn, số lần sai và hash challenge/OTP để hủy email cũ khi gửi lại hoặc tài khoản đã tạo. Email đã gửi chỉ chứng minh transport nhận thư, không thay thế bước khách nhập OTP. Sandbox không gửi vào hộp thư khách; production cần dịch vụ gửi thật theo SETUP.md.

## Sửa gửi OTP local ngày 28/12/2026

MAIL_URL rỗng trước đây làm Laravel không chọn được SMTP transport. EmailService chuẩn hóa URL rỗng thành null trước gửi để giữ cấu hình host/port; có regression test dựng transport SMTP thật mà không kết nối mạng. M01 trả delivery_status sau commit và UI hiển thị lỗi khi gửi thất bại. OTP thật id 9: sent, 1 lần gửi, không lỗi, payload đã xóa; người nhận xác nhận nhận thư. Chưa tạo user/token trước xác minh. Facebook và email trên Render vẫn chưa hoàn tất cấu hình/nghiệm thu.


## Bổ sung độc lập ngày 28/12/2026

### Chào mừng sau đăng ký

`EmailService::welcome(User $user)` yêu cầu tài khoản đã lưu và đã xác minh email, khóa chống trùng `welcome:{user_id}`. M01 gọi trong transaction hoàn tất OTP; job chỉ dispatch sau commit. OTP sai/hết hạn/chưa xác minh không có email chào mừng. Email chỉ chứa tên, không có OTP/mật khẩu/token. Gửi thư thất bại không rollback tài khoản đã xác minh; nhật ký vẫn giữ trạng thái và cho Admin gửi lại. Không tự gửi hàng loạt cho người dùng cũ, không gửi khi chỉ đăng nhập hoặc liên kết tài khoản.

### Thay đổi trạng thái đơn (hợp đồng bàn giao M06)

```php
$emailService->orderStatusChanged($order, $previousStatus, $eventId);
```

Gọi sau khi lưu trạng thái mới, trong cùng transaction cập nhật đơn. `$eventId` là ID của lần thay đổi đã được lưu bởi module đơn hàng (chuỗi không trống, tối đa 120 ký tự), **tái sử dụng khi retry**, không tạo UUID mới mỗi lần gửi lại. Event key: `order:{id}:status:{sha256(eventId)}`. Hai lần chuyển tới cùng trạng thái ở hai sự kiện khác nhau vẫn nhận hai thư; một sự kiện retry chỉ tạo một outbox. Không nhận trạng thái không biết hoặc trạng thái trước/sau giống nhau. Phương thức không tự quyết định quy tắc chuyển trạng thái đơn; M06 chịu trách nhiệm nghiệp vụ đó.

Mẫu Việt hóa các trạng thái pending/confirmed/processing/shipping/completed/cancelled/returned, hiển thị mã đơn, trạng thái cũ/mới, escape dữ liệu HTML. Email lấy địa chỉ trên đơn, không nhúng dữ liệu thanh toán bí mật. M11 đã hoàn thiện service/template/test; **chưa sửa M06 để phát sự kiện**, cần chủ sở hữu nối lời gọi theo hợp đồng trên.

Màn nhật ký `/admin/emails` có nhãn **Chào mừng** và **Trạng thái đơn**. Queue sync local gửi ngay sau commit; khi gửi lỗi thì đánh failed và có thể retry thủ công ở nhật ký. Muốn retry tự động theo backoff phải cấu hình queue bất đồng bộ và worker khi triển khai. Không tuyên bố SMTP đảm bảo exactly-once trong trường hợp kết nối đứt sau khi nhà cung cấp đã nhận thư.

### Bằng chứng kiểm thử

Bộ TV1 **50 tests, 461 assertions** đạt trên PostgreSQL test riêng: xác minh OTP tạo đúng một welcome, template escape HTML, lỗi SMTP không rollback user/token, email sự kiện trạng thái chống trùng nhưng cho phép lần thay đổi mới; các kiểm thử after-commit/rollback/retry trước đó vẫn đạt. Dùng Mail/Queue fake, không gửi email thật cho khách trong lần kiểm thử này. Gmail OTP thật đã được người dùng xác nhận ở phiên trước; email mới trên Render chưa được nghiệm thu.
