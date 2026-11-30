package vn.edu.fpt.fbus.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import vn.edu.fpt.fbus.user.User;

import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {

    public record RegisterRequestOtp(
            @NotBlank(message = "Vui lòng nhập MSSV")
            @Pattern(regexp = "^(?i)[A-Z]{2}\\d{6}$", message = "MSSV phải gồm 2 chữ + 6 số (vd: CE180001)")
            String studentId,
            @NotBlank(message = "Vui lòng nhập Email")
            @Pattern(regexp = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$", message = "Email không hợp lệ")
            @Size(max = 255, message = "Email tối đa 255 ký tự")
            String email,
            @NotBlank(message = "Vui lòng nhập họ tên")
            @Size(min = 2, max = 100, message = "Họ tên phải từ 2 đến 100 ký tự")
            @Pattern(regexp = "^[\\p{L}\\s'.-]+$", message = "Họ tên chỉ được chứa chữ cái và khoảng trắng")
            String fullName,
            @NotBlank(message = "Vui lòng nhập mật khẩu")
            @Size(min = 6, max = 100, message = "Mật khẩu phải từ 6 ký tự trở lên")
            String password
    ) {}

    public record RegisterVerifyOtp(
            @NotBlank(message = "Vui lòng nhập MSSV")
            String studentId,
            @NotBlank(message = "Vui lòng nhập mã OTP")
            @Pattern(regexp = "^\\d{6}$", message = "OTP phải gồm 6 chữ số")
            String otp
    ) {}

    public record LoginRequest(
            @NotBlank(message = "Vui lòng nhập Email hoặc MSSV")
            String identifier,
            @NotBlank(message = "Vui lòng nhập mật khẩu")
            String password
    ) {}

    public record RequestOtpResponse(
            String message,
            String maskedEmail
    ) {}

    public record UserSummary(
            UUID id,
            String studentId,
            String email,
            String fullName,
            String role,
            int strikeCount,
            Instant lockedUntil,
            boolean active
    ) {
        public static UserSummary from(User u) {
            return new UserSummary(
                    u.getId(),
                    u.getStudentId(),
                    u.getEmail(),
                    u.getFullName(),
                    u.getRole().name(),
                    u.getStrikeCount(),
                    u.getLockedUntil(),
                    u.isActive()
            );
        }
    }

    public record AuthResponse(
            String token,
            UserSummary user,
            String redirectUrl
    ) {}
}
