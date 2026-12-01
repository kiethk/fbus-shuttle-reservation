package vn.edu.fpt.fbus.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RegisterVerifyOtp(
        @NotBlank(message = "Vui lòng nhập MSSV")
        String studentId,
        @NotBlank(message = "Vui lòng nhập mã OTP")
        @Pattern(regexp = "^\\d{6}$", message = "OTP phải gồm 6 chữ số")
        String otp
) {}
