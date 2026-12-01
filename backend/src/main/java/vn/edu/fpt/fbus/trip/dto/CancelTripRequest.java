package vn.edu.fpt.fbus.trip.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CancelTripRequest(
        @NotBlank(message = "Vui lòng nhập lý do hủy chuyến")
        @Size(min = 5, max = 500, message = "Lý do hủy chuyến phải từ 5 đến 500 ký tự")
        String reason
) {}
