package vn.edu.fpt.fbus.admin.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateCoordinatorStatusRequest(
        @NotNull(message = "Thiếu trạng thái active") Boolean active
) {}
