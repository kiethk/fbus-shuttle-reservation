package vn.edu.fpt.fbus.reservation.dto;

import jakarta.validation.constraints.NotBlank;

public record WalkInPayRequest(
        @NotBlank(message = "Vui lòng nhập MSSV")
        String studentId,
        @NotBlank(message = "Vui lòng chọn phương thức thanh toán (CASH hoặc QR)")
        String method,
        Integer boardingStopOrder,
        Integer alightingStopOrder
) {}
