export function socialErrorMessage(error: string | null, support: string | null = null): string {
  if (!error) return "";
  const messages: Record<string, string> = {
    social_session_expired: "Phiên đăng nhập đã hết hạn hoặc không khớp. Hãy mở lại trang đăng nhập và thử một nhà cung cấp trong một tab.",
    social_link_required: "Tài khoản mạng xã hội chưa được liên kết hoặc đang liên kết với tài khoản khác. Nếu bạn đã đăng ký bằng email, hãy đăng nhập bằng mật khẩu rồi liên kết Google/Facebook trong phần tài khoản.",
    social_email_required: "Nhà cung cấp chưa chia sẻ email hợp lệ. Hãy cho phép chia sẻ email hoặc đăng ký bằng email rồi liên kết tài khoản.",
    social_provider_failed: "Máy chủ chưa trao đổi được thông tin với Google/Facebook. Vui lòng liên hệ shop để kiểm tra cấu hình đăng nhập.",
    social_database_failed: "Không thể hoàn tất đăng nhập do lỗi dữ liệu trên máy chủ. Vui lòng liên hệ shop.",
    social_account_unavailable: "Tài khoản hiện không khả dụng. Vui lòng liên hệ shop để được hỗ trợ.",
    social_profile_unavailable: "Thông tin tài khoản mạng xã hội chưa đáp ứng yêu cầu xác minh email.",
    social_unavailable: "Đăng nhập bằng nhà cung cấp này chưa được cấu hình trên máy chủ.",
  };
  const message = messages[error] || "Không thể hoàn tất đăng nhập mạng xã hội. Vui lòng thử lại hoặc liên hệ shop.";
  return support && /^[A-Z0-9-]{1,100}$/.test(support) ? `${message} Mã hỗ trợ: ${support}.` : message;
}
