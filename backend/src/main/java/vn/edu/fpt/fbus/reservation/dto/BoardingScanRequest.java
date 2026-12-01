package vn.edu.fpt.fbus.reservation.dto;

import jakarta.validation.constraints.NotBlank;

public record BoardingScanRequest(
        @NotBlank(message = "Vui lòng nhập mã vé hoặc MSSV")
        String identifier
) {}
