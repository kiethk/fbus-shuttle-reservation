package vn.edu.fpt.fbus.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateCoordinatorRequest(
        @NotBlank(message = "Email không được trống")
        @Pattern(regexp = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$", message = "Email không hợp lệ")
        @Size(max = 255)
        String email,
        @NotBlank(message = "Họ tên không được trống")
        @Size(min = 2, max = 100, message = "Họ tên phải từ 2 đến 100 ký tự")
        @Pattern(regexp = "^[\\p{L}\\s'.-]+$", message = "Họ tên chỉ được chứa chữ cái và khoảng trắng")
        String fullName,
        @NotBlank(message = "Mật khẩu không được trống")
        @Size(min = 6, max = 100, message = "Mật khẩu phải từ 6 ký tự trở lên")
        String password
) {}
