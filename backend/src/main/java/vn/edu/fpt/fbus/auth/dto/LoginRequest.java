package vn.edu.fpt.fbus.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "Vui lòng nhập Email hoặc MSSV")
        String identifier,
        @NotBlank(message = "Vui lòng nhập mật khẩu")
        String password
) {}
