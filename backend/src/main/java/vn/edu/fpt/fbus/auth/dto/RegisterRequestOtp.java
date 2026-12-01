package vn.edu.fpt.fbus.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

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
