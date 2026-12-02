package vn.edu.fpt.fbus.reservation.dto;

import jakarta.validation.constraints.Min;

public record DepartStopRequest(
        @Min(value = 1, message = "Thứ tự trạm phải >= 1")
        Integer stopOrder
) {}
